#!/usr/bin/env tsx
/**
 * Batch C/C++ Static Analysis
 *
 * Runs cppcheck, clang-tidy, MISRA, and flawfinder on all generated
 * test files in a single batch. This replaces per-file analysis that
 * previously ran during integration tests, amortizing tool startup
 * costs and ensuring local + CI behavior are identical.
 *
 * Usage:
 *   npm run validate:c                  # Run all available checks
 *   npm run validate:c -- --full        # Analyze every file again
 *   npm run validate:c -- --tool misra  # Run one tool
 *
 * The tools run side by side, at most `CNX_JOBS` programs at once in total
 * (`JobLimit`). Failures are printed in a fixed order, whatever finished first.
 *
 * MISRA skips a file whose last analysis was clean when nothing that analysis
 * depends on has changed (`MisraRun`). With `--full`, or in CI, it skips none.
 *
 * Security: All external tool invocations use execFile or execFileSync (not
 * exec) to prevent shell injection. File paths come from filesystem traversal,
 * not user input.
 */

import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import MisraBaseline from "./misra-baseline";
import MisraDump from "./misra-dump";
import MISRA_GUARDS from "./misra-guards/MISRA_GUARDS";
import MisraGuards from "./misra-guards/MisraGuards";
import IToolFailure from "./types/IToolFailure";
import JobLimit from "./utils/JobLimit";
import ProcessPool from "./utils/ProcessPool";
import CFileArguments from "./validate-c/CFileArguments";
import ClangTidy from "./validate-c/ClangTidy";
import CppDetection from "./validate-c/CppDetection";
import CppcheckInstall from "./validate-c/CppcheckInstall";
import MisraAnalysis from "./validate-c/MisraAnalysis";
import MisraKey from "./validate-c/MisraKey";
import MisraRun from "./validate-c/MisraRun";
import ToolRun from "./validate-c/ToolRun";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const TESTS_DIR = join(ROOT, "tests");
const INCLUDE_DIR = join(ROOT, "tests/include");
// Beside the transpiler's own caches: git ignores `.cnx/`, and nothing else
// reads or clears this directory
const MISRA_CLEAN_RESULTS = join(ROOT, ".cnx/validate-c/misra-clean.json");

const HOST_DATA_MODEL_ARGS = CFileArguments.hostDataModel();

/** Shared by every tool, so that `CNX_JOBS` limits all of them together */
const pool = new ProcessPool(JobLimit.of(process.env.CNX_JOBS));

/**
 * The time limit of one cppcheck batch. A batch that is stopped fails the
 * check, so only a cppcheck that hangs may reach it. The longest batch, 1,700
 * files, takes about a minute alone on a fast core. Slower machines need
 * several times that, and run it beside the other tools at a low priority.
 */
const CPPCHECK_BATCH_LIMIT_MS = 30 * 60 * 1000;

/** Runs one cppcheck batch per set of per-file arguments. */
async function runCppcheckBatches(
  tool: string,
  label: string,
  args: readonly string[],
  files: readonly string[],
): Promise<IToolFailure[]> {
  const host: string[] = [];
  const arm: string[] = [];
  for (const file of files) {
    (CFileArguments.interruptMask(file).length > 0 ? arm : host).push(file);
  }
  const batches: [readonly string[], readonly string[]][] = [
    [[], host],
    [CFileArguments.ARM_ARCH, arm],
  ];
  const failures = await Promise.all(
    batches
      .filter(([, batch]) => batch.length > 0)
      .map(([extra, batch]) =>
        ToolRun.failures(
          pool,
          {
            tool,
            file: `${batch.length} ${label}`,
            command: "cppcheck",
            args: [...args, ...extra, ...batch],
            timeout: CPPCHECK_BATCH_LIMIT_MS,
          },
          (end) => end.stderr || end.stdout || end.message,
        ),
      ),
  );
  return failures.flat();
}

// ============================================================================
// CLI argument parsing
// ============================================================================

const VALID_TOOLS = ["cppcheck", "clang-tidy", "misra", "flawfinder", "all"];

