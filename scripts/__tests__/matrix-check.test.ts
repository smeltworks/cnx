/**
 * #2655: what `coverage:matrix:check` reads and what fails it. Both are
 * decided in MatrixCheck, so deleting a failure from the gate, or dropping
 * what it reads on the way, fails a test here.
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";

import MatrixCheck from "../matrix/MatrixCheck";
import MatrixCell from "../matrix/MatrixCell";
import MatrixRule from "../matrix/MatrixRule";
import CheckOutcome from "../utils/CheckOutcome";
import type ICheckOutcome from "../types/ICheckOutcome";
import type IMatrixCheckInput from "../types/IMatrixCheckInput";
import type IMatrixPaths from "../types/IMatrixPaths";
import type IMatrixOccupancy from "../types/IMatrixOccupancy";
import type TMatrixContext from "../types/TMatrixContext";
import type TMatrixRelationship from "../types/TMatrixRelationship";

/** `id`'s occupancy: one fixture in its top-level function, same-file cell */
const occupied = (id: string): IMatrixOccupancy => ({
  adr: id,
  cells: new Map([
    [MatrixCell.key("top-level-function", "same-file"), ["f.test.cnx"]],
  ]),
  fixturesWithoutContext: [],
  positions: new Map(),
});

/** A gate that read ADR-051's one `error` cell, which no fixture occupies */
const unoccupiedError = (): IMatrixCheckInput => ({
  ...clean,
  declarations: new Map([
    [
      "051",
      {
        adr: "051",
        severities: new Map([
          [MatrixCell.key("top-level-function", "same-file"), "error"],
        ]),
        errors: [],
      },
    ],
  ]),
});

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
      "ADR matrix declarations:",
      "  ADR-051: declares more than one ADR-wide table",
    ]);
  });

  it("fails a stale docs/scope-context-matrix.md", () => {
    expect(MatrixCheck.failures({ ...clean, stale: true })).toEqual([
      "docs/scope-context-matrix.md is stale. Run: npm run coverage:matrix",
    ]);
  });

  it("fails provenance recorded for a rule no ADR declares a table for", () => {
    expect(
      MatrixCheck.failures({
        ...clean,
        occupancy: new Map([
          ["051 zero-divisor", occupied("051 zero-divisor")],
        ]),
      }),
    ).toEqual([
      "Provenance recorded for a rule no ADR declares a MATRIX-SEVERITY table for:",
      "  ADR-051 zero-divisor",
    ]);
  });

  it("fails an occupied `off` cell of a code table, and only of a code table", () => {
    // An ADR-wide table's occupied `off` cell is listed by the CLI, not failed.
    for (const id of ["023 E0603", "023"]) {
      const failures = MatrixCheck.failures({
        ...clean,
        declarations: new Map([
          [id, { adr: id, severities: new Map(), errors: [] }],
        ]),
        occupancy: new Map([[id, occupied(id)]]),
      });
      expect(failures).toEqual(
        id === "023"
          ? []
          : [
              "1 cell(s) declared or left `off` are occupied by a tagged fixture:",
              "  ADR-023 E0603  top-level-function / same-file",
            ],
      );
    }
  });

  it("fails a position no fixture reaches (`error`) or one reaches (`off`), never a `warn`", () => {
    const [first, second, third] = MatrixCell.POSITIONS;
    const failures = MatrixCheck.failures({
      ...clean,
      positionDeclarations: new Map([
        [
          "024 E0869",
          {
            adr: "024 E0869",
            severities: new Map([
              [first, "error"],
              [second, "off"],
              [third, "warn"],
            ]),
            errors: [],
          },
        ],
      ]),
      occupancy: new Map([
        [
          "024 E0869",
          {
            ...occupied("024 E0869"),
            positions: new Map([[second, ["f.test.cnx"]]]),
          },
        ],
      ]),
    });
    expect(failures).toEqual([
      "2 position(s) no fixture of the code reaches (`error`) or one reaches (`off`):",
      `  ADR-024 E0869  ${first} (error)`,
      `  ADR-024 E0869  ${second} (off)`,
    ]);
  });

  it("fails an `error` cell no fixture occupies, and lists it under the count", () => {
    // The count and the rows come from one list, so they cannot disagree.
    expect(MatrixCheck.failures(unoccupiedError())).toEqual([
      "1 cell(s) declared `error` are unoccupied:",
      "  error  ADR-051  top-level-function / same-file",
    ]);
  });
});

