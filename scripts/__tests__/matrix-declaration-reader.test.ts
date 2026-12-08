/**
 * Issue #1219: which ADRs take part in the matrix.
 *
 * The dangerous case is the ADR that declares a matrix nobody can read. Dropping
 * it removes every obligation it carried while the gate still reports
 * "satisfied", and the staleness diff cannot catch it either -- the report is
 * rendered from occupancy, so it comes out byte-identical.
 */

import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import ErrorCodeRegistry from "../diagnostics/ErrorCodeRegistry";
import AdrDeclarationReader from "../matrix/AdrDeclarationReader";
import AdrMatrixDeclaration from "../matrix/AdrMatrixDeclaration";
import MatrixCell from "../matrix/MatrixCell";

/** A temporary docs/: `decisions/` and `error-codes.md` side by side */
let root: string;
let dir: string;

const writeAdr = (name: string, body: string): void => {
  writeFileSync(join(dir, name), body, "utf-8");
};

/**
 * #2655: write the temporary registry. Each row is a code and its ADR cell
 * (`ADR-029`, `ADR-029, ADR-071` or `—`); a code in `retired` is marked
 * `_(retired)_`.
 */
const writeRegistry = (
  rows: Record<string, string>,
  retired: readonly string[] = [],
): void => {
  writeFileSync(
    join(root, "error-codes.md"),
    [
      "| Code  | Message | Help | ADR | Source |",
      "| ----- | ------- | ---- | --- | ------ |",
      ...Object.entries(rows).map(
        ([code, adr]) =>
          `| ${code} | ${retired.includes(code) ? "_(retired)_ — was: x" : "m"} | h | ${adr} | \`a.ts\` |`,
      ),
      "",
    ].join("\n"),
    "utf-8",
  );
};

const registry = (): string =>
  readFileSync(join(root, "error-codes.md"), "utf-8");

/**
 * Every ADR number. These tests write only the ADR files they read, so the
 * column counts every number as having a file; that check is
 * error-codes.test.ts's.
 */
const EVERY_ADR = new Set(
  Array.from({ length: 1000 }, (_, n) => String(n).padStart(3, "0")),
);

/** The temporary registry's ADR column, as the CLI reads it */
const column = () => ErrorCodeRegistry.adrColumn(registry(), EVERY_ADR);

/** Read the decisions directory against the temporary registry, as the CLI does */
const readAll = () => AdrDeclarationReader.read(dir, column());

const readPositions = () => AdrDeclarationReader.readPositions(dir, column());

const wellFormed = [
  AdrMatrixDeclaration.SEVERITY_MARKER,
  "",
  "| Context | Relationship | Severity |",
  "| ------- | ------------ | -------- |",
  "| top-level function | same file | error |",
].join("\n");

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "cnx-matrix-reader-"));
  dir = join(root, "decisions");
  mkdirSync(dir);
  writeRegistry({});
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("AdrDeclarationReader.read", () => {
  it("returns an empty map for a directory that does not exist", () => {
    expect(AdrDeclarationReader.read(join(dir, "nope"), column()).size).toBe(0);
  });

  it("omits an ADR with no matrix marker", () => {
    writeAdr("adr-099-something.md", "# ADR-099\n\nNo matrix here.\n");
    expect(readAll().size).toBe(0);
  });

  it("reads a well-formed declaration", () => {
    writeAdr("adr-051-division-by-zero.md", wellFormed);
    const declarations = readAll();
    expect(declarations.get("051")!.severities.size).toBe(1);
    expect(declarations.get("051")!.errors).toEqual([]);
  });

  it("keeps an ADR whose marker is present but whose table is unreadable", () => {
    // Marker present is the statement of intent. Dropping this ADR would take
    // every obligation with it and leave the gate green.
    writeAdr(
      "adr-051-division-by-zero.md",
      [AdrMatrixDeclaration.SEVERITY_MARKER, "", "No table at all.", ""].join(
        "\n",
      ),
    );
    const declarations = readAll();
    expect(declarations.has("051")).toBe(true);
    expect(declarations.get("051")!.errors.join("\n")).toContain(
      "marker present but no cell could be read",
    );
  });

  it("keeps an ADR whose every row is malformed", () => {
    writeAdr(
      "adr-051-division-by-zero.md",
      [
        AdrMatrixDeclaration.SEVERITY_MARKER,
        "",
        "| Context | Severity |",
        "| ------- | -------- |",
        "| top-level function | error |",
      ].join("\n"),
    );
    const declarations = readAll();
    expect(declarations.has("051")).toBe(true);
    expect(declarations.get("051")!.errors.length).toBeGreaterThan(0);
  });

  it("ignores files that are not adr-NNN-*.md", () => {
    writeAdr("README.md", wellFormed);
    writeAdr("adr-template.md", wellFormed);
    expect(readAll().size).toBe(0);
  });

  it("keys a rule's table by ADR and rule (#1731 review)", () => {
    writeAdr(
      "adr-045-string-type.md",
      [
        wellFormed,
        "",
        "<!-- MATRIX-SEVERITY rule: string-copy -->",
        "",
        "| Context | Relationship | Severity |",
        "| ------- | ------------ | -------- |",
        "| scope method | imported direct | error |",
      ].join("\n"),
    );
    const declarations = readAll();
    expect([...declarations.keys()].sort()).toEqual(["045", "045 string-copy"]);
    expect(declarations.get("045 string-copy")!.severities.size).toBe(1);
    expect(declarations.get("045")!.severities.size).toBe(1);
  });

  it("keeps a rule whose marker is present but whose table is unreadable", () => {
    writeAdr(
      "adr-045-string-type.md",
      [wellFormed, "", "<!-- MATRIX-SEVERITY rule: string-copy -->", ""].join(
        "\n",
      ),
    );
    const declarations = readAll();
    expect(declarations.get("045 string-copy")!.errors.join("\n")).toContain(
      "marker present but no cell could be read",
    );
  });
});

