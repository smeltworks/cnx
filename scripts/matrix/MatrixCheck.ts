/**
 * #2655: what `coverage:matrix:check` reads, and what fails it, one line per
 * entry. Both are apart from the CLI so that a test runs them: the CLI's
 * guard for the registry's ADR column was replaced with `void columnFaults;`
 * and every test stayed green.
 */

import { existsSync, readFileSync } from "node:fs";

import ErrorCodeRegistry from "../diagnostics/ErrorCodeRegistry";
import FileScanner from "../utils/FileScanner";
import AdrDeclarationReader from "./AdrDeclarationReader";
import FixtureOccupancy from "./FixtureOccupancy";
import MatrixReport from "./MatrixReport";
import MatrixRule from "./MatrixRule";
import type IMatrixCheckInput from "../types/IMatrixCheckInput";
import type IMatrixGateRead from "../types/IMatrixGateRead";
import type IMatrixPaths from "../types/IMatrixPaths";

/**
 * Read what the gate checks: the registry's ADR column, then every ADR's
 * tables against it, then which cells the fixtures occupy.
 */
async function read(paths: IMatrixPaths): Promise<IMatrixGateRead> {
  const column = ErrorCodeRegistry.adrColumn(
    readFileSync(paths.registryPath, "utf-8"),
    AdrDeclarationReader.numbers(paths.decisionsDir),
  );
  const declarations = AdrDeclarationReader.read(paths.decisionsDir, column);
  const positionDeclarations = AdrDeclarationReader.readPositions(
    paths.decisionsDir,
    column,
  );
  const fixtures = existsSync(paths.testsDir)
    ? FileScanner.findTestFiles(paths.testsDir)
    : [];
  const occupancy = await FixtureOccupancy.build(fixtures, paths.testsDir, [
    ...paths.searchPaths,
  ]);
  return {
    columnFaults: column.faults,
    declarationErrors: [
      ...declarations.values(),
      ...positionDeclarations.values(),
    ].flatMap((declaration) => declaration.errors),
    declarations,
    positionDeclarations,
    occupancy,
  };
}

/** Every failure, in the order the CLI prints them; none when the gate passes */
function failures(input: IMatrixCheckInput): string[] {
  const lines: string[] = [];
  const { declarations, positionDeclarations, occupancy } = input;

  // A cell with a fault gives its code to no ADR, so the gate reads nothing
  // for it; the fault is what says so.
  if (input.columnFaults.length > 0) {
    lines.push("docs/error-codes.md's ADR column (npm run error-codes:check):");
    lines.push(...input.columnFaults.map((fault) => `  ${fault}`));
  }

  if (input.declarationErrors.length > 0) {
    lines.push("Malformed MATRIX-SEVERITY table:");
    lines.push(...input.declarationErrors.map((error) => `  ${error}`));
  }

  const undeclared = MatrixReport.undeclaredRules(declarations, occupancy);
  if (undeclared.length > 0) {
    lines.push(
      "Provenance recorded for a rule no ADR declares a MATRIX-SEVERITY table for:",
    );
    lines.push(...undeclared.map((id) => `  ADR-${id}`));
  }

  // #1620 review: an occupied `off` cell in a code table fails. An ADR-wide or
  // rule table's is listed by the CLI until #2303 resolves ADR-010's.
  const codeContradictions = MatrixReport.contradictions(
    declarations,
    occupancy,
  ).filter((c) => MatrixRule.isCode(c.adr));
  if (codeContradictions.length > 0) {
    lines.push(
      `${codeContradictions.length} cell(s) declared or left \`off\` are occupied by a tagged fixture:`,
    );
    lines.push(
      ...codeContradictions.map(
        (c) => `  ADR-${c.adr}  ${c.context} / ${c.relationship}`,
      ),
    );
  }

  if (input.stale) {
    lines.push(
      "docs/scope-context-matrix.md is stale. Run: npm run coverage:matrix",
    );
  }

  const errors = MatrixReport.violations(declarations, occupancy).filter(
    (v) => v.severity === "error",
  );
  if (errors.length > 0) {
    lines.push(`${errors.length} cell(s) declared \`error\` are unoccupied:`);
  }

  // #1618: a position declared `error` that no fixture reaches, or one left
  // `off` that a fixture reaches, fails whatever context the fixtures are in.
  const positionFailures = MatrixReport.positionViolations(
    positionDeclarations,
    occupancy,
  ).filter((v) => v.severity !== "warn");
  if (positionFailures.length > 0) {
    lines.push(
      `${positionFailures.length} position(s) no fixture of the code reaches (\`error\`) or one reaches (\`off\`):`,
    );
    lines.push(
      ...positionFailures.map(
        (v) => `  ADR-${v.id}  ${v.position} (${v.severity})`,
      ),
    );
  }
  return lines;
}

class MatrixCheck {
  static read = read;
  static failures = failures;
}

export default MatrixCheck;
