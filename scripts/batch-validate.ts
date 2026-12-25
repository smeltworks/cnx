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
 *
 * This file is the command line. `ValidateC` runs the checks.
 */

import { join } from "node:path";

import type TAnalysisTool from "./types/TAnalysisTool";
import JobLimit from "./utils/JobLimit";
import ProcessPool from "./utils/ProcessPool";
import SourceModule from "./utils/SourceModule";
import ToolRun from "./validate-c/ToolRun";
import ValidateC from "./validate-c/ValidateC";

const CORPUS = {
  dir: join(SourceModule.rootDir, "tests"),
  // Beside the transpiler's own caches: git ignores `.cnx/`, and nothing else
  // reads or clears this directory
  misraResults: join(SourceModule.rootDir, ".cnx/validate-c/misra-clean.json"),
};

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

/** The check that `--tool` names, or undefined when it asks for all of them. */
function parseTool(): TAnalysisTool | undefined {
  const args = process.argv.slice(2);
  let name = "all";

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--tool" && args[i + 1]) {
      name = args[i + 1].toLowerCase();
    }
  }

  const tool = ALL_TOOLS.find((known) => known === name);
  if (tool === undefined && name !== "all") {
    console.error(`Invalid tool: ${name}`);
    console.error(`Valid options: ${ALL_TOOLS.join(", ")}, all`);
    process.exit(1);
  }
  return tool;
}

const selectedTool = parseTool();

/** CI checks everything on its own, so it takes no result from another run */
const fullRun = process.argv.includes("--full") || Boolean(process.env.CI);

// ============================================================================
// Tool detection
// ============================================================================

const versions = new Map(
  [...new Set(PROGRAMS.values())].map((program) => [
    program,
    ToolRun.versionOf(program),
  ]),
);

const missingTools = [...PROGRAMS]
  .filter(([, program]) => versions.get(program) === null)
  .map(([tool]) => tool);

// CI asks for each check by name. On a runner without its tool, a check that
// was only skipped would be reported as passed (#1811).
if (selectedTool !== undefined && missingTools.includes(selectedTool)) {
  console.error(
    `Error: ${PROGRAMS.get(selectedTool)} is not installed, so --tool ${selectedTool} cannot run`,
  );
  process.exit(1);
}

/** The checks of this run. A run of them all leaves out the missing ones. */
const tools =
  selectedTool === undefined
    ? ALL_TOOLS.filter((tool) => !missingTools.includes(tool))
    : [selectedTool];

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
  selectedTool === undefined && missingTools.length > 0
    ? `The checks that ran passed. Not installed, so not run: ${missingTools.join(", ")}`
    : "All static analysis checks passed",
);
