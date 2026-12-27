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
 *   npm run validate:c                   # Run all available checks
 *   npm run validate:c -- --require-all  # Fail when one is not available
 *   npm run validate:c -- --full         # Analyze every file again
 *   npm run validate:c -- --tool misra   # Run one tool
 *
 * The tools run side by side, at most `CNX_JOBS` programs at once in total
 * (`JobLimit`). Failures are printed in a fixed order, whatever finished first.
 *
 * cppcheck, clang-tidy and MISRA read each file for the target it was generated
 * for (`GeneratedFiles`), so the compilers of all targets must be installed.
 * flawfinder reads the text alone.
 *
 * A file that a tool says it cannot analyze fails the check. Only a fixture
 * that cannot be compiled without destroying what it tests, marked both
 * `// test-transpile-only` and `// test-uncompilable`, is exempt
 * (`CheckReport.unanalyzed`): an error of clang-tidy in its files, or a target
 * with no compiler, is printed as a skip. `test-transpile-only` alone is not a
 * way to keep a stale fixture: one that can compile must be fixed and analyzed.
 * Every tool also gets files with a known fault, and it fails the check when it
 * says nothing about one (`KnownFaults`, `MisraControl`).
 *
 * MISRA skips a file whose last analysis was clean when nothing that analysis
 * depends on has changed (`MisraRun`). With `--full`, or in CI, it skips none.
 *
 * Security: All external tool invocations use execFile or execFileSync (not
 * exec) to prevent shell injection. File paths come from filesystem traversal,
 * not user input.
 *
 * This file is the command line. `ValidateC` runs the checks.
 */

import { join } from "node:path";
import { parseArgs } from "node:util";

import CaughtError from "../src/cnx/utils/CaughtError";
import TestPlace from "./runner/TestPlace";
import WrittenFiles from "./runner/WrittenFiles";
import type TAnalysisTool from "./types/TAnalysisTool";
import CompilerEnvironment from "./utils/CompilerEnvironment";
import JobLimit from "./utils/JobLimit";
import ProcessPool from "./utils/ProcessPool";
import ToolRun from "./validate-c/ToolRun";
import ValidateC from "./validate-c/ValidateC";

/** The tests of the project that this is run in */
const PLACE = TestPlace.ofProject(process.cwd());

const CORPUS = {
  includeDir: PLACE.sharedInclude,
  generated: WrittenFiles.read(PLACE, ".test.c", ".test.cpp"),
  // Beside the transpiler's own caches: git ignores `.cnx/`, and nothing else
  // reads or clears this directory
  misraResults: join(PLACE.root, ".cnx/validate-c/misra-clean.json"),
};

// The tools read headers, and so does GCC when it is asked where they are
CompilerEnvironment.enter();

/** Shared by every tool, so that `CNX_JOBS` limits all of them together */
const pool = new ProcessPool(JobLimit.of(process.env.CNX_JOBS));

// ============================================================================
// CLI argument parsing
// ============================================================================

/** Each check, and the program it needs. MISRA is an addon of cppcheck. */
const PROGRAMS: ReadonlyMap<TAnalysisTool, string> = new Map([
  ["cppcheck", "cppcheck"],
  ["clang-tidy", "clang-tidy"],
  ["misra", "cppcheck"],
  ["flawfinder", "flawfinder"],
]);
const ALL_TOOLS = [...PROGRAMS.keys()];

/** What the command line asks for. An option it does not know stops the run. */
function parseOptions() {
  try {
    return parseArgs({
      options: {
        full: { type: "boolean", default: false },
        "require-all": { type: "boolean", default: false },
        tool: { type: "string", default: "all" },
      },
    }).values;
  } catch (error: unknown) {
    console.error(`Error: ${CaughtError.messageOf(error)}`);
    process.exit(1);
  }
}

/** The checks that `--tool` asks for. */
function toolsNamed(name: string): readonly TAnalysisTool[] {
  if (name === "all") return ALL_TOOLS;
  const tools = ALL_TOOLS.filter((known) => known === name);
  if (tools.length === 0) {
    console.error(`Invalid tool: ${name}`);
    console.error(`Valid options: ${ALL_TOOLS.join(", ")}, all`);
    process.exit(1);
  }
  return tools;
}

const options = parseOptions();
const askedTools = toolsNamed(options.tool.toLowerCase());

/** CI checks everything on its own, so it takes no result from another run */
const fullRun = options.full || Boolean(process.env.CI);

// ============================================================================
// Tool detection
// ============================================================================

const versions = new Map(
  [...new Set(PROGRAMS.values())].map((program) => [
    program,
    ToolRun.versionOf(program),
  ]),
);
const isMissing = (tool: TAnalysisTool) =>
  versions.get(PROGRAMS.get(tool)!) === null;

const missingTools = askedTools.filter(isMissing);
const tools = askedTools.filter((tool) => !isMissing(tool));

// CI asks for each check by name, and the gate requires them all. Both see only
// whether a run passed, and one that left a check out would pass (#1811)
if (
  missingTools.length > 0 &&
  (options["require-all"] || askedTools.length === 1)
) {
  for (const tool of missingTools) {
    console.error(
      `Error: ${PROGRAMS.get(tool)} is not installed, so the ${tool} check cannot run`,
    );
  }
  process.exit(1);
}

if (tools.length === 0) {
  console.log(
    "No static analysis tools available — install cppcheck, clang-tidy, or flawfinder",
  );
  process.exit(0);
}

/** A check as the first line names it: what it can find depends on its version. */
function nameWithVersion(tool: TAnalysisTool): string {
  const program = PROGRAMS.get(tool)!;
  const number = /\d+(?:\.\d+)+/.exec(versions.get(program) ?? "")?.[0];
  const version = `${program} ${number ?? "of an unknown version"}`;
  return tool === program ? version : `${tool} (${version})`;
}

console.log(`Tools: ${tools.map(nameWithVersion).join(", ")}`);
console.log();

// ============================================================================
// Main
// ============================================================================

if (!(await ValidateC.run(pool, CORPUS, { tools, full: fullRun }))) {
  process.exit(1);
}
console.log(
  missingTools.length > 0
    ? `The checks that ran passed. Not installed, so not run: ${missingTools.join(", ")}`
    : "All static analysis checks passed",
);
