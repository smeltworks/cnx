#!/usr/bin/env tsx
/**
 * cnx Integration Test Runner
 *
 * Comprehensive testing for transpiler output:
 * - Finds all .test.cnx test files (helpers without .test are skipped)
 * - Transpiles each file
 * - Compares output to .expected.c file (if exists)
 * - For error tests, compares to .expected.error file
 * - ALWAYS validates generated C:
 *   1. GCC compilation check
 *   2. Cppcheck static analysis
 *   3. Clang-tidy analysis
 *   4. MISRA C compliance check
 *   5. Execution test (if test-execution marker present)
 *
 * Execution testing:
 * - Add test-execution comment at top of .cnx file to enable
 * - Test must return 0 for success, non-zero for failure
 * - ARM tests (using LDREX/STREX/PRIMASK) auto-skip execution
 *
 * Usage:
 *   npm test                              # Run all tests with full validation (parallel)
 *   npm test -- --update                  # Update snapshots
 *   npm test -- --quiet                   # Minimal output (errors + summary only)
 *   npm test -- --jobs 4                  # Run with 4 parallel workers
 *   npm test -- --jobs 1                  # Run sequentially (no parallelism)
 *   CNX_JOBS=4 npm test                   # The same limit, for every check (--jobs wins)
 *   npm test -- --transpile-only          # Transpile + snapshot comparison only (no compile/execute)
 *   npm test -- tests/enum                # Run specific directory
 *   npm test -- tests/enum/my.test.cnx    # Run single test file
 */

import { existsSync, statSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, fork } from "node:child_process";
import ITools from "./types/ITools";
import ITestOptions from "./types/ITestOptions";
import ITestResult from "./types/ITestResult";
import ITestTotals from "./types/ITestTotals";
import TExecSkipReason from "./types/TExecSkipReason";

// Import shared test utilities
import NodeFileSystem from "../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TestUtils from "./test-utils";
import TargetMatrix from "./TargetMatrix";
import type ITargetCell from "./types/ITargetCell";
import FixtureScheduler from "./utils/FixtureScheduler";
import FixtureWorkers from "./utils/FixtureWorkers";
import FileScanner from "./utils/FileScanner";
import JobLimit from "./utils/JobLimit";
import RunAccount from "./utils/RunAccount";
import TestOutcome from "./utils/TestOutcome";
import chalk from "chalk";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, "..");

/** A fixture's path as the output shows it: from the project's folder. */
function shortPath(cnxFile: string): string {
  return cnxFile.replace(rootDir + "/", "");
}

/**
 * Check if validation tools are available
 *
 * Static analysis tools (cppcheck, clang-tidy, MISRA, flawfinder) run as a
 * separate batch step via `npm run validate:c` / scripts/batch-validate.ts.
 */
function checkValidationTools(): ITools {
  const tools: ITools = {
    gcc: false,
    matrix: new TargetMatrix(NodeFileSystem.instance),
  };

  try {
    execFileSync("gcc", ["--version"], { encoding: "utf-8", stdio: "pipe" });
    tools.gcc = true;
  } catch {
    // gcc not available
  }

  return tools;
}

/**
 * Get mode indicator string for display
 */
function getModeIndicator(result: ITestResult): string {
  const modes: string[] = [];
  if (result.cResult && !result.cSkipped) modes.push("C");
  // "CPP" rather than "C++": joined with "+" the label reads "[C+C++]",
  // where the separator and the language name run together.
  if (result.cppResult && !result.cppSkipped) modes.push("CPP");
  // Only show indicator if running both modes
  if (modes.length === 2) {
    // Show parity status if both modes executed
    if (result.parityChecked && result.parityPassed) {
      return chalk.green(` [${modes.join("+")} PARITY]`);
    }
    return chalk.dim(` [${modes.join("+")}]`);
  }
  return "";
}

/**
 * Render why execution was skipped, or nothing when it was not.
 *
 * Issue #1397: this used to be a fixed `(exec skipped: ARM)` on any skip, while
 * two of the three skips are transpile-only -- so the stated cause was wrong in
 * the common case. An unrecorded reason prints bare rather than borrowing one.
 */
