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
 * Each file is read for the target it was generated for (`GeneratedFiles`), so
 * the compilers of all targets must be installed. A file that a tool cannot
 * analyze fails the check. Only a `// test-transpile-only` fixture is exempt:
 * an error of clang-tidy in its files is printed as a skip
 * (`CheckReport.unanalyzed`).
 *
 * MISRA skips a file whose last analysis was clean when nothing that analysis
 * depends on has changed (`MisraRun`). With `--full`, or in CI, it skips none.
 *
 * Security: All external tool invocations use execFile or execFileSync (not
 * exec) to prevent shell injection. File paths come from filesystem traversal,
 * not user input.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import MisraBaseline from "./misra-baseline";
import MISRA_GUARDS from "./misra-guards/MISRA_GUARDS";
import MisraGuards from "./misra-guards/MisraGuards";
import TargetMatrix from "./TargetMatrix";
import TargetPreflight from "./TargetPreflight";
import ICheckReport from "./types/ICheckReport";
import IGeneratedFile from "./types/IGeneratedFile";
import IToolFailure from "./types/IToolFailure";
import JobLimit from "./utils/JobLimit";
import ProcessPool from "./utils/ProcessPool";
import CFileArguments from "./validate-c/CFileArguments";
import CheckReport from "./validate-c/CheckReport";
import ClangTidy from "./validate-c/ClangTidy";
import ClangTidyControl from "./validate-c/ClangTidyControl";
import CppcheckBatches from "./validate-c/CppcheckBatches";
import CppcheckInstall from "./validate-c/CppcheckInstall";
import GeneratedFiles from "./validate-c/GeneratedFiles";
import MisraControl from "./validate-c/MisraControl";
import MisraKey from "./validate-c/MisraKey";
import MisraRun from "./validate-c/MisraRun";
import ToolRun from "./validate-c/ToolRun";
import type IGccToolchain from "../src/cnx/utils/types/IGccToolchain";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const TESTS_DIR = join(ROOT, "tests");
const INCLUDE_DIR = join(ROOT, "tests/include");
// Beside the transpiler's own caches: git ignores `.cnx/`, and nothing else
// reads or clears this directory
const MISRA_CLEAN_RESULTS = join(ROOT, ".cnx/validate-c/misra-clean.json");

/** Shared by every tool, so that `CNX_JOBS` limits all of them together */
const pool = new ProcessPool(JobLimit.of(process.env.CNX_JOBS));

// ============================================================================
// CLI argument parsing
// ============================================================================

/** Each check, and the program it needs. MISRA is an addon of cppcheck. */
const PROGRAMS: ReadonlyMap<string, string> = new Map([
  ["cppcheck", "cppcheck"],
  ["clang-tidy", "clang-tidy"],
  ["misra", "cppcheck"],
  ["flawfinder", "flawfinder"],
]);
const VALID_TOOLS = [...PROGRAMS.keys(), "all"];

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

const missingTools = [...PROGRAMS]
  .filter(([, program]) => !ToolRun.isInstalled(program))
  .map(([tool]) => tool);

// CI asks for each check by name. On a runner without its tool, a check that
// was only skipped would be reported as passed (#1811).
if (missingTools.includes(selectedTool)) {
  console.error(
    `Error: ${PROGRAMS.get(selectedTool)} is not installed, so --tool ${selectedTool} cannot run`,
  );
  process.exit(1);
}

/** The checks of this run. A run of them all leaves out the missing ones. */
const tools = [...PROGRAMS.keys()].filter(
  (tool) =>
    (selectedTool === "all" || selectedTool === tool) &&
    !missingTools.includes(tool),
);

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
const allFiles = [...cFiles, ...cppFiles];

console.log(`Found ${cFiles.length} C files and ${cppFiles.length} C++ files`);

if (allFiles.length === 0) {
  console.log("No test files found — run integration tests first (npm test)");
  process.exit(1);
}

// ============================================================================
// Validation runners
// ============================================================================

function printProblem(outcome: "FAIL" | "SKIP", problem: IToolFailure): void {
  const print = outcome === "FAIL" ? console.error : console.log;
  print(`${outcome} [${problem.tool}] ${problem.file}`);
  if (problem.message) {
    const lines = problem.message.split("\n").slice(0, 5);
    for (const line of lines) {
      print(`  ${line}`);
    }
  }
}

// --- cppcheck (batch mode) ---
async function runCppcheck(
  files: readonly IGeneratedFile[],
): Promise<ICheckReport> {
  console.log(`Running cppcheck on ${files.length} files...`);
  return CppcheckBatches.run(pool, files);
}