describe("MatrixCheck.outcome", () => {
  it("fails with the failures as its errors, and prints no verdict line", () => {
    expect(MatrixCheck.outcome({ ...clean, stale: true })).toEqual({
      ok: false,
      errors: [
        "docs/scope-context-matrix.md is stale. Run: npm run coverage:matrix",
      ],
      info: [],
    });
  });

  it("explains an unoccupied `error` cell whose ADR has fixtures it cannot place", () => {
    const outcome = MatrixCheck.outcome({
      ...unoccupiedError(),
      occupancy: new Map([
        [
          "051",
          {
            adr: "051",
            cells: new Map(),
            fixturesWithoutContext: ["f.test.cnx"],
            positions: new Map(),
          },
        ],
      ]),
    });
    expect(outcome.ok).toBe(false);
    expect(outcome.errors.slice(0, 4)).toEqual([
      "1 cell(s) declared `error` are unoccupied:",
      "  error  ADR-051  top-level-function / same-file",
      "",
      "Note: ADR-051 has linked fixtures whose context could not be derived.",
    ]);
  });

  it("lists, without failing, a `warn` position, an occupied `off` rule cell and a code no code table gates", () => {
    // The real tree prints only the last of these, so this is where the
    // other two are run.
    const [first] = MatrixCell.POSITIONS;
    const rule = MatrixRule.id("051", "divide-check");
    const outcome = MatrixCheck.outcome({
      ...clean,
      declarations: new Map([
        [
          rule,
          {
            adr: rule,
            severities: new Map([
              [MatrixCell.key("top-level-function", "same-file"), "off"],
            ]),
            errors: [],
          },
        ],
      ]),
      positionDeclarations: new Map([
        [
          "024 E0869",
          {
            adr: "024 E0869",
            severities: new Map([[first, "warn"]]),
            errors: [],
          },
        ],
      ]),
      occupancy: new Map([
        [rule, occupied(rule)],
        ["045 E0929", occupied("045 E0929")],
      ]),
    });
    expect(outcome.ok).toBe(true);
    expect(outcome.warnings).toEqual([
      "1 position(s) declared `warn` that no fixture reaches:",
      `  ADR-024 E0869  ${first} (warn)`,
      "1 `off` cell(s) of an ADR-wide or rule table occupied by a tagged fixture (#2303):",
      `  ADR-${rule}  top-level-function / same-file`,
      "1 code(s) asserted by tagged fixtures but declared by no ADR's code table (#2301):",
      "  ADR-045 E0929",
    ]);
  });

  it("passes with what it enforced, and lists what it does not fail", () => {
    const key = MatrixCell.key("top-level-function", "same-file");
    expect(
      MatrixCheck.outcome({
        ...clean,
        declarations: new Map([
          [
            "051",
            { adr: "051", severities: new Map([[key, "warn"]]), errors: [] },
          ],
        ]),
      }),
    ).toEqual({
      ok: true,
      errors: [],
      info: [
        "Scope-context matrix is satisfied (1 ADR(s), 1 obligation(s), 0 position obligation(s))",
      ],
      warnings: [
        "1 cell(s) declared `warn` are unoccupied:",
        "  warn  ADR-051  top-level-function / same-file",
      ],
    });
  });
});

