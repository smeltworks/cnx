import { describe, expect, it } from "vitest";

import ErrorCodeRegistry from "../diagnostics/ErrorCodeRegistry";

/**
 * #1322. `docs/error-codes.md` says of itself that it "is hand-maintained and
 * has no gate, while `npm run diagnostics:manifest:check` only sees codes that
 * already have a fixture" -- so a code reserved in one place and recorded
 * nowhere gets assigned twice, silently.
 *
 * This card allocates roughly 45-60 new codes across eight ranges, into a file
 * that currently holds 55. Every invariant below is TRUE on `main` today, which
 * is the point: the gate is added while it is green, before the allocation that
 * would otherwise break it unnoticed.
 */
const doc = (...lines: string[]): string =>
  ["| Range | Category |", "| --- | --- |", ...lines].join("\n");

/** A code table's header, as the registry writes it (#2655) */
const HEADER = [
  "| Code | Message | Help | ADR | Source |",
  "| --- | --- | --- | --- | --- |",
];

/** The ADRs whose `docs/decisions/adr-NNN-*.md` exists, for these tests */
const ADRS = new Set(["013", "024", "063", "071"]);

const check = (markdown: string, emitted: ReadonlySet<string>): string[] =>
  ErrorCodeRegistry.check(markdown, emitted, ADRS);

/** The ADR column of `markdown`, as the matrix gate reads it */
const column = (markdown: string) =>
  ErrorCodeRegistry.adrColumn(markdown, ADRS);

describe("ErrorCodeRegistry.check", () => {
  const good = doc(
    "| E04xx | Symbol Resolution |",
    "| E0424 | Unqualified enum member | Qualify it | — | `output/codegen/CodeGenerator.ts` |",
    "| E0429 | Register in a type position | Name the type | — | `output/codegen/TypeValidator.ts` |",
  );

  it("passes when every emitted code has a row and every row is emitted", () => {
    expect(check(good, new Set(["E0424", "E0429"]))).toEqual([]);
  });

  it("fails a code emitted in src/ with no row -- the silent double-assignment", () => {
    const errors = check(good, new Set(["E0424", "E0429", "E0431"]));
    expect(errors.join("\n")).toContain("E0431");
    expect(errors.join("\n")).toContain("not registered");
  });

  it("fails a row whose code nothing emits", () => {
    // A row for a code no source raises is either a removal nobody finished or
    // a typo, and both make "next available" wrong for the next author.
    const errors = check(good, new Set(["E0424"]));
    expect(errors.join("\n")).toContain("E0429");
    expect(errors.join("\n")).toContain("no source emits");
  });

  it("accepts a row marked _(reserved)_ that no source emits", () => {
    const reserved = doc(
      "| E04xx | Symbol Resolution |",
      "| E0424 | Unqualified enum member | Qualify it | — | `output/codegen/CodeGenerator.ts` |",
      "| E0428 | _(reserved)_ — cannot assign integer to enum | Not yet | — | `output/codegen/X.ts` |",
    );
    expect(check(reserved, new Set(["E0424"]))).toEqual([]);
  });

  it("accepts a row whose source cell says Planned and which no source emits", () => {
    const planned = doc(
      "| E08xx | Arithmetic |",
      "| E0854 | Constant index out of bounds | Fix the index | — | Planned |",
    );
    expect(check(planned, new Set())).toEqual([]);
  });

  it("fails a code that has two rows", () => {
    const twice = doc(
      "| E04xx | Symbol Resolution |",
      "| E0424 | One meaning | fix | — | `output/codegen/A.ts` |",
      "| E0424 | Another meaning | fix | — | `output/codegen/B.ts` |",
    );
    expect(check(twice, new Set(["E0424"])).join("\n")).toContain(
      "listed twice",
    );
  });

  it("fails rows that are out of ascending order", () => {
    // "Next available is read from this table", so an unsorted table is one a
    // contributor appends to instead of reading -- the exact way `.cspell.json`
    // grew a second sorted island (#1309).
    const unsorted = doc(
      "| E04xx | Symbol Resolution |",
      "| E0429 | Register in a type position | Name it | — | `output/codegen/TypeValidator.ts` |",
      "| E0424 | Unqualified enum member | Qualify it | — | `output/codegen/CodeGenerator.ts` |",
    );
    expect(check(unsorted, new Set(["E0424", "E0429"])).join("\n")).toContain(
      "out of order",
    );
  });

  it("fails a range row that counts its codes, right or wrong (#2521)", () => {
    // A count is rewritten by every pull request that registers a code in the
    // range, so any two of them conflict on it. A correct count is refused
    // too: the next registration is what makes it a conflict.
    const counted = (count: number): string =>
      [
        "| Range | Category | Count |",
        "| --- | --- | --- |",
        `| E04xx | Symbol Resolution | ${count} |`,
        "| E0424 | Unqualified enum member | Qualify it | — | `a.ts` |",
      ].join("\n");
    for (const count of [1, 5]) {
      const errors = check(counted(count), new Set(["E0424"]));
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain(`counts E04xx's rows (${count})`);
    }
  });

  it("fails a **Total** row, right or wrong (#2521)", () => {
    // Every registration rewrites a total, whatever its range. And two that
    // write the same number merge without a conflict to a total that counts
    // one of them: in the issue's reproduction it read 174 above 175 rows.
    const totalled = (total: string): string =>
      doc(
        "| E04xx | Symbol Resolution |",
        `| **Total** | ${total} |`,
        "| E0424 | Unqualified enum member | Qualify it | — | `a.ts` |",
        "| E0429 | Register in a type position | Name the type | — | `b.ts` |",
      );
    for (const total of ["**2**", "**7**", "2"]) {
      const errors = check(totalled(total), new Set(["E0424", "E0429"]));
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain("counts the code rows");
    }
  });

  it("reads the source cell of a row whose text contains its own pipes", () => {
    // E0807's description contains `|` characters, so it splits into six cells
    // rather than four. Keying on the FIRST and LAST cell is what stops a row
    // like that from being skipped -- and a row this gate silently skips is a
    // row it does not defend.
    const piped = doc(
      "| E08xx | Arithmetic |",
      "| E0807 | bitwise `a | b` on a bool | Use `||` | — | `logic/analysis/BooleanOperandAnalyzer.ts` |",
    );
    expect(check(piped, new Set(["E0807"]))).toEqual([]);
  });
});