function execSkipNote(reason: TExecSkipReason | null): string {
  if (reason === null) {
    return "";
  }
  const details: Record<TExecSkipReason, string> = {
    target: ": not the host",
    xfail: ": host cell is an expected failure",
    "transpile-only": ": transpile-only",
    unspecified: "",
  };
  const label = "exec skipped";
  const detail = details[reason];
  return ` ${chalk.dim(`(${label}${detail})`)}`;
}

/**
 * #1668 box 15: which targets ran the fixture and how -- executed on the
 * host, compiled for the others, and each expected failure or target nothing
 * could compile for, by name.
 */
function targetsNote(cells: readonly ITargetCell[] | undefined): string {
  if (cells === undefined || cells.length === 0) {
    return "";
  }
  const named = (outcome: ITargetCell["outcome"]): string[] => [
    ...new Set(
      cells
        .filter((cell) => cell.outcome === outcome)
        .map((cell) => cell.target),
    ),
  ];
  const executed = named("executed");
  const groups: Array<[string, string[]]> = [
    ["executed", executed],
    [
      "compiled",
      named("compiled").filter((target) => !executed.includes(target)),
    ],
    ["xfail", named("xfail")],
  ];
  const parts = groups
    .filter((group) => group[1].length > 0)
    .map((group) => `${group[0]}: ${group[1].join(", ")}`);
  return parts.length === 0 ? "" : ` ${chalk.dim(`(${parts.join("; ")})`)}`;
}

/**
 * #1668 box 15: every target cell the run produced, by target and outcome,
 * and how many fixtures ran for one target alone rather than the matrix.
 */
const targetTotals = new Map<string, Map<string, number>>();
let pinnedFixtures = 0;

function recordTargets(result: ITestResult): void {
  const cells = result.cells ?? [];
  if (cells.length === 0) {
    return;
  }
  for (const cell of cells) {
    const outcomes = targetTotals.get(cell.target) ?? new Map<string, number>();
    outcomes.set(cell.outcome, (outcomes.get(cell.outcome) ?? 0) + 1);
    targetTotals.set(cell.target, outcomes);
  }
  const matrix = TargetMatrix.CROSS.every((target) =>
    cells.some((cell) => cell.target === target),
  );
  if (!matrix) {
    pinnedFixtures += 1;
  }
}

/** The per-target totals, in quiet mode too (#1668's addendum, A6.5) */
function printTargetTotals(): void {
  if (targetTotals.size === 0) {
    return;
  }
  const targets = [...targetTotals.entries()].map(
    ([target, outcomes]) =>
      `${target} ${[...outcomes.entries()].map(([outcome, count]) => `${count} ${outcome}`).join(", ")}`,
  );
  console.log(
    `${chalk.cyan("Target cells:")} ${targets.join("; ")}; ${pinnedFixtures} fixtures pinned to one target`,
  );
}

/**
 * Print a test result
 */
