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

  if (mode === "console") console.log(document);
  // #2655: the sections and rows are the check's own (MatrixCheck.gaps).
  for (const line of MatrixCheck.gaps(gate)) console.log(line);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