describe("AdrDeclarationReader.read code tables (#1620, #2655)", () => {
  const codeMatrix = (code: string, omit: string[] = []): string =>
    [
      `<!-- MATRIX-SEVERITY code: ${code} -->`,
      "",
      "| Context | Relationship | Severity |",
      "| ------- | ------------ | -------- |",
      ...MatrixCell.CONTEXTS.flatMap((context) =>
        MatrixCell.RELATIONSHIPS.map(
          (relationship) => `${context} / ${relationship}`,
        )
          .filter((cell) => !omit.includes(cell))
          .map((cell) => `| ${cell.replace(" / ", " | ")} | off |`),
      ),
      "",
    ].join("\n");

  it("fails a code table that leaves a derivable cell undeclared", () => {
    writeRegistry({ E0879: "ADR-029" });
    writeAdr("adr-029-x.md", codeMatrix("E0879", ["for-header / same-file"]));
    expect(readAll().get("029 E0879")?.errors).toEqual([
      'ADR-029 E0879: leaves "for-header / same-file" undeclared',
    ]);
  });

  it("accepts a table for every code the registry gives the ADR", () => {
    // The control for the two below: the same ADR, nothing missing or extra.
    writeRegistry({ E0879: "ADR-029", E0880: "ADR-029" });
    writeAdr("adr-029-x.md", codeMatrix("E0879") + codeMatrix("E0880"));
    const declarations = readAll();
    expect(declarations.get("029 E0879")?.errors).toEqual([]);
    expect(declarations.get("029 E0880")?.errors).toEqual([]);
  });

  it("fails a code the registry gives the ADR once its table is deleted", () => {
    // #2655: the gate read the ADR's own `| Code |` table, so a code it did
    // not list there lost its matrix without a word.
    writeRegistry({ E0879: "ADR-029", E0880: "ADR-029" });
    writeAdr("adr-029-x.md", codeMatrix("E0880"));
    expect(readAll().get("029 E0879")?.errors).toEqual([
      "ADR-029: docs/error-codes.md gives it E0879, but it has no <!-- MATRIX-SEVERITY code: E0879 --> table",
    ]);
  });

  it("fails a table for a code the registry gives another ADR", () => {
    // A fixture fills only the tables of the ADRs its tag names, so a table
    // in an ADR the cell does not list holds that ADR's fixtures to a rule
    // its text does not state.
    writeRegistry({ E0879: "ADR-029", E0880: "ADR-071" });
    writeAdr("adr-029-x.md", codeMatrix("E0879") + codeMatrix("E0880"));
    writeAdr("adr-071-x.md", codeMatrix("E0880"));
    const declarations = readAll();
    expect(declarations.get("029 E0880")?.errors).toEqual([
      "ADR-029: has a table for E0880, which docs/error-codes.md gives to ADR-071",
    ]);
    expect(declarations.get("071 E0880")?.errors).toEqual([]);
  });

  it("asks a table of each ADR the registry gives a code", () => {
    // A code stated in several ADRs keeps a table in each, filled by the
    // fixtures tagged for that ADR; deleting one table fails that ADR alone.
    writeRegistry({ E0909: "ADR-017, ADR-036, ADR-044" });
    const withTable = ["017", "036", "044"];
    for (const adr of withTable) {
      writeAdr(`adr-${adr}-x.md`, codeMatrix("E0909"));
    }
    const declarations = readAll();
    for (const adr of withTable) {
      expect(declarations.get(`${adr} E0909`)?.errors).toEqual([]);
    }
    writeAdr("adr-036-x.md", wellFormed);
    const withoutOne = readAll();
    expect(withoutOne.get("036 E0909")?.errors).toEqual([
      "ADR-036: docs/error-codes.md gives it E0909, but it has no <!-- MATRIX-SEVERITY code: E0909 --> table",
    ]);
    expect(withoutOne.get("017 E0909")?.errors).toEqual([]);
    expect(withoutOne.get("044 E0909")?.errors).toEqual([]);
  });

  it("names every ADR the registry gives a code when a third holds a table", () => {
    writeRegistry({ E0879: "ADR-029, ADR-071" });
    writeAdr("adr-029-x.md", codeMatrix("E0879"));
    writeAdr("adr-071-x.md", codeMatrix("E0879"));
    writeAdr("adr-024-x.md", codeMatrix("E0879"));
    expect(readAll().get("024 E0879")?.errors).toEqual([
      "ADR-024: has a table for E0879, which docs/error-codes.md gives to ADR-029, ADR-071",
    ]);
  });

  it("fails a table for a code the registry gives no ADR", () => {
    writeRegistry({ E0879: "ADR-029", E0807: "—" });
    writeAdr("adr-029-x.md", codeMatrix("E0879") + codeMatrix("E0807"));
    expect(readAll().get("029 E0807")?.errors).toEqual([
      "ADR-029: has a table for E0807, which docs/error-codes.md gives to no ADR",
    ]);
  });

  it("fails a table for a code the registry does not list", () => {
    writeRegistry({ E0879: "ADR-029" });
    writeAdr("adr-029-x.md", codeMatrix("E0879") + codeMatrix("E0880"));
    expect(readAll().get("029 E0880")?.errors).toEqual([
      "ADR-029: has a table for E0880, which docs/error-codes.md does not list",
    ]);
  });

  it("leaves a code whose ADR cell has a fault to that fault", () => {
    // The cell lists its ADRs out of order, so the column gives E0879 to no
    // ADR: the gate reports the cell, and asks no table of either ADR.
    writeRegistry({ E0879: "ADR-071, ADR-029", E0880: "ADR-029" });
    writeAdr("adr-029-x.md", codeMatrix("E0879") + codeMatrix("E0880"));
    writeAdr("adr-071-x.md", wellFormed);
    const declarations = readAll();
    expect(declarations.get("029 E0879")?.errors).toEqual([]);
    expect(declarations.has("071 E0879")).toBe(false);
    expect(column().faults).toEqual([
      "E0879's ADR cell lists ADR-029 after ADR-071 -- list its ADRs in ascending order",
    ]);
  });

  it("reports a retired code whose cell names an ADR once, as the cell's fault", () => {
    // Without a table the reader would add "has no table"; with one, "which
    // docs/error-codes.md retires". The cell is the fault, so neither is said.
    writeRegistry({ E0877: "ADR-013", E0900: "ADR-013" }, ["E0877"]);
    writeAdr("adr-013-x.md", codeMatrix("E0900"));
    expect(readAll().has("013 E0877")).toBe(false);
    writeAdr("adr-013-x.md", codeMatrix("E0900") + codeMatrix("E0877"));
    expect(readAll().get("013 E0877")?.errors).toEqual([]);
    expect(column().faults).toEqual([
      "E0877 is retired but names ADR-013 -- no rule raises a retired code, so its ADR cell is —",
    ]);
  });

  it("fails a second table for the same code or rule in one ADR", () => {
    // The parser reads the first marker, so a second table, whatever its
    // cells, would never be read.
    writeRegistry({ E0879: "ADR-029" });
    writeAdr(
      "adr-029-x.md",
      [
        codeMatrix("E0879"),
        codeMatrix("E0879"),
        "<!-- MATRIX-SEVERITY rule: callback-match -->",
        "",
        "| Context | Relationship | Severity |",
        "| --- | --- | --- |",
        "| top-level function | same file | error |",
        "",
        "<!-- MATRIX-SEVERITY rule: callback-match -->",
        "",
        "| Context | Relationship | Severity |",
        "| --- | --- | --- |",
        "| top-level function | same file | off |",
        "",
      ].join("\n"),
    );
    const declarations = readAll();
    expect(declarations.get("029 E0879")?.errors).toEqual([
      "ADR-029: declares more than one code table for E0879",
    ]);
    expect(declarations.get("029 callback-match")?.errors).toEqual([
      "ADR-029: declares more than one rule table for callback-match",
    ]);
  });

  it("fails a table for a code the registry retires", () => {
    writeRegistry({ E0877: "—", E0900: "ADR-013" }, ["E0877"]);
    writeAdr("adr-013-x.md", codeMatrix("E0900") + codeMatrix("E0877"));
    expect(readAll().get("013 E0877")?.errors).toEqual([
      "ADR-013: has a table for E0877, which docs/error-codes.md retires",
    ]);
  });

  it("asks nothing of an ADR with no marker, whatever the registry gives it", () => {
    // An ADR without a matrix takes no part: ADR-063 states E0201 in prose.
    writeRegistry({ E0201: "ADR-063" });
    writeAdr("adr-063-x.md", "# ADR-063\n\nE0201 is stated here.\n");
    expect(readAll().size).toBe(0);
  });

  it("names a `code:` marker whose name is not a diagnostic code", () => {
    writeRegistry({ E0879: "ADR-029" });
    writeAdr("adr-029-x.md", codeMatrix("E879"));
    const declarations = readAll();
    expect(declarations.get("029 E879")?.errors).toEqual([
      "ADR-029: `code: E879` is not a diagnostic code",
    ]);
    expect(declarations.get("029 E0879")?.errors).toEqual([
      expect.stringContaining("gives it E0879, but it has no"),
    ]);
  });
});

