/**
 * #2655: what fails `coverage:matrix:check`, one line per entry, from what
 * the gate read. It is apart from the CLI so each failure has a test: a
 * guard deleted from the CLI's check, the one for the registry's ADR column,
 * left every test green.
 */

import MatrixReport from "./MatrixReport";
import MatrixRule from "./MatrixRule";
import type IMatrixCheckInput from "../types/IMatrixCheckInput";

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
  static failures = failures;
}

export default MatrixCheck;
