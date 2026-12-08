#!/usr/bin/env tsx
/**
 * Issue #1219: the scope-context test matrix.
 *
 * Modes are write / check / console, following
 * `scripts/toolchain-requirements.ts` rather than `grammar-coverage.ts`: the
 * latter's `check` never writes and never diffs, which is why
 * GRAMMAR-COVERAGE.md drifted for seven months (#1150). `check` here
 * regenerates in memory, diffs against what is committed, AND enforces the
 * declared obligations.
 */

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import chalk from "chalk";

import MatrixCheck from "./matrix/MatrixCheck";
import MatrixReport from "./matrix/MatrixReport";
import type IMatrixPaths from "./types/IMatrixPaths";
import CheckOutcome from "./utils/CheckOutcome";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const decisionsDir = join(rootDir, "docs", "decisions");
const testsDir = join(rootDir, "tests");
const reportPath = join(rootDir, "docs", "scope-context-matrix.md");
const registryPath = join(rootDir, "docs", "error-codes.md");
const searchPaths = [join(testsDir, "include")];

const paths: IMatrixPaths = {
  decisionsDir,
  registryPath,
  testsDir,
  searchPaths,
  reportPath,
};

function printViolations(
  violations: ReturnType<typeof MatrixReport.violations>,
): void {
  for (const violation of violations) {
    const label =
      violation.severity === "error"
        ? chalk.red("error")
        : chalk.yellow("warn");
    console.log(
      `  ${label}  ADR-${violation.adr}  ${violation.context} / ${violation.relationship}`,
    );
  }
}

/** #1618: position rows the fixtures contradict, one per line. */
function printPositionViolations(
  violations: ReturnType<typeof MatrixReport.positionViolations>,
): void {
  if (violations.length === 0) return;
  console.log(
    chalk.yellow(
      `${violations.length} position(s) declared \`warn\` or \`error\` that no fixture reaches, or \`off\` that one does:`,
    ),
  );
  for (const v of violations) {
    console.log(chalk.yellow(`  ADR-${v.id}  ${v.position} (${v.severity})`));
  }
}

function printSummary(
  violations: ReturnType<typeof MatrixReport.violations>,
): void {
  const errors = violations.filter((v) => v.severity === "error").length;
  const warnings = violations.length - errors;
  console.log(`\n${errors} error, ${warnings} warn`);
}

async function main(): Promise<void> {
  const mode = process.argv[2] ?? "console";

  if (!["write", "check", "console", "gaps"].includes(mode)) {
    console.error(`Unknown mode: ${mode}`);
    console.error(
      "Usage: tsx scripts/adr-matrix.ts [write|check|console|gaps]",
    );
    process.exit(1);
  }

  // #2655: what the check decides and prints is MatrixCheck.check's, which
  // has tests; here it is only printed, and the exit code set. Setting it,
  // rather than exiting, lets the printed lines drain to a pipe first.
  if (mode === "check") {
    process.exitCode = CheckOutcome.report(await MatrixCheck.check(paths));
    return;
  }

  const gate = await MatrixCheck.read(paths);
  const document = await MatrixCheck.document(gate, reportPath);

  if (mode === "write") {
    writeFileSync(reportPath, document, "utf-8");
    console.log(chalk.green(`Wrote ${reportPath}`));
    return;
  }

  const violations = MatrixReport.violations(gate.declarations, gate.occupancy);
  if (mode === "console") console.log(document);
  if (violations.length > 0) {
    console.log(chalk.bold("\nUnmet obligations:"));
    printViolations(violations);
  }
  printPositionViolations(
    MatrixReport.positionViolations(gate.positionDeclarations, gate.occupancy),
  );
  printSummary(violations);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
