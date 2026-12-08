/**
 * #2655: what `coverage:matrix:check` reads, what fails it, and everything it
 * prints, with the exit code. All of it is apart from the CLI so that a test
 * runs it: the CLI's guard for the registry's ADR column was replaced with
 * `void columnFaults;` and every test stayed green. The CLI only prints the
 * outcome (CheckOutcome.report) and exits with its code.
 */

import { existsSync, readFileSync } from "node:fs";

import ErrorCodeRegistry from "../diagnostics/ErrorCodeRegistry";
import FileScanner from "../utils/FileScanner";
import GeneratedMarkdown from "../utils/GeneratedMarkdown";
import AdrDeclarationReader from "./AdrDeclarationReader";
import FixtureOccupancy from "./FixtureOccupancy";
import MatrixRenderer from "./MatrixRenderer";
import MatrixReport from "./MatrixReport";
import MatrixRule from "./MatrixRule";
import type ICheckOutcome from "../types/ICheckOutcome";
import type IMatrixCheckInput from "../types/IMatrixCheckInput";
import type IMatrixGateRead from "../types/IMatrixGateRead";
import type IMatrixPaths from "../types/IMatrixPaths";
import type IMatrixViolation from "../types/IMatrixViolation";
import type IPositionViolation from "../types/IPositionViolation";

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

  const errors = unoccupiedErrors(input);
  if (errors.length > 0) {
    lines.push(`${errors.length} cell(s) declared \`error\` are unoccupied:`);
    lines.push(...errors.map((v) => violationLine(v)));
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
    lines.push(...positionFailures.map((v) => positionLine(v)));
  }
  return lines;
}

/** The cells declared `error` that no fixture occupies: decided here only */
function unoccupiedErrors(input: IMatrixGateRead): IMatrixViolation[] {
  return MatrixReport.violations(input.declarations, input.occupancy).filter(
    (v) => v.severity === "error",
  );
}

/** One unoccupied cell, as the gate lists it */
function violationLine(violation: IMatrixViolation): string {
  return `  ${violation.severity}  ADR-${violation.adr}  ${violation.context} / ${violation.relationship}`;
}

/** #1618: one position row the fixtures contradict, as the gate lists it */
function positionLine(violation: IPositionViolation): string {
  return `  ADR-${violation.id}  ${violation.position} (${violation.severity})`;
}

/**
 * Explain an empty `error` cell when the ADR's fixtures cannot be placed.
 *
 * A cell is occupied from a source POSITION: a diagnostic's, or one recorded by
 * `AdrProvenance` where the rule fired (#1241). A tagged fixture that supplies
 * neither -- an ADR covering codegen behavior with no recording site -- has real
 * fixtures that still cannot satisfy a declared `error` cell. Without this the
 * gate is red with no path to green and no explanation.
 */
function contextNotDerivableHint(input: IMatrixGateRead): string[] {
  const affected = [
    ...new Set(unoccupiedErrors(input).map((violation) => violation.adr)),
  ].filter(
    (adr) => (input.occupancy.get(adr)?.fixturesWithoutContext.length ?? 0) > 0,
  );
  if (affected.length === 0) return [];
  return [
    "",
    `Note: ADR-${affected.join(", ADR-")} ${affected.length === 1 ? "has" : "have"} linked fixtures whose context could not be derived.`,
    "A cell is occupied from a source position: a diagnostic's, or one recorded by",
    'AdrProvenance.record("NNN", line) where the rule fired. These fixtures supply neither.',
    "If this ADR governs codegen shape, add a recording site at the decision -- see",
    "ScopeGenerator (ADR-016) and TypeValidator (ADR-057) for the one-line pattern.",
  ];
}

/**
 * What the gate lists without failing: unoccupied `warn` cells and
 * positions, occupied `off` cells of an ADR-wide or rule table (#2303), and
 * codes no ADR's code table gates (#2301).
 */