function parseTool(): string {
  const args = process.argv.slice(2);
  let tool = "all";

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--tool" && args[i + 1]) {
      tool = args[i + 1].toLowerCase();
      if (!VALID_TOOLS.includes(tool)) {
        console.error(`Invalid tool: ${tool}`);
        console.error(`Valid options: ${VALID_TOOLS.join(", ")}`);
        process.exit(1);
      }
    }
  }

  return tool;
}

const selectedTool = parseTool();

/** CI checks everything on its own, so it takes no result from another run */
const fullRun = process.argv.includes("--full") || Boolean(process.env.CI);

// ============================================================================
// Tool detection
// ============================================================================

const hasCppcheck = ToolRun.isInstalled("cppcheck");
const hasClangTidy = ToolRun.isInstalled("clang-tidy");
const hasFlawfinder = ToolRun.isInstalled("flawfinder");

// ============================================================================
// File discovery
// ============================================================================

function findFilesRecursively(dir: string, pattern: RegExp): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findFilesRecursively(fullPath, pattern));
    } else if (pattern.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

const cFiles = findFilesRecursively(TESTS_DIR, /\.test\.c$/);
const cppFiles = findFilesRecursively(TESTS_DIR, /\.test\.cpp$/);

console.log(`Found ${cFiles.length} C files and ${cppFiles.length} C++ files`);

if (cFiles.length === 0 && cppFiles.length === 0) {
  console.log("No test files found — run integration tests first (npm test)");
  process.exit(1);
}

/** The `.c` files that need C++ mode, decided once for every tool */
const cppDetected = new Set(
  cFiles.filter((file) => CppDetection.requiresCpp(file)),
);

// ============================================================================
// Validation runners
// ============================================================================

function printFailure(failure: IToolFailure): void {
  console.error(`FAIL [${failure.tool}] ${failure.file}`);
  if (failure.message) {
    const lines = failure.message.split("\n").slice(0, 5);
    for (const line of lines) {
      console.error(`  ${line}`);
    }
  }
}

// --- cppcheck (batch mode) ---
async function runCppcheck(): Promise<IToolFailure[]> {
  if (!hasCppcheck) {
    console.log("⊘ cppcheck not available, skipping");
    return [];
  }
  const batches: Promise<IToolFailure[]>[] = [];

  const baseArgs = [
    "--error-exitcode=1",
    "--enable=warning,performance",
    "--suppress=unusedFunction",
    "--suppress=missingIncludeSystem",
    "--suppress=unusedVariable",
    "--suppress=uninitMemberVar:*fixtures/*",
    // CppMessage.hpp uses #ifdef __cplusplus with class/struct variants; not a real ODR violation
    "--suppress=ctuOneDefinitionRuleViolation:*CppMessage.hpp*",
    // Generated test code patterns that cppcheck flags as redundant but are
    // intentional (e.g., `bool a = true; if (a) { ... }` in edge-case tests)
    "--suppress=identicalInnerCondition",
    "--suppress=identicalConditionAfterEarlyExit",
    // Float clamp macros use ternary guards that cppcheck can't reason through
    "--suppress=floatConversionOverflow",
    "--quiet",
    ...HOST_DATA_MODEL_ARGS,
  ];

  // Batch C files (excluding those that need C++ mode)
  // Also exclude error test files (*-error.test.c) which intentionally contain
  // invalid code to test transpiler error detection (e.g., shift beyond width)
  const pureCFiles = cFiles.filter(
    (f) => !cppDetected.has(f) && !f.endsWith("-error.test.c"),
  );

  if (pureCFiles.length > 0) {
    console.log(`Running cppcheck on ${pureCFiles.length} C files...`);
    batches.push(
      runCppcheckBatches("cppcheck", "C files", baseArgs, pureCFiles),
    );
  }

  // C files needing C++ mode + actual C++ files
  const allCppFiles = [...cppDetected, ...cppFiles];
  if (allCppFiles.length > 0) {
    console.log(
      `Running cppcheck (C++ mode) on ${allCppFiles.length} files...`,
    );
    // C++ mode gets an additional ODR suppression: manually-written C/C++ test headers
    // (TestConfig.h, comprehensive-cpp.hpp, etc.) define common struct names that
    // create false positive ODR violations with transpiler-generated .test.hpp files.
    // C mode (above) still catches real ODR violations between transpiler-generated .c files.
    const cppArgs = [
      ...baseArgs,
      "--suppress=ctuOneDefinitionRuleViolation",
      "--language=c++",
      "--std=c++14",
    ];
    batches.push(
      runCppcheckBatches("cppcheck-cpp", "C++ files", cppArgs, allCppFiles),
    );
  }
  return (await Promise.all(batches)).flat();
}

// --- clang-tidy (per-file) ---
async function runClangTidy(): Promise<IToolFailure[]> {
  if (!hasClangTidy) {
    console.log("⊘ clang-tidy not available, skipping");
    return [];
  }

  const allFiles = [...cFiles, ...cppFiles];
  console.log(`Running clang-tidy on ${allFiles.length} files...`);

  const cppSources = new Set([...cppDetected, ...cppFiles]);
  const failures = await Promise.all(
    allFiles.map((file) =>
      ClangTidy.run(pool, file, INCLUDE_DIR, cppSources.has(file)),
    ),
  );
  return failures.flat();
}

// --- MISRA (per-file, C only) ---
// Files excluded from MISRA validation (contain valid exceptions or intentional violations)
const MISRA_EXCLUDED_FILES = [
  // uri-exception.test.c tests MISRA Amendment 4 URI exception (://);
  // cppcheck doesn't implement Amendment 4, so it false-positives on Rule 3.1
  "uri-exception.test.c",
];

async function runMisra(): Promise<IToolFailure[]> {
  if (!hasCppcheck) {
    console.log("⊘ cppcheck not available (needed for MISRA addon), skipping");
    return [];
  }

  // MISRA is C-only; skip files that need C++ compilation
  // Also exclude files testing valid MISRA exceptions
  // Also exclude error test files (*-error.test.c) which intentionally contain
  // invalid code to test transpiler error detection (e.g., shift beyond width)
  const misraFiles = cFiles.filter(
    (f) =>
      !cppDetected.has(f) &&
      !f.endsWith("-error.test.c") &&
      !MISRA_EXCLUDED_FILES.some((exc) => f.endsWith(exc)),
  );
  console.log(`Running MISRA on ${misraFiles.length} C files...`);
  // The self checks are about this cppcheck and not about a file, so every run
  // makes them, whatever it skips
  const failures = await Promise.all([
    checkAddonHasGuardedRules(),
    checkDumpParserReadsThisCppcheck(),
    MisraRun.run(pool, {
      files: misraFiles,
      argsFor: misraArgs,
      storePath: MISRA_CLEAN_RESULTS,
      sharedKey: MisraKey.shared(),
      full: fullRun,
    }),
  ]);
  return failures.flat();
}

/** Every argument cppcheck gets for the MISRA analysis of one file. */
function misraArgs(file: string): string[] {
  return MisraBaseline.buildArgs(file, INCLUDE_DIR, [
    ...HOST_DATA_MODEL_ARGS,
    ...CFileArguments.forMisra(file),
  ]);
}

/**
 * #1610: a `cppcheck` guard in MISRA_GUARDS is only a guard if this cppcheck's
 * addon checks that rule. Which rules it implements varies by version, and
 * the guard registry check runs where cppcheck is not installed, so it is
 * checked here, against the addon this run uses.
 */
function checkAddonHasGuardedRules(): IToolFailure[] {
  const dirs = CppcheckInstall.addonDirs();
  const addon = dirs
    .map((dir) => join(dir, "misra.py"))
    .find((path) => existsSync(path));
  if (addon === undefined) {
    return [
      {
        tool: "MISRA",
        file: "misra.py",
        message: `cppcheck's MISRA addon is in none of ${dirs.join(", ")}, so the rules MISRA_GUARDS relies on cannot be checked`,
      },
    ];
  }
  const source = readFileSync(addon, "utf-8");
  return MisraGuards.addonRules(MISRA_GUARDS)
    .filter((rule) => !source.includes(`def misra_${rule.replace(".", "_")}(`))
    .map((rule) => ({
      tool: "MISRA",
      file: addon,
      message: `MISRA_GUARDS names cppcheck as the guard for Rule ${rule}, and this addon has no check for it`,
    }));
}

/**
 * #1610: the Rule 11.9 dump guard reads attributes of cppcheck's `--dump`
 * (`isPointer`, `isArray`, the `{ 0 }` tokens). A cppcheck that names or
 * splits them differently would make `MisraDump.findings` silently find
 * nothing, so this cppcheck's dump of a known violation must yield exactly it.
 */
async function checkDumpParserReadsThisCppcheck(): Promise<IToolFailure[]> {
  const dir = mkdtempSync(join(tmpdir(), "cnx-misra-dump-"));
  try {
    const probe = join(dir, "probe.c");
    writeFileSync(probe, "static int *p = {0};\n", "utf-8");
    const reading = await MisraAnalysis.read(pool, probe, misraArgs(probe));
    if (reading.failure !== null) return [reading.failure];
    const found = MisraDump.findings(reading.dump).filter((violation) =>
      MisraDump.RULES.includes(violation.ruleId),
    );
    if (found.length === 1) return [];
    return [
      {
        tool: "MISRA",
        file: "dump probe",
        message: `MisraDump found ${found.length} Rule 11.9 violations in this cppcheck's dump of \`static int *p = {0};\`, not 1, so it cannot be relied on to find any`,
      },
    ];
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// --- flawfinder (batch mode) ---
async function runFlawfinder(): Promise<IToolFailure[]> {
  if (!hasFlawfinder) {
    console.log("⊘ flawfinder not available, skipping");
    return [];
  }

  const allFiles = [...cFiles, ...cppFiles];
  console.log(`Running flawfinder on ${allFiles.length} files...`);

  return ToolRun.failures(
    pool,
    {
      tool: "flawfinder",
      file: `${allFiles.length} files`,
      command: "flawfinder",
      args: [
        "--minlevel=3",
        "--error-level=3",
        "--dataonly",
        "--quiet",
        ...allFiles,
      ],
      timeout: 120000,
    },
    (end) =>
      (end.stdout || end.stderr || end.message)
        .split("\n")
        .filter((line) => line.includes("CWE") || line.trim().length > 0)
        .slice(0, 10)
        .join("\n"),
  );
}

// ============================================================================
// Main
// ============================================================================

function shouldRun(toolName: string): boolean {
  return selectedTool === "all" || selectedTool === toolName;
}

const availableTools: string[] = [];
if (hasCppcheck) availableTools.push("cppcheck", "misra");
if (hasClangTidy) availableTools.push("clang-tidy");
if (hasFlawfinder) availableTools.push("flawfinder");

if (availableTools.length === 0) {
  console.log(
    "No static analysis tools available — install cppcheck, clang-tidy, or flawfinder",
  );
  process.exit(0);
}

// Check if the selected tool is available
if (selectedTool !== "all" && !availableTools.includes(selectedTool)) {
  // MISRA requires cppcheck
  if (selectedTool === "misra" && !hasCppcheck) {
    console.log("⊘ cppcheck not available (needed for MISRA addon), skipping");
    process.exit(0);
  }
  console.log(`⊘ ${selectedTool} not available, skipping`);
  process.exit(0);
}

if (selectedTool === "all") {
  console.log(`Tools: ${availableTools.join(", ")}`);
} else {
  console.log(`Tool: ${selectedTool}`);
}
console.log();

// All start now and share the pool. Their failures are printed in this order,
// whichever tool finishes first.
const checks: Promise<IToolFailure[]>[] = [];
if (shouldRun("cppcheck")) checks.push(runCppcheck());
if (shouldRun("clang-tidy")) checks.push(runClangTidy());
if (shouldRun("misra")) checks.push(runMisra());
if (shouldRun("flawfinder")) checks.push(runFlawfinder());

let failures = 0;
for (const check of checks) {
  for (const failure of await check) {
    printFailure(failure);
    failures++;
  }
}

console.log();
if (failures > 0) {
  console.error(`${failures} validation failure(s)`);
  process.exit(1);
} else {
  console.log("All static analysis checks passed");
}