describe("MatrixCheck.gaps", () => {
  it("lists every unmet obligation in the check's own sections, then the count of each severity", () => {
    // coverage:matrix's console and gaps modes print these lines.
    const [first, second, third] = MatrixCell.POSITIONS;
    const cell = (context: TMatrixContext, relationship: TMatrixRelationship) =>
      MatrixCell.key(context, relationship);
    expect(
      MatrixCheck.gaps({
        ...clean,
        declarations: new Map([
          [
            "051",
            {
              adr: "051",
              severities: new Map([
                [cell("top-level-function", "same-file"), "error"],
                [cell("scope-method", "same-file"), "warn"],
              ]),
              errors: [],
            },
          ],
        ]),
        positionDeclarations: new Map([
          [
            "024 E0869",
            {
              adr: "024 E0869",
              severities: new Map([
                [first, "error"],
                [second, "warn"],
                [third, "off"],
              ]),
              errors: [],
            },
          ],
        ]),
      }),
    ).toEqual([
      "1 cell(s) declared `error` are unoccupied:",
      "  error  ADR-051  top-level-function / same-file",
      "1 cell(s) declared `warn` are unoccupied:",
      "  warn  ADR-051  scope-method / same-file",
      "1 position(s) no fixture of the code reaches (`error`) or one reaches (`off`):",
      `  ADR-024 E0869  ${first} (error)`,
      "1 position(s) declared `warn` that no fixture reaches:",
      `  ADR-024 E0869  ${second} (warn)`,
      "1 error, 1 warn",
    ]);
  });

  it("counts nothing unmet when nothing is declared", () => {
    expect(MatrixCheck.gaps(clean)).toEqual(["0 error, 0 warn"]);
  });
});