describe("ErrorCodeRegistry.summary (#2521)", () => {
  it("counts the rows of each range and all of them, in range order", () => {
    // The numbers the range table held, printed by the check instead: read
    // off the rows each time, so no pull request edits them.
    const markdown = doc(
      "| E04xx | Symbol Resolution |",
      "| E08xx | Arithmetic |",
      "| E0424 | Unqualified enum member | Qualify it | — | `a.ts` |",
      "| E0429 | Register in a type position | Name the type | — | `b.ts` |",
      "| E0854 | Constant index out of bounds | Fix the index | — | Planned |",
    );
    expect(ErrorCodeRegistry.summary(markdown)).toBe(
      "3 row(s): E04xx 2, E08xx 1",
    );
  });

  it("says so of a registry with no rows", () => {
    expect(
      ErrorCodeRegistry.summary(doc("| E04xx | Symbol Resolution |")),
    ).toBe("0 row(s)");
  });
});

describe("ErrorCodeRegistry.retired (#1620 review)", () => {
  it("lists the codes whose row is marked retired", () => {
    const markdown = doc(
      "| E0877 | _(retired)_ — was: assignment to a const binding | Folded into E0900 | — | `a.ts` |",
      "| E0900 | Write to a binding not declared mut | Declare it mut | — | `b.ts` |",
    );
    expect([...ErrorCodeRegistry.retired(markdown)]).toEqual(["E0877"]);
  });
});