function printResult(
  relativePath: string,
  result: ITestResult,
  quietMode: boolean,
): void {
  const modeIndicator = getModeIndicator(result);
  const outcome = TestOutcome.classify(result);

  if (outcome.kind === "updated") {
    if (!quietMode) {
      console.log(`${chalk.yellow("UPDATED")} ${relativePath}${modeIndicator}`);
    }
    return;
  }

  if (outcome.kind === "passed") {
    if (!quietMode) {
      console.log(
        `${chalk.green("PASS")}    ${relativePath}${modeIndicator}${execSkipNote(outcome.execSkip)}${targetsNote(result.cells)}`,
      );
    }
    return;
  }

  // An `if`-chain falls through, so a kind added to TTestOutcome would be
  // silently rendered as a failure here. This makes that a compile error the
  // moment `scripts/` enters `tsconfig` (#1489), and a loud one before then.
  if (outcome.kind !== "failed") {
    const unhandled: never = outcome;
    throw new Error(`unhandled test outcome: ${JSON.stringify(unhandled)}`);
  }

  console.log(
    `${chalk.red("FAIL")}    ${relativePath}${modeIndicator}${targetsNote(result.cells)}`,
  );

  // Issue #1397: a missing snapshot fails the build, so it prints as a failure
  // rather than as SKIP. There is nothing to diff against, so the line carries
  // the command that creates the snapshot instead of the generated output.
  if (outcome.missingSnapshot) {
    console.log(
      `        ${chalk.dim(`no snapshot - run: npm test -- ${relativePath} --update`)}`,
    );
    return;
  }

  console.log(`        ${chalk.dim(result.message ?? "")}`);
  // #1668 box 15: every other target cell that failed, so one run shows the
  // whole matrix rather than the first failing cell
  for (const cell of result.cells ?? []) {
    if (cell.outcome === "failed" && cell.detail !== result.message) {
      const firstLine = (cell.detail ?? "").split("\n")[0];
      console.log(
        `        ${chalk.dim(`${cell.target} ${cell.mode}: ${firstLine}`)}`,
      );
    }
  }
  if (result.expected && result.actual) {
    console.log(`        ${chalk.dim("Expected:")}`);
    console.log(
      `        ${result.expected.split("\n").slice(0, 5).join("\n        ")}`,
    );
    console.log(`        ${chalk.dim("Actual:")}`);
    console.log(
      `        ${result.actual.split("\n").slice(0, 5).join("\n        ")}`,
    );
  } else if (result.actual) {
    // Just actual (no expected) - for compilation/analysis errors
    console.log(
      `        ${result.actual.split("\n").slice(0, 5).join("\n        ")}`,
    );
  }
  // Show execution error if present
  if (result.execError) {
    console.log(`        ${chalk.red("Exec error:")} ${result.execError}`);
  }
  // Show warning error if present (test-no-warnings failure)
  if (result.warningError) {
    console.log(`        ${chalk.red("Warning:")} ${result.warningError}`);
  }
  // Show parity mismatch details (Issue #922)
  if (result.parityError) {
    console.log(
      `        ${chalk.red("Parity mismatch - C and C++ outputs differ:")}`,
    );
    for (const line of result.parityError.split("\n").slice(0, 10)) {
      console.log(`          ${chalk.dim(line)}`);
    }
  }
}

/**
 * Run the fixtures side by side, each in one of `places` worker processes.
 */
async function runTestsParallel(
  account: RunAccount,
  cnxFiles: string[],
  updateMode: boolean,
  tools: ITools,
  places: number,
  options: ITestOptions,
): Promise<void> {
  // Issue #1488: a fixture's run writes its dependencies' generated files in
  // place, so two fixtures sharing one write the same generated `.h` at once
  // and the snapshot comparison reads a file mid-rewrite -- the same commit
  // failing on CI and passing on re-run. A fixture's include closure acts as
  // a lock: it starts only when no in-flight fixture holds a file in it.
  // Fixtures that share nothing -- the overwhelming majority -- are
  // unconstrained and still run fully parallel.
  const scheduler = new FixtureScheduler(cnxFiles, (file) =>
    TestUtils.helperClosure(file),
  );
  const workers = new FixtureWorkers(
    scheduler,
    () =>
      fork(join(__dirname, "test-worker.ts"), [], {
        execArgv: ["--import", "tsx"],
        // What a dying worker says of itself is seen nowhere else, and a pipe
        // that nobody reads stops a worker that fills it
        stdio: ["ignore", "inherit", "inherit", "ipc"],
      }),
    { type: "init", rootDir, gcc: tools.gcc, options },
    (cnxFile) => ({ type: "test", cnxFile, updateMode }),
    (cnxFile, result) => account.take(cnxFile, result),
  );
  await workers.run(Math.min(places, cnxFiles.length));
  for (const end of workers.losses) {
    console.error(chalk.red(`A worker process was lost: ${end}`));
  }
}

/**
 * Run the fixtures one after the other, in this process.
 */
async function runTestsSequential(
  account: RunAccount,
  cnxFiles: string[],
  updateMode: boolean,
  tools: ITools,
  options: ITestOptions,
): Promise<void> {
  for (const cnxFile of cnxFiles) {
    account.take(
      cnxFile,
      await TestUtils.runTest(cnxFile, updateMode, tools, rootDir, options),
    );
  }
}