describe("AdrDeclarationReader.readPositions (#1618, #2655)", () => {
  const positionTable = (code: string): string =>
    [
      `<!-- MATRIX-POSITION code: ${code} -->`,
      "",
      "| Position | Severity |",
      "| --- | --- |",
      ...MatrixCell.POSITIONS.map(
        (position) => `| ${position.replaceAll("-", " ")} | error |`,
      ),
      "",
    ].join("\n");

  it("reads a position table for a code the registry gives its ADR", () => {
    // ADR-024 holds the corpus's position tables, for E0868 and E0869.
    writeRegistry({ E0868: "ADR-024", E0869: "ADR-024" });
    writeAdr(
      "adr-024-x.md",
      positionTable("E0868") + "\n" + positionTable("E0869"),
    );
    const positions = readPositions();
    expect(positions.get("024 E0868")?.errors).toEqual([]);
    expect(positions.get("024 E0869")?.errors).toEqual([]);
  });

  it("fails a position table for a code the registry does not list or retires", () => {
    writeRegistry({ E0868: "ADR-024", E0869: "—" }, ["E0869"]);
    writeAdr(
      "adr-024-x.md",
      positionTable("E0868") + "\n" + positionTable("E0870"),
    );
    expect(readPositions().get("024 E0870")?.errors).toEqual([
      "ADR-024: has a position table for E0870, which docs/error-codes.md does not list",
    ]);
    writeAdr(
      "adr-024-x.md",
      positionTable("E0868") + "\n" + positionTable("E0869"),
    );
    expect(readPositions().get("024 E0869")?.errors).toEqual([
      "ADR-024: has a position table for E0869, which docs/error-codes.md retires",
    ]);
  });

  it("fails a position table for a code the registry gives another ADR", () => {
    writeRegistry({ E0868: "ADR-024", E0869: "ADR-007" });
    writeAdr(
      "adr-024-x.md",
      positionTable("E0868") + "\n" + positionTable("E0869"),
    );
    expect(readPositions().get("024 E0869")?.errors).toEqual([
      "ADR-024: has a position table for E0869, which docs/error-codes.md gives to ADR-007",
    ]);
  });
});