function listed(input: IMatrixGateRead): string[] {
  const { declarations, occupancy } = input;
  const lines: string[] = [];
  const warnings = MatrixReport.violations(declarations, occupancy).filter(
    (v) => v.severity === "warn",
  );
  if (warnings.length > 0) {
    lines.push(`${warnings.length} cell(s) declared \`warn\` are unoccupied:`);
    lines.push(...warnings.map((v) => violationLine(v)));
  }
  const positionWarnings = MatrixReport.positionViolations(
    input.positionDeclarations,
    occupancy,
  ).filter((v) => v.severity === "warn");
  if (positionWarnings.length > 0) {
    lines.push(
      `${positionWarnings.length} position(s) declared \`warn\` that no fixture reaches:`,
    );
    lines.push(...positionWarnings.map((v) => positionLine(v)));
  }
  const otherContradictions = MatrixReport.contradictions(
    declarations,
    occupancy,
  ).filter((c) => !MatrixRule.isCode(c.adr));
  if (otherContradictions.length > 0) {
    lines.push(
      `${otherContradictions.length} \`off\` cell(s) of an ADR-wide or rule table occupied by a tagged fixture (#2303):`,
    );
    lines.push(
      ...otherContradictions.map(
        (c) => `  ADR-${c.adr}  ${c.context} / ${c.relationship}`,
      ),
    );
  }
  // #1620 review: listed rather than failed until #2301 gives every
  // registered code an owner or marks it as having none.
  const ungated = MatrixReport.ungatedCodes(declarations, occupancy);
  if (ungated.length > 0) {
    lines.push(
      `${ungated.length} code(s) asserted by tagged fixtures but declared by no ADR's code table (#2301):`,
    );
    lines.push(...ungated.map((id) => `  ADR-${id}`));
  }
  return lines;
}

/**
 * The gate's verdict on what it read: its failures, or else what it lists
 * and what it enforced. The "satisfied" line counts what was enforced: an
 * identical line for twelve obligations and for zero is what would let a
 * silently-emptied severity table pass unremarked in a CI log.
 */
function outcome(input: IMatrixCheckInput): ICheckOutcome {
  const errors = failures(input);
  if (errors.length > 0) {
    // The hint explains the failures, so it is printed after them.
    return {
      ok: false,
      errors: [...errors, ...contextNotDerivableHint(input)],
      info: [],
    };
  }
  return {
    ok: true,
    errors: [],
    info: [
      `Scope-context matrix is satisfied ` +
        `(${input.declarations.size} ADR(s), ${MatrixReport.obligationCount(input.declarations)} obligation(s), ` +
        `${MatrixReport.obligationCount(input.positionDeclarations)} position obligation(s))`,
    ],
    warnings: listed(input),
  };
}

/**
 * docs/scope-context-matrix.md as rendered from what the gate read, formatted
 * as the committed file is stored.
 */
async function document(
  gate: IMatrixGateRead,
  reportPath: string,
): Promise<string> {
  return GeneratedMarkdown.format(
    [
      MatrixRenderer.renderDocument(gate.declarations, gate.occupancy),
      MatrixRenderer.renderPositions(gate.positionDeclarations, gate.occupancy),
    ].join("\n"),
    reportPath,
  );
}

/**
 * `coverage:matrix:check`: read, render, compare the document with the one
 * committed at `paths.reportPath`, and decide.
 */
async function check(paths: IMatrixPaths): Promise<ICheckOutcome> {
  const gate = await read(paths);
  const committed = existsSync(paths.reportPath)
    ? readFileSync(paths.reportPath, "utf-8")
    : "";
  const rendered = await document(gate, paths.reportPath);
  return outcome({ ...gate, stale: committed !== rendered });
}

class MatrixCheck {
  static read = read;
  /** @public test seam: matrix-check.test.ts drives each failure directly */
  static failures = failures;
  /** @public test seam: matrix-check.test.ts drives the verdict directly */
  static outcome = outcome;
  static document = document;
  static check = check;
}

export default MatrixCheck;