function printTotals(
  totals: ITestTotals,
  fixtures: number,
  quietMode: boolean,
): void {
  const { passed, failed, updated, noSnapshot } = totals;

  if (quietMode) {
    // Single-line summary for AI-friendly output
    const line = `${passed}/${fixtures} tests passed`;
    console.log(
      failed > 0
        ? `${line}, ${chalk.red(failed + " failed")}`
        : chalk.green(line),
    );
    return;
  }

  console.log();
  console.log(chalk.cyan("Results:"));
  console.log(`  ${chalk.green("Passed:")}  ${passed}`);
  if (failed > 0) {
    // Issue #1397: missing snapshots are a subset of the failures, reported
    // as a clarifier rather than as a bucket beside them. Printed as
    // "Skipped" they read as benign while still failing the build, and the
    // same fixture was counted in both lines.
    const noSnapshotNote =
      noSnapshot > 0 ? chalk.dim(` (${noSnapshot} with no snapshot)`) : "";
    console.log(`  ${chalk.red("Failed:")}  ${failed}${noSnapshotNote}`);
  }
  if (updated > 0) {
    console.log(`  ${chalk.yellow("Updated:")} ${updated}`);
  }
}

/** What the run came to: its totals, and each fixture that has no result. */
function printConclusion(
  account: RunAccount,
  fixtures: number,
  quietMode: boolean,
): void {
  account.reportRest();
  printTotals(account.totals, fixtures, quietMode);
  printTargetTotals();

  // Last, because the gate shows the last lines of a check that failed
  const missing = account.missing;
  if (missing.length === 0) return;
  for (const cnxFile of missing) {
    console.error(`${chalk.red("NO RESULT")} ${shortPath(cnxFile)}`);
  }
  console.error(
    chalk.red(
      `${missing.length} of ${fixtures} fixtures have no result, so this run has failed.`,
    ),
  );
}

/**
 * Main test runner
 */