describe("ErrorCodeRegistry's ADR column (#2655)", () => {
  const table = (...rows: string[]): string => [...HEADER, ...rows].join("\n");

  it("accepts an ADR cell that names an ADR, and one that is —", () => {
    const markdown = table(
      "| E0201 | Identifier ends with an underscore | Rename it | ADR-063 | `a.ts` |",
      "| E0807 | Operator on a `bool` | Compare it | — | `b.ts` |",
    );
    expect(check(markdown, new Set(["E0201", "E0807"]))).toEqual([]);
  });

  it("gives each ADR the codes whose cell names it, and — to none", () => {
    const markdown = table(
      "| E0201 | a | h | ADR-063 | `a.ts` |",
      "| E0202 | b | h | ADR-063 | `a.ts` |",
      "| E0807 | c | h | — | `b.ts` |",
      "| E0945 | d | h | ADR-024 | `c.ts` |",
    );
    const adrColumn = column(markdown);
    expect(adrColumn.codesGivenTo("063")).toEqual(["E0201", "E0202"]);
    expect(adrColumn.codesGivenTo("024")).toEqual(["E0945"]);
    expect(adrColumn.adrsOf("E0807")).toEqual([]);
    expect(adrColumn.lists("E0807")).toBe(true);
    expect(adrColumn.lists("E0999")).toBe(false);
    expect(adrColumn.faults).toEqual([]);
  });

  it("reads the ADR cell of a row whose text contains its own pipes", () => {
    // The ADR cell is second to last, as Source is last: a description that
    // splits on its own `|` moves every other cell.
    const markdown = table(
      "| E0807 | bitwise `a | b` on a bool | Use `||` | ADR-024 | `b.ts` |",
    );
    expect(column(markdown).codesGivenTo("024")).toEqual(["E0807"]);
    expect(check(markdown, new Set(["E0807"]))).toEqual([]);
  });

  it("accepts a cell that lists several ADRs, and gives the code to each", () => {
    // A fixture fills only the matrices of the ADRs its tag names, so a code
    // stated in several ADRs keeps a table in each, and the cell lists them.
    const markdown = table(
      "| E0201 | a | h | ADR-024 | `a.ts` |",
      "| E0909 | b | h | ADR-013, ADR-024, ADR-071 | `b.ts` |",
    );
    expect(check(markdown, new Set(["E0201", "E0909"]))).toEqual([]);
    const adrColumn = column(markdown);
    expect(adrColumn.adrsOf("E0909")).toEqual(["013", "024", "071"]);
    expect(adrColumn.codesGivenTo("024")).toEqual(["E0201", "E0909"]);
    expect(adrColumn.codesGivenTo("013")).toEqual(["E0909"]);
    expect(adrColumn.codesGivenTo("071")).toEqual(["E0909"]);
  });

  it("fails an ADR cell that is not ADR-NNN entries separated by a comma and a space, nor —", () => {
    for (const cell of [
      "ADR-63",
      "063",
      "",
      "-",
      "ADR-013,ADR-024",
      "ADR-013 , ADR-024",
      "ADR-013, ADR-024,",
      "ADR-013, —",
    ]) {
      const markdown = table(`| E0201 | a | h | ${cell} | \`a.ts\` |`);
      expect(check(markdown, new Set(["E0201"]))).toEqual([
        `E0201's ADR cell is "${cell}" -- name each ADR whose text states the rule as ADR-NNN, separated by ", ", or write — when none does`,
      ]);
      expect(column(markdown).hasFault("E0201")).toBe(true);
    }
  });

  it("gives a code whose cell has a fault to no ADR, and reports the fault once", () => {
    // The matrix gate reads this column: a misspelled or out-of-order cell
    // must neither ask a table of the ADRs it names nor pass silently.
    for (const cell of [
      "ADR-013,ADR-024",
      "ADR-024, ADR-013",
      "ADR-013, ADR-013",
      "ADR-013, ADR-999",
    ]) {
      const adrColumn = column(table(`| E0201 | a | h | ${cell} | \`a.ts\` |`));
      expect(adrColumn.hasFault("E0201")).toBe(true);
      expect(adrColumn.lists("E0201")).toBe(true);
      expect(adrColumn.adrsOf("E0201")).toEqual([]);
      expect(adrColumn.codesGivenTo("013")).toEqual([]);
      expect(adrColumn.faults).toHaveLength(1);
    }
  });

  it("gives a code listed twice to no ADR, and reports it once", () => {
    // Before, the column took the last row and the matrix gate passed.
    const adrColumn = column(
      table(
        "| E0201 | a | h | ADR-013 | `a.ts` |",
        "| E0201 | a | h | ADR-024 | `a.ts` |",
      ),
    );
    expect(adrColumn.faults).toEqual([
      'E0201 is listed twice -- "next available" is read from this table, so a duplicate row hides a collision',
    ]);
    expect(adrColumn.hasFault("E0201")).toBe(true);
    expect(adrColumn.adrsOf("E0201")).toEqual([]);
    expect(adrColumn.codesGivenTo("013")).toEqual([]);
    expect(adrColumn.codesGivenTo("024")).toEqual([]);
    expect(
      check(
        table(
          "| E0201 | a | h | ADR-013 | `a.ts` |",
          "| E0201 | a | h | ADR-013 | `a.ts` |",
        ),
        new Set(["E0201"]),
      ).filter((error) => error.includes("listed twice")),
    ).toHaveLength(1);
  });

  it("fails an ADR cell that names an ADR twice", () => {
    for (const cell of ["ADR-013, ADR-013", "ADR-013, ADR-024, ADR-013"]) {
      const errors = check(
        table(`| E0201 | a | h | ${cell} | \`a.ts\` |`),
        new Set(["E0201"]),
      );
      expect(errors).toEqual(["E0201's ADR cell names ADR-013 twice"]);
    }
  });

  it("fails an ADR cell whose ADRs are not in ascending order", () => {
    const errors = check(
      table("| E0201 | a | h | ADR-013, ADR-071, ADR-024 | `a.ts` |"),
      new Set(["E0201"]),
    );
    expect(errors).toEqual([
      "E0201's ADR cell lists ADR-024 after ADR-071 -- list its ADRs in ascending order",
    ]);
  });

  it("fails an ADR cell that names an ADR with no file", () => {
    const errors = check(
      table("| E0201 | a | h | ADR-999 | `a.ts` |"),
      new Set(["E0201"]),
    );
    expect(errors).toEqual([
      "E0201 names ADR-999, but docs/decisions/ has no adr-999-*.md",
    ]);
  });

  it("checks that each ADR a cell lists has a file", () => {
    const errors = check(
      table("| E0201 | a | h | ADR-013, ADR-998, ADR-999 | `a.ts` |"),
      new Set(["E0201"]),
    );
    expect(errors).toEqual([
      "E0201 names ADR-998, but docs/decisions/ has no adr-998-*.md",
      "E0201 names ADR-999, but docs/decisions/ has no adr-999-*.md",
    ]);
  });

  it("fails a retired code that names an ADR", () => {
    // The matrix gate asks no table of a retired code, so a retired row that
    // named an ADR would assign that ADR a code it can never gate.
    const retiredRow = (cell: string): string[] =>
      check(
        table(
          `| E0877 | _(retired)_ — was: a const write | Folded into E0900 | ${cell} | \`a.ts\` |`,
        ),
        new Set(["E0877"]),
      );
    expect(retiredRow("—")).toEqual([]);
    for (const cell of ["ADR-013", "ADR-013, ADR-024"]) {
      expect(retiredRow(cell)).toEqual([
        `E0877 is retired but names ${cell} -- no rule raises a retired code, so its ADR cell is —`,
      ]);
      // The matrix gate gives it to no ADR, so the fault is its one report.
      const adrColumn = column(
        table(
          `| E0877 | _(retired)_ — was: a const write | Folded into E0900 | ${cell} | \`a.ts\` |`,
        ),
      );
      expect(adrColumn.isRetired("E0877")).toBe(true);
      expect(adrColumn.codesGivenTo("013")).toEqual([]);
    }
  });

  it("fails a code table whose last two columns are not ADR and Source", () => {
    // A table written before the column, or with it out of place: its rows'
    // ADR cells would be read from whatever column stands there.
    for (const header of [
      "| Code | Message | Help | Source |",
      "| Code | Message | ADR | Help | Source |",
      "| Code | Message | Help | Source | ADR |",
    ]) {
      const errors = check(
        [header, "| --- | --- | --- | --- | --- |"].join("\n"),
        new Set(),
      );
      expect(errors).toEqual([
        `the code table headed "${header}" does not end with ADR and Source columns`,
      ]);
    }
  });
});
