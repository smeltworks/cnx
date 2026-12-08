/**
 * #2655: what fails `coverage:matrix:check`. Each failure is decided in
 * MatrixCheck, so deleting one from the gate fails a test here.
 */

import MatrixCheck from "../matrix/MatrixCheck";
import MatrixCell from "../matrix/MatrixCell";
import type IMatrixCheckInput from "../types/IMatrixCheckInput";

/** A gate that read nothing wrong */
const clean: IMatrixCheckInput = {
  columnFaults: [],
  declarationErrors: [],
  declarations: new Map(),
  positionDeclarations: new Map(),
  occupancy: new Map(),
  stale: false,
};

describe("MatrixCheck.failures", () => {
  it("passes when the gate read nothing wrong", () => {
    expect(MatrixCheck.failures(clean)).toEqual([]);
  });

  it("fails on a fault in docs/error-codes.md's ADR column", () => {
    // The column gives a code whose cell has a fault to no ADR, so no table
    // reports it: without this, a misspelled cell passed the gate.
    expect(
      MatrixCheck.failures({
        ...clean,
        columnFaults: [
          "E0879's ADR cell lists ADR-029 after ADR-071 -- list its ADRs in ascending order",
        ],
      }),
    ).toEqual([
      "docs/error-codes.md's ADR column (npm run error-codes:check):",
      "  E0879's ADR cell lists ADR-029 after ADR-071 -- list its ADRs in ascending order",
    ]);
  });

  it("fails on a fault in an ADR's tables or markers", () => {
    expect(
      MatrixCheck.failures({
        ...clean,
        declarationErrors: ["ADR-051: declares more than one ADR-wide table"],
      }),
    ).toEqual([
      "Malformed MATRIX-SEVERITY table:",
      "  ADR-051: declares more than one ADR-wide table",
    ]);
  });

  it("fails a stale docs/scope-context-matrix.md", () => {
    expect(MatrixCheck.failures({ ...clean, stale: true })).toEqual([
      "docs/scope-context-matrix.md is stale. Run: npm run coverage:matrix",
    ]);
  });

  it("fails an `error` cell no fixture occupies", () => {
    const key = MatrixCell.key("top-level-function", "same-file");
    expect(
      MatrixCheck.failures({
        ...clean,
        declarations: new Map([
          [
            "051",
            { adr: "051", severities: new Map([[key, "error"]]), errors: [] },
          ],
        ]),
      }),
    ).toEqual(["1 cell(s) declared `error` are unoccupied:"]);
  });
});