async function main(): Promise<void> {
  // Only the last line of this function may say otherwise. A process whose
  // event loop has nothing left to wait for ends with this status, wherever
  // it stands.
  process.exitCode = 1;

  const args = process.argv.slice(2);
  const updateMode = args.includes("--update") || args.includes("-u");
  const quietMode = args.includes("--quiet") || args.includes("-q");
  const transpileOnly = args.includes("--transpile-only");

  // Build test options
  const testOptions: ITestOptions = {
    transpileOnly,
  };

  // Parse --jobs argument
  let numJobs: number | null = null;
  const jobsIndex = args.findIndex((arg) => arg === "--jobs" || arg === "-j");
  if (jobsIndex !== -1 && args[jobsIndex + 1]) {
    const parsed = Number.parseInt(args[jobsIndex + 1], 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      numJobs = parsed;
    }
  }
  numJobs ??= JobLimit.of(process.env.CNX_JOBS);

  // #1508 follow-up: every path argument, not just the first.
  //
  // This was `args.find(...)`, which took the first and dropped the rest in
  // silence: `npm test -- dirA dirB` ran ONLY dirA and reported its result as
  // the whole answer. Green then meant "the first path passed", which is
  // indistinguishable from "both passed" and is the more reassuring reading.
  //
  // Refused rather than supported. Running several paths is a new capability
  // with its own surface; refusing an ambiguous invocation is the removal of a
  // wrong answer, and no caller in the repo passes more than one path.
  const pathArgs = args.filter(
    (arg) =>
      !arg.startsWith("-") && (jobsIndex === -1 || arg !== args[jobsIndex + 1]), // Exclude the number after --jobs
  );

  if (pathArgs.length > 1) {
    console.error(
      chalk.red(
        `Error: expected at most one test path, got ${pathArgs.length}: ${pathArgs.join(", ")}`,
      ),
    );
    console.error(
      chalk.red(
        "Only the first would have run, and its result would have been reported as the whole suite's.",
      ),
    );
    process.exit(1);
  }

  const filterPath = pathArgs[0];

  // #2563: build the transpiler bundle before any worker forks. A worker never
  // builds, so a missing bundle has to be built here or the run stops.
  try {
    TestUtils.ensureTranspilerBundle();
  } catch (error) {
    console.error(chalk.red((error as Error).message));
    process.exit(1);
  }

  // Determine test path (file or directory). The CLI resolves a path before it
  // says which files it wrote, and a fixture's own path is compared with those.
  let testPath = join(rootDir, "tests");
  if (filterPath) testPath = resolve(rootDir, filterPath);

  // Check if path exists and determine if it's a file or directory
  if (!existsSync(testPath)) {
    console.error(chalk.red(`Error: Test path not found: ${testPath}`));
    process.exit(1);
  }

  const pathStat = statSync(testPath);
  const isSingleFile = pathStat.isFile();

  // Validate single file has correct extension
  if (isSingleFile && !testPath.endsWith(".test.cnx")) {
    console.error(
      chalk.red(`Error: Test file must end with .test.cnx: ${testPath}`),
    );
    process.exit(1);
  }

  // Always check for validation tools (validation is mandatory)
  const tools = checkValidationTools();

  // Require at least GCC for compilation check (unless transpile-only mode)
  if (!tools.gcc && !transpileOnly) {
    console.error(
      chalk.red("Error: gcc is required for C compilation validation"),
    );
    process.exit(1);
  }

  // #1668 box 13: every cross target's compiler and real library, checked
  // once before any fixture runs. A missing one fails here, loudly.
  if (!transpileOnly) {
    const problems = tools.matrix.preflight((unit, mode, toolchain) =>
      TestUtils.compileTranslationUnit(
        unit,
        dirname(unit),
        rootDir,
        mode,
        toolchain,
        false,
      ),
    );
    if (problems.length > 0) {
      console.error(
        chalk.red("Error: the target matrix cannot compile for every target:"),
      );
      for (const problem of problems) {
        console.error(chalk.red(`  ${problem}`));
      }
      console.error(
        `Install the cross toolchains: ${TargetMatrix.installCommand(rootDir)}`,
      );
      process.exit(1);
    }
  }

  if (!quietMode) {
    console.log(chalk.cyan("cnx Integration Tests"));
    console.log(
      chalk.dim(`Test ${isSingleFile ? "file" : "directory"}: ${testPath}`),
    );
    if (updateMode) {
      console.log(
        chalk.yellow("Update mode: snapshots will be created/updated"),
      );
    }

    // Show test mode
    if (transpileOnly) {
      console.log(chalk.cyan("Mode: transpile-only (skip compile/execute)"));
    } else {
      // Show available validation tools
      console.log(chalk.cyan(`Validation: ${tools.gcc ? "gcc" : "(no gcc)"}`));
    }

    // Show parallelism info
    if (numJobs > 1) {
      console.log(chalk.cyan(`Workers: ${numJobs} parallel`));
    } else {
      console.log(chalk.dim("Mode: sequential"));
    }
    console.log();
  }

  // Discover test files: single file or recursive directory scan
  const cnxFiles = isSingleFile
    ? [testPath]
    : FileScanner.findTestFiles(testPath);

  // A run that tested nothing is not a pass
  if (cnxFiles.length === 0) {
    console.error(chalk.red(`Error: No .test.cnx fixture in ${testPath}`));
    process.exit(1);
  }

  const account = new RunAccount(cnxFiles, (cnxFile, result) => {
    printResult(shortPath(cnxFile), result, quietMode);
    recordTargets(result);
  });
  // However this process ends, it says what the run came to
  process.once("exit", () =>
    printConclusion(account, cnxFiles.length, quietMode),
  );

  // #1668 box 15: each cross target transpiles into its own copy of tests/
  if (!transpileOnly) {
    testOptions.targetMirrors = TargetMatrix.createMirrors(rootDir);
  }
  try {
    if (numJobs > 1 && cnxFiles.length > 1) {
      await runTestsParallel(
        account,
        cnxFiles,
        updateMode,
        tools,
        numJobs,
        testOptions,
      );
    } else {
      await runTestsSequential(
        account,
        cnxFiles,
        updateMode,
        tools,
        testOptions,
      );
    }
  } finally {
    if (testOptions.targetMirrors !== undefined) {
      TargetMatrix.removeMirrors(testOptions.targetMirrors);
    }
  }

  process.exit(account.isGreen ? 0 : 1);
}

main();

export default main;