describe("MatrixCheck.read and MatrixCheck.check, on a temporary tree", () => {
  let root: string;
  let decisionsDir: string;
  let paths: IMatrixPaths;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "matrix-check-"));
    decisionsDir = join(root, "decisions");
    mkdirSync(decisionsDir);
    writeFileSync(join(decisionsDir, "adr-029-x.md"), "# ADR-029\n");
    writeFileSync(join(decisionsDir, "adr-071-x.md"), "# ADR-071\n");
    paths = {
      decisionsDir,
      registryPath: join(root, "error-codes.md"),
      testsDir: join(root, "tests"),
      searchPaths: [],
      reportPath: join(root, "scope-context-matrix.md"),
    };
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  /** Write the temporary registry, with E0879's ADR cell `cell` */
  const writeRegistry = (cell: string): void => {
    writeFileSync(
      paths.registryPath,
      [
        "| Code  | Message | Help | ADR | Source |",
        "| ----- | ------- | ---- | --- | ------ |",
        `| E0879 | m | h | ${cell} | \`a.ts\` |`,
        "",
      ].join("\n"),
    );
  };

  /** The gate's failures on the temporary tree, with E0879's ADR cell `cell` */
  const failuresWith = async (cell: string): Promise<string[]> => {
    writeRegistry(cell);
    const gate = await MatrixCheck.read(paths);
    return MatrixCheck.failures({ ...gate, stale: false });
  };

  /**
   * What the CLI prints for `outcome` (CheckOutcome.report, all the CLI does
   * with it), and the code it exits with
   */
  const printedBy = (
    outcome: ICheckOutcome,
  ): { stdout: string; stderr: string; exitCode: typeof process.exitCode } => {
    let stdout = "";
    let stderr = "";
    const before = process.exitCode;
    process.exitCode = 0;
    const log = vi.spyOn(console, "log").mockImplementation((text) => {
      stdout += `${stripVTControlCharacters(String(text))}\n`;
    });
    const error = vi.spyOn(console, "error").mockImplementation((text) => {
      stderr += `${stripVTControlCharacters(String(text))}\n`;
    });
    // console.warn writes to stderr, as console.error does.
    const warn = vi.spyOn(console, "warn").mockImplementation((text) => {
      stderr += `${stripVTControlCharacters(String(text))}\n`;
    });
    try {
      CheckOutcome.report(outcome);
      return { exitCode: process.exitCode, stdout, stderr };
    } finally {
      process.exitCode = before;
      log.mockRestore();
      error.mockRestore();
      warn.mockRestore();
    }
  };

  /**
   * What `coverage:matrix:check` decides, as the CLI runs it,
   * after `coverage:matrix` wrote the document
   */
  const checkWith = async (cell: string): Promise<ICheckOutcome> => {
    writeRegistry(cell);
    writeFileSync(
      paths.reportPath,
      await MatrixCheck.document(
        await MatrixCheck.read(paths),
        paths.reportPath,
      ),
    );
    return MatrixCheck.check(paths);
  };

  it("passes the check on a tree with nothing wrong, saying what it enforced", async () => {
    writeFileSync(
      join(decisionsDir, "adr-029-x.md"),
      [
        "# ADR-029",
        "",
        "<!-- MATRIX-SEVERITY -->",
        "",
        "| Context | Relationship | Severity |",
        "| --- | --- | --- |",
        "| top-level function | same file | warn |",
        "",
      ].join("\n"),
    );
    const outcome = await checkWith("—");
    expect(outcome.ok).toBe(true);
    expect(outcome.errors).toEqual([]);
    expect(outcome.info).toEqual([
      "Scope-context matrix is satisfied (1 ADR(s), 1 obligation(s), 0 position obligation(s))",
    ]);
    const printed = printedBy(outcome);
    expect(printed.exitCode).toBe(0);
    expect(printed.stdout).toBe(`${outcome.info[0]}\n`);
    // What a pass lists without failing goes to stderr, as the CLI writes it.
    expect(printed.stderr).toBe(
      [
        "1 cell(s) declared `warn` are unoccupied:",
        "  warn  ADR-029  top-level-function / same-file",
        "",
      ].join("\n"),
    );
  });

  it("fails the check on a column fault, with the fault as what it prints", async () => {
    const outcome = await checkWith("ADR-071, ADR-029");
    expect(outcome.ok).toBe(false);
    expect(outcome.errors).toEqual([
      "docs/error-codes.md's ADR column (npm run error-codes:check):",
      "  E0879's ADR cell lists ADR-029 after ADR-071 -- list its ADRs in ascending order",
    ]);
    expect(outcome.info).toEqual([]);
    const printed = printedBy(outcome);
    expect(printed.exitCode).toBe(1);
    expect(printed.stderr).toContain(outcome.errors.join("\n"));
    expect(printed.stdout).toBe("");
  });

  it("fails the check when the committed document is not the one rendered", async () => {
    await checkWith("—");
    writeFileSync(paths.reportPath, "edited by hand\n");
    expect((await MatrixCheck.check(paths)).errors).toEqual([
      "docs/scope-context-matrix.md is stale. Run: npm run coverage:matrix",
    ]);
  });

  it("passes a tree with nothing wrong", async () => {
    expect(await failuresWith("—")).toEqual([]);
  });

  it("fails on a fault in the registry's ADR column, read from the file", async () => {
    // Before, the CLI read the column and could drop its faults on the way.
    expect(await failuresWith("ADR-071, ADR-029")).toEqual([
      "docs/error-codes.md's ADR column (npm run error-codes:check):",
      "  E0879's ADR cell lists ADR-029 after ADR-071 -- list its ADRs in ascending order",
    ]);
  });

  it("fails on a fault in an ADR's tables, read from the files", async () => {
    expect(await failuresWith("ADR-029")).toEqual([
      "ADR matrix declarations:",
      "  ADR-029: docs/error-codes.md gives it E0879, but it has no <!-- MATRIX-SEVERITY code: E0879 --> table and no <!-- MATRIX-NONE --> line",
    ]);
  });
});
