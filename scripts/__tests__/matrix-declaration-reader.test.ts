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

  it("fails a second ADR-wide table, which would never be read", () => {
    const table = (severity: string): string =>
      [
        AdrMatrixDeclaration.SEVERITY_MARKER,
        "",
        "| Context | Relationship | Severity |",
        "| --- | --- | --- |",
        `| top-level function | same file | ${severity} |`,
        "",
      ].join("\n");
    writeAdr("adr-051-x.md", `${table("error")}\n${table("off")}`);
    expect(readAll().get("051")?.errors).toEqual([
      "ADR-051: declares more than one ADR-wide table",
    ]);
    writeAdr("adr-051-x.md", table("error"));
    expect(readAll().get("051")?.errors).toEqual([]);
    // A fenced example of the marker is not a second table.
    writeAdr(
      "adr-051-x.md",
      `\`\`\`markdown\n${AdrMatrixDeclaration.SEVERITY_MARKER}\n\`\`\`\n${table("error")}`,
    );
    expect(readAll().get("051")?.errors).toEqual([]);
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

  it("reads none of the markers prose names, so they adopt no table and fault nothing (#2655)", () => {
    // A marker named in backticks took the next table's rows: 25 obligations
    // became 50, with no fault. Naming a code's or a position's marker in
    // prose failed an ADR with nothing wrong.
    writeRegistry({ E0800: "ADR-051" });
    for (const prose of [
      "An ADR-wide table starts at `<!-- MATRIX-SEVERITY -->`.",
      "A code table starts at `<!-- MATRIX-SEVERITY code: E0nnn -->`.",
      "Its table starts at `<!-- MATRIX-SEVERITY code: E0800 -->`.",
      "A position table starts at `<!-- MATRIX-POSITION code: E0800 -->`.",
    ]) {
      writeAdr(
        "adr-051-x.md",
        `# ADR-051\n\n${prose}\n\n${codeMatrix("E0800")}`,
      );
      expect([...readAll().keys()]).toEqual(["051 E0800"]);
      expect(readAll().get("051 E0800")?.errors).toEqual([]);
      expect(readPositions().size).toBe(0);
    }
  });

  it("fails a marker whose table was deleted, which takes no other table's rows (#2655)", () => {
    writeRegistry({ E0800: "ADR-051" });
    writeAdr(
      "adr-051-x.md",
      `# ADR-051\n\n${AdrMatrixDeclaration.SEVERITY_MARKER}\n\nThe table is to come.\n\n${codeMatrix("E0800")}`,
    );
    const declarations = readAll();
    expect(declarations.get("051")).toEqual({
      adr: "051",
      severities: new Map(),
      errors: [
        "ADR-051: MATRIX-SEVERITY marker present but no cell could be read -- its table must follow it, before the next heading or marker",
      ],
    });
    expect(declarations.get("051 E0800")?.severities.size).toBe(
      MatrixCell.all().length,
    );
  });

  it("fails an ADR-wide table whose marker was deleted or misspelled, which no other rule reports (#2655)", () => {
    writeRegistry({ E0800: "—" });
    const table = codeMatrix("E0800").replace(
      "<!-- MATRIX-SEVERITY code: E0800 -->",
      "<!-- matrix severity -->",
    );
    writeAdr("adr-051-x.md", `# ADR-051\n\n${table}`);
    expect([...readAll()]).toEqual([
      [
        "051",
        {
          adr: "051",
          severities: new Map(),
          errors: [
            "ADR-051: the matrix table at line 5 has no marker, so it is not read -- its marker stands alone on a line before it, spelled exactly, with no heading or other marker between them",
          ],
        },
      ],
    ]);
  });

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

describe("AdrDeclarationReader.read MATRIX-NONE (#2655)", () => {
  const codeMatrix = (code: string): string =>
    [
      `<!-- MATRIX-SEVERITY code: ${code} -->`,
      "",
      "| Context | Relationship | Severity |",
      "| ------- | ------------ | -------- |",
      ...MatrixCell.all().map(
        ({ context, relationship }) => `| ${context} | ${relationship} | off |`,
      ),
      "",
    ].join("\n");
  const prose = (adr: string): string =>
    `# ADR-${adr}\n\nE0201 is stated here.\n`;
  const noMatrix = (adr: string): string =>
    `${prose(adr)}\n${AdrMatrixDeclaration.NONE_MARKER}\n`;
  const missing = (adr: string, code: string): string =>
    `ADR-${adr}: docs/error-codes.md gives it ${code}, but it has no <!-- MATRIX-SEVERITY code: ${code} --> table and no <!-- MATRIX-NONE --> line`;
  const fenced = `\`\`\`markdown\n${AdrMatrixDeclaration.NONE_MARKER}\n\`\`\`\n`;
  const stale = (adr: string): string =>
    `ADR-${adr}: has a <!-- MATRIX-NONE --> line, but docs/error-codes.md gives it no code -- remove the line`;

  it("accepts an ADR with no matrix whose MATRIX-NONE line stands for its codes", () => {
    // The control for the faults below: given two codes, no table, the line.
    writeRegistry({ E0201: "ADR-063", E0202: "ADR-063" });
    writeAdr("adr-063-x.md", noMatrix("063"));
    expect(readAll().size).toBe(0);
  });

  it("fails each code given to an ADR with neither a table nor the line", () => {
    writeRegistry({ E0201: "ADR-063", E0202: "ADR-063" });
    writeAdr("adr-063-x.md", prose("063"));
    const declarations = readAll();
    expect(declarations.get("063 E0201")?.errors).toEqual([
      missing("063", "E0201"),
    ]);
    expect(declarations.get("063 E0202")?.errors).toEqual([
      missing("063", "E0202"),
    ]);
  });

  it("fails an ADR whose only table is deleted", () => {
    // ADR-023 held one table, E0603's. Deleting it left an ADR with no
    // marker, which took no part, so the gate stayed green.
    writeRegistry({ E0603: "ADR-023" });
    writeAdr("adr-023-x.md", prose("023") + codeMatrix("E0603"));
    expect(readAll().get("023 E0603")?.errors).toEqual([]);
    writeAdr("adr-023-x.md", prose("023"));
    expect(readAll().get("023 E0603")?.errors).toEqual([
      missing("023", "E0603"),
    ]);
  });

  it("fails an ADR with the line and a MATRIX-SEVERITY table, and still reads the table", () => {
    writeRegistry({ E0890: "ADR-051" });
    writeAdr(
      "adr-051-x.md",
      `${wellFormed}\n\n${codeMatrix("E0890")}\n${AdrMatrixDeclaration.NONE_MARKER}\n`,
    );
    const declarations = readAll();
    expect(declarations.get("051")?.severities.size).toBe(1);
    expect(declarations.get("051")?.errors).toEqual([
      "ADR-051: has a <!-- MATRIX-NONE --> line and a MATRIX-SEVERITY or MATRIX-POSITION table -- the line says it has no table for the codes docs/error-codes.md gives it, so keep one of them",
    ]);
    expect(declarations.get("051 E0890")?.errors).toEqual([]);
  });

  it("asks a table of an ADR with the line and a matrix for each code it is given", () => {
    // The line excuses only an ADR with no matrix.
    writeRegistry({ E0879: "ADR-029", E0880: "ADR-029" });
    writeAdr(
      "adr-029-x.md",
      `${codeMatrix("E0879")}\n${AdrMatrixDeclaration.NONE_MARKER}\n`,
    );
    expect(readAll().get("029 E0880")?.errors).toEqual([
      "ADR-029: docs/error-codes.md gives it E0880, but it has no <!-- MATRIX-SEVERITY code: E0880 --> table",
    ]);
  });

  it("fails a stale line, once the registry gives the ADR's last code elsewhere", () => {
    writeRegistry({ E0909: "ADR-036, ADR-064" });
    writeAdr("adr-036-x.md", codeMatrix("E0909"));
    writeAdr("adr-064-x.md", noMatrix("064"));
    expect(readAll().has("064")).toBe(false);
    writeRegistry({ E0909: "ADR-036" });
    expect(readAll().get("064")?.errors).toEqual([stale("064")]);
  });

  it("fails the line in an ADR the registry gives no code", () => {
    writeRegistry({ E0877: "—", E0201: "ADR-063" }, ["E0877"]);
    writeAdr("adr-099-x.md", noMatrix("099"));
    expect(readAll().get("099")?.errors).toEqual([stale("099")]);
  });

  it("leaves the line to a fault in the registry's ADR column", () => {
    // The cell lists its ADRs out of order, so which ADRs it names is not
    // known until it is fixed; the fault is the one report.
    writeRegistry({ E0909: "ADR-064, ADR-036" });
    writeAdr("adr-064-x.md", noMatrix("064"));
    expect(readAll().has("064")).toBe(false);
    expect(column().faults).toHaveLength(1);
  });

  it("fails an ADR with the line and a MATRIX-POSITION table", () => {
    // A position table is a matrix too.
    writeRegistry({ E0869: "ADR-024" });
    writeAdr(
      "adr-024-x.md",
      [
        "<!-- MATRIX-POSITION code: E0869 -->",
        "",
        "| Position | Severity |",
        "| --- | --- |",
        "| assignment | error |",
        "",
        AdrMatrixDeclaration.NONE_MARKER,
        "",
      ].join("\n"),
    );
    expect(readAll().get("024")?.errors).toEqual([
      "ADR-024: has a <!-- MATRIX-NONE --> line and a MATRIX-SEVERITY or MATRIX-POSITION table -- the line says it has no table for the codes docs/error-codes.md gives it, so keep one of them",
    ]);
  });

  it("reads no line inside a fenced code block: it excuses nothing", () => {
    // ADR-023's only table deleted, and an example of the line added.
    writeRegistry({ E0603: "ADR-023" });
    writeAdr("adr-023-x.md", `${prose("023")}\n${fenced}`);
    expect(readAll().get("023 E0603")?.errors).toEqual([
      missing("023", "E0603"),
    ]);
  });

  it("reads no line inside a fenced code block: it is not stale", () => {
    writeRegistry({ E0201: "ADR-063" });
    writeAdr("adr-099-x.md", `${prose("099")}\n${fenced}`);
    expect(readAll().size).toBe(0);
  });

  it("reads no table marker inside a fenced code block", () => {
    // An example of a code table's marker is not a table for the code, and
    // not a matrix the line cannot stand beside.
    writeRegistry({ E0201: "ADR-063" });
    const example = "```markdown\n<!-- MATRIX-SEVERITY code: E0201 -->\n```\n";
    writeAdr("adr-063-x.md", `${prose("063")}\n${example}`);
    expect(readAll().get("063 E0201")?.errors).toEqual([
      missing("063", "E0201"),
    ]);
    writeAdr("adr-063-x.md", `${noMatrix("063")}\n${example}`);
    expect(readAll().size).toBe(0);
  });

  it("lets the line stand for no code a cell gives several ADRs", () => {
    // docs/error-codes.md: a cell names several ADRs only where each holds a
    // table for the code. ADR-064 back in E0909's cell with the line broke
    // that and the gate passed.
    writeRegistry({ E0201: "ADR-017, ADR-064" });
    writeAdr("adr-017-x.md", codeMatrix("E0201"));
    writeAdr("adr-064-x.md", noMatrix("064"));
    expect(readAll().get("064 E0201")?.errors).toEqual([
      "ADR-064: docs/error-codes.md gives it E0201, but it has no <!-- MATRIX-SEVERITY code: E0201 --> table -- its cell names several ADRs, each of which holds a table for it, so a <!-- MATRIX-NONE --> line does not stand for one",
    ]);
    // The control: the same ADR and line, for a code its cell gives it alone.
    writeRegistry({ E0201: "ADR-017", E0202: "ADR-064" });
    expect(readAll().has("064 E0202")).toBe(false);
  });

  it("fails an unclosed fence, which hides every marker after it", () => {
    // A stray fence before ADR-001's table took it out of the gate.
    writeAdr(
      "adr-051-x.md",
      `# ADR-051\n\n\`\`\`cnx\nu8 x <- 1;\n\n${wellFormed}\n`,
    );
    expect(readAll().get("051")?.errors).toEqual([
      "ADR-051: the fenced block opened at line 3 never closes, so nothing after it is read",
    ]);
    writeAdr(
      "adr-051-x.md",
      `# ADR-051\n\n\`\`\`cnx\nu8 x <- 1;\n\`\`\`\n\n${wellFormed}\n`,
    );
    expect(readAll().get("051")?.errors).toEqual([]);
  });

  it("reads the line only on a line of its own", () => {
    // Prose that names the marker, as the decisions README does, carries none.
    writeRegistry({ E0201: "ADR-063" });
    writeAdr(
      "adr-063-x.md",
      `${prose("063")}\nAn ADR with no matrix carries \`${AdrMatrixDeclaration.NONE_MARKER}\`.\n`,
    );
    expect(readAll().get("063 E0201")?.errors).toEqual([
      missing("063", "E0201"),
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

  it("fails a second position table for the same code", () => {
    writeRegistry({ E0869: "ADR-024" });
    writeAdr("adr-024-x.md", positionTable("E0869"));
    expect(readPositions().get("024 E0869")?.errors).toEqual([]);
    writeAdr(
      "adr-024-x.md",
      positionTable("E0869") + "\n" + positionTable("E0869"),
    );
    expect(readPositions().get("024 E0869")?.errors).toEqual([
      "ADR-024: declares more than one position table for E0869",
    ]);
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