// --- clang-tidy (per-file) ---
async function runClangTidy(
  files: readonly IGeneratedFile[],
): Promise<ICheckReport> {
  console.log(`Running clang-tidy on ${files.length} files...`);
  const reports = await Promise.all([
    ClangTidyControl.run(pool, files, INCLUDE_DIR),
    ...files.map((file) => ClangTidy.run(pool, file, INCLUDE_DIR)),
  ]);
  return CheckReport.join(reports);
}

// --- MISRA (per-file, C only) ---
// Files excluded from MISRA validation (contain valid exceptions or intentional violations)
const MISRA_EXCLUDED_FILES = [
  // uri-exception.test.c tests MISRA Amendment 4 URI exception (://);
  // cppcheck doesn't implement Amendment 4, so it false-positives on Rule 3.1
  "uri-exception.test.c",
];

async function runMisra(
  files: readonly IGeneratedFile[],
): Promise<ICheckReport> {
  // MISRA is C-only; skip files that need C++ compilation
  // Also exclude files testing valid MISRA exceptions
  const toolchains = new Map(
    files
      .filter(
        (file) =>
          file.language === "c" &&
          !MISRA_EXCLUDED_FILES.some((name) => file.path.endsWith(name)),
      )
      .map((file) => [file.path, file.compiler.toolchain]),
  );
  console.log(`Running MISRA on ${toolchains.size} C files...`);
  // The self checks are about this cppcheck and not about a file, so every run
  // makes them, whatever it skips
  const failures = await Promise.all([
    checkAddonHasGuardedRules(),
    MisraControl.run(pool, (file) =>
      misraArgs(file, TargetMatrix.hostToolchain()),
    ),
    MisraRun.run(pool, {
      files: [...toolchains.keys()],
      argsFor: (file) => misraArgs(file, toolchains.get(file)!),
      storePath: MISRA_CLEAN_RESULTS,
      sharedKey: MisraKey.shared(),
      full: fullRun,
    }),
  ]);
  return CheckReport.failed(failures.flat());
}

/** Every argument cppcheck gets for the MISRA analysis of one file. */
function misraArgs(file: string, toolchain: IGccToolchain): string[] {
  return MisraBaseline.buildArgs(file, INCLUDE_DIR, [
    ...CFileArguments.hostDataModel(),
    ...CFileArguments.forMisra(file, toolchain),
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

// --- flawfinder (batch mode) ---
async function runFlawfinder(): Promise<ICheckReport> {
  console.log(`Running flawfinder on ${allFiles.length} files...`);

  const failures = await ToolRun.failures(pool, {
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
  });
  return CheckReport.failed(failures);
}

// ============================================================================
// Main
// ============================================================================

/**
 * cppcheck and clang-tidy learn what a file's target is from the compiler for
 * it. Without that compiler they would read the file as something it is not, so
 * the check stops (#1811).
 */
function requireCrossToolchains(): void {
  const problem = TargetPreflight.problem();
  if (problem === null) return;
  console.error(`Error: ${problem}`);
  process.exit(1);
}

if (tools.length === 0) {
  console.log(
    "No static analysis tools available — install cppcheck, clang-tidy, or flawfinder",
  );
  process.exit(0);
}

console.log(`Tools: ${tools.join(", ")}`);
console.log();

// All start now and share the pool. What they report is printed in this order,
// whichever tool finishes first.
const checks: Promise<ICheckReport>[] = [];
// flawfinder reads the text alone, so it is not told what a file is for
if (tools.some((tool) => tool !== "flawfinder")) {
  requireCrossToolchains();
  const { files, report } = GeneratedFiles.read(allFiles);
  checks.push(Promise.resolve(report));
  if (tools.includes("cppcheck")) checks.push(runCppcheck(files));
  if (tools.includes("clang-tidy")) checks.push(runClangTidy(files));
  if (tools.includes("misra")) checks.push(runMisra(files));
}
if (tools.includes("flawfinder")) checks.push(runFlawfinder());

let failures = 0;
let skipped = 0;
for (const check of checks) {
  const report = await check;
  for (const skip of report.skipped) printProblem("SKIP", skip);
  for (const failure of report.failures) printProblem("FAIL", failure);
  skipped += report.skipped.length;
  failures += report.failures.length;
}

console.log();
if (skipped > 0) {
  console.log(
    `${skipped} file(s) could not be analyzed and do not fail the check: their fixtures are test-transpile-only`,
  );
}
if (failures > 0) {
  console.error(`${failures} validation failure(s)`);
  process.exit(1);
}
console.log(
  selectedTool === "all" && missingTools.length > 0
    ? `The checks that ran passed. Not installed, so not run: ${missingTools.join(", ")}`
    : "All static analysis checks passed",
);
