/**
 * Issue #1219: the severity table an ADR declares for its own matrix.
 *
 * The dangerous failure here is silent tolerance: a typo'd cell name that gets
 * skipped becomes `off`, so an author believes a cell is gated while nothing
 * checks it. These tests require a typo to be reported, not ignored.
 */

import AdrMatrixDeclaration from "../matrix/AdrMatrixDeclaration";
import MatrixCell from "../matrix/MatrixCell";

const withTable = (rows: string): string =>
  [
    "## Scope-Context Test Matrix",
    "",
    AdrMatrixDeclaration.SEVERITY_MARKER,
    "",
    "| Context | Relationship | Severity |",
    "| ------- | ------------ | -------- |",
    rows,
    "",
    "Some prose after the table.",
  ].join("\n");

describe("AdrMatrixDeclaration.parse", () => {
  it("returns an empty declaration when the ADR has no matrix marker", () => {
    const result = AdrMatrixDeclaration.parse(
      "# ADR-999\n\nNo matrix here.\n",
      "999",
    );
    expect(result.severities.size).toBe(0);
    expect(result.errors).toEqual([]);
  });

  it("reads a declared cell", () => {
    const result = AdrMatrixDeclaration.parse(
      withTable("| top-level function | same file | error |"),
      "051",
    );
    expect(result.errors).toEqual([]);
    expect(
      AdrMatrixDeclaration.severityOf(
        result,
        "top-level-function",
        "same-file",
      ),
    ).toBe("error");
  });

  it("treats an undeclared cell as off", () => {
    const result = AdrMatrixDeclaration.parse(
      withTable("| top-level function | same file | error |"),
      "051",
    );
    expect(
      AdrMatrixDeclaration.severityOf(
        result,
        "scope-method",
        "imported-transitive",
      ),
    ).toBe("off");
  });

  it("reads several cells", () => {
    const result = AdrMatrixDeclaration.parse(
      withTable(
        [
          "| top-level function | same file | error |",
          "| top-level function | imported direct | warn |",
          "| scope method | same file | warn |",
        ].join("\n"),
      ),
      "051",
    );
    expect(result.errors).toEqual([]);
    expect(result.severities.size).toBe(3);
  });

  it.each([
    // cspell:disable-next-line -- "top-levl" is a deliberate typo under test
    ["context", "| top-levl function | same file | error |", "unknown context"],
    [
      "relationship",
      "| top-level function | imported sideways | error |",
      "unknown relationship",
    ],
    [
      "severity",
      "| top-level function | same file | fatal |",
      "unknown severity",
    ],
  ])(
    "reports a typo'd %s instead of silently skipping it",
    (_label, row, expected) => {
      const result = AdrMatrixDeclaration.parse(withTable(row), "051");
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain(expected);
      // and it must NOT have been recorded
      expect(result.severities.size).toBe(0);
    },
  );

  it("reports a cell declared twice rather than letting the last win", () => {
    const result = AdrMatrixDeclaration.parse(
      withTable(
        [
          "| top-level function | same file | error |",
          "| top-level function | same file | warn |",
        ].join("\n"),
      ),
      "051",
    );
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("declared more than once");
    expect(
      AdrMatrixDeclaration.severityOf(
        result,
        "top-level-function",
        "same-file",
      ),
    ).toBe("error");
  });

  it("accepts canonical slugs as well as human spelling", () => {
    const result = AdrMatrixDeclaration.parse(
      withTable("| top-level-function | imported-transitive | warn |"),
      "051",
    );
    expect(result.errors).toEqual([]);
    expect(
      AdrMatrixDeclaration.severityOf(
        result,
        "top-level-function",
        "imported-transitive",
      ),
    ).toBe("warn");
  });

  it("reports a row with a missing column instead of skipping it", () => {
    // Verified against the real ADR: dropping the Relationship column from all
    // twelve ADR-051 rows previously produced zero cells AND zero errors, so
    // `check` printed "satisfied" with every obligation gone. The staleness
    // diff could not catch it either -- the report renders from occupancy and
    // came out byte-identical.
    const markdown = [
      AdrMatrixDeclaration.SEVERITY_MARKER,
      "",
      "| Context | Severity |",
      "| ------- | -------- |",
      "| global variable | error |",
      "| top-level function | error |",
      "",
      "Prose after, no further table.",
    ].join("\n");

    const result = AdrMatrixDeclaration.parse(markdown, "051");
    expect(result.severities.size).toBe(0);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors.join("\n")).toContain("malformed row");
  });

  it("reports a single short row while the rest of the table still parses", () => {
    // Worse than the all-rows case: the other rows parse, so the ADR is not
    // dropped, and exactly one cell silently becomes `off`.
    const result = AdrMatrixDeclaration.parse(
      withTable(
        [
          "| top-level function | same file | error |",
          "| scope method | error |",
        ].join("\n"),
      ),
      "051",
    );
    expect(result.severities.size).toBe(1);
    expect(result.errors.join("\n")).toContain("malformed row");
  });

  it("does not keep scanning into a later table when the header is malformed", () => {
    // The short-row skip also left `started` false, so the walk continued past
    // the severity table and latched onto whatever markdown table came next --
    // reporting nonsense from an unrelated table instead of the real fault.
    const markdown = [
      AdrMatrixDeclaration.SEVERITY_MARKER,
      "",
      "| Context | Severity |",
      "| ------- | -------- |",
      "| global variable | error |",
      "",
      "## Some Later Section",
      "",
      "| Phase | Description | Status |",
      "| ----- | ----------- | ------ |",
      "| 1     | Detection   | done   |",
    ].join("\n");

    const result = AdrMatrixDeclaration.parse(markdown, "051");
    expect(result.errors.join("\n")).toContain("malformed row");
    expect(result.errors.join("\n")).not.toContain("Phase");
  });

  it("stops at the end of the table and ignores later prose", () => {
    const markdown = [
      AdrMatrixDeclaration.SEVERITY_MARKER,
      "",
      "| Context | Relationship | Severity |",
      "| ------- | ------------ | -------- |",
      "| scope member | same file | warn |",
      "",
      "Later prose.",
      "",
      "| Unrelated | Table | Here |",
      "| --------- | ----- | ---- |",
      "| nonsense  | rows  | fatal |",
    ].join("\n");
    const result = AdrMatrixDeclaration.parse(markdown, "051");
    expect(result.errors).toEqual([]);
    expect(result.severities.size).toBe(1);
  });

  it("reads a rule's table apart from the ADR's own (#1731 review)", () => {
    // One rule's fixtures must not fill the cells another rule must fill, so
    // each table is read alone: the ADR's own ignores the rule's, and back.
    const markdown = [
      withTable("| global variable | same file | error |"),
      "",
      "<!-- MATRIX-SEVERITY rule: string-copy -->",
      "",
      "| Context | Relationship | Severity |",
      "| ------- | ------------ | -------- |",
      "| scope method | imported direct | error |",
    ].join("\n");

    expect(AdrMatrixDeclaration.tablesIn(markdown)).toEqual([
      { kind: "rule", name: "string-copy" },
    ]);
    const own = AdrMatrixDeclaration.parse(markdown, "045");
    const rule = AdrMatrixDeclaration.parse(markdown, "045", {
      kind: "rule",
      name: "string-copy",
    });
    expect([...own.severities.keys()]).toEqual([
      MatrixCell.key("global-variable", "same-file"),
    ]);
    expect([...rule.severities.keys()]).toEqual([
      MatrixCell.key("scope-method", "imported-direct"),
    ]);
  });

  it("lists no rule when the ADR has only its own table", () => {
    expect(AdrMatrixDeclaration.tablesIn(withTable("| x | y | z |"))).toEqual(
      [],
    );
  });

  it("reads no marker inside a fenced code block (#2655)", () => {
    // An ADR that shows a table's marker in an example does not carry it.
    const example = [
      "```markdown",
      "<!-- MATRIX-SEVERITY code: E0800 -->",
      "<!-- MATRIX-POSITION code: E0800 -->",
      "```",
      "",
    ].join("\n");
    expect(AdrMatrixDeclaration.tablesIn(example)).toEqual([]);
    expect(AdrMatrixDeclaration.positionCodesIn(example)).toEqual([]);
    expect(AdrMatrixDeclaration.declaresMatrix(example)).toBe(false);
    expect(
      AdrMatrixDeclaration.tablesIn(
        `${example}<!-- MATRIX-SEVERITY code: E0801 -->\n`,
      ),
    ).toEqual([{ kind: "code", name: "E0801" }]);
  });

  it("ends a fence only at a fence of its own character, as long, with nothing after it (#2655)", () => {
    // Each line below sits inside the fence the first line opens, so the
    // MATRIX-NONE line after it is part of the example.
    const NONE = AdrMatrixDeclaration.NONE_MARKER;
    for (const [opening, inner] of [
      ["~~~markdown", "```"],
      ["````markdown", "```"],
      ["```markdown", "```cnx"],
    ]) {
      const example = [
        opening,
        inner,
        NONE,
        opening.replace(/[a-z]+$/, ""),
        "",
      ];
      expect(AdrMatrixDeclaration.declaresNoMatrix(example.join("\n"))).toBe(
        false,
      );
    }
    expect(
      AdrMatrixDeclaration.declaresNoMatrix(
        ["```markdown", "```", NONE, ""].join("\n"),
      ),
    ).toBe(true);
  });

  it("ends a table at a fence, so a table, a fenced block and a table are two (#2655)", () => {
    const table = [
      AdrMatrixDeclaration.SEVERITY_MARKER,
      "",
      "| Context | Relationship | Severity |",
      "| --- | --- | --- |",
      "| top-level function | same file | error |",
    ];
    const markdown = [
      ...table,
      "```cnx",
      "u8 x <- 1;",
      "```",
      "| top-level function | imported direct | error |",
      "",
    ].join("\n");
    expect([...AdrMatrixDeclaration.parse(markdown, "051").severities]).toEqual(
      [[MatrixCell.key("top-level-function", "same-file"), "error"]],
    );
  });

  it("reads no marker on a fence's own line (#2655)", () => {
    // An info string may hold any text: a marker there is not carried.
    const example = [
      "```<!-- MATRIX-SEVERITY code: E0800 -->",
      "x",
      "```",
      "~~~<!-- MATRIX-POSITION code: E0800 -->",
      "~~~",
      // Nor on a line inside a fence that only looks like one.
      "````markdown",
      "```<!-- MATRIX-SEVERITY code: E0801 -->",
      "````",
      "",
    ].join("\n");
    expect(AdrMatrixDeclaration.tablesIn(example)).toEqual([]);
    expect(AdrMatrixDeclaration.positionCodesIn(example)).toEqual([]);
  });

  it("names the line of a fence that never closes, and nothing for one that does (#2655)", () => {
    expect(
      AdrMatrixDeclaration.scanFaults("001", "# ADR-001\n\n  ```cnx\nu8 x;\n"),
    ).toEqual([
      "ADR-001: the fenced block opened at line 3 never closes, so nothing after it is read",
    ]);
    expect(
      AdrMatrixDeclaration.scanFaults("001", "```cnx\nu8 x;\n```\n"),
    ).toEqual([]);
  });

  it("names a fence still open where another block opens, which a later block's closing line would end (#2655)", () => {
    // The stray fence hid the table, and the next block's closing line
    // closed it, so no fence was left open and nothing was reported.
    const markdown = [
      "# ADR-001",
      "```cnx",
      AdrMatrixDeclaration.SEVERITY_MARKER,
      "",
      "| Context | Relationship | Severity |",
      "| --- | --- | --- |",
      "| top-level function | same file | error |",
      "```cnx",
      "u8 y <- 2;",
      "```",
      "",
    ].join("\n");
    expect(AdrMatrixDeclaration.scanFaults("001", markdown)).toEqual([
      "ADR-001: the fenced block opened at line 2 is still open at line 8, which opens another, so nothing between them is read -- close the first; a block that shows a fence needs a longer fence of its own",
    ]);
    // The line that reopens is read as part of the stray block: no marker.
    expect(
      AdrMatrixDeclaration.tablesIn(
        markdown.replace(
          "```cnx\nu8 y",
          "```<!-- MATRIX-SEVERITY code: E0801 -->\nu8 y",
        ),
      ),
    ).toEqual([]);
    // The control: closed before the table, the same blocks are no fault.
    expect(
      AdrMatrixDeclaration.scanFaults(
        "001",
        markdown.replace("```cnx\n<!--", "```cnx\n```\n<!--"),
      ),
    ).toEqual([]);
  });

  /** A position table of every position, all `error`, under `marker` */
  const positionTable = (marker: string): string =>
    [
      marker,
      "",
      "| Position | Severity |",
      "| --- | --- |",
      ...MatrixCell.POSITIONS.map((position) => `| ${position} | error |`),
      "",
    ].join("\n");

  /** A table of every cell, all `warn`, under `marker` */
  const fullTable = (marker: string): string =>
    [
      marker,
      "",
      "| Context | Relationship | Severity |",
      "| --- | --- | --- |",
      ...MatrixCell.all().map(
        ({ context, relationship }) =>
          `| ${context} | ${relationship} | warn |`,
      ),
      "",
    ].join("\n");

  it("reads no marker that prose names, in backticks or not (#2655)", () => {
    const code = fullTable("<!-- MATRIX-SEVERITY code: E0800 -->");
    for (const prose of [
      "An ADR-wide table starts at `<!-- MATRIX-SEVERITY -->`.",
      "A code table starts at `<!-- MATRIX-SEVERITY code: E0nnn -->`.",
      "A rule table starts at <!-- MATRIX-SEVERITY rule: divide-check -->.",
      "A position table starts at `<!-- MATRIX-POSITION code: E0800 -->`.",
      "Without a matrix it carries `<!-- MATRIX-NONE -->`.",
    ]) {
      const markdown = `# ADR-001\n\n${prose}\n\n${code}`;
      // Only the code table's own marker is read, and its rows are its own.
      expect(AdrMatrixDeclaration.tablesIn(markdown)).toEqual([
        { kind: "code", name: "E0800" },
      ]);
      expect(AdrMatrixDeclaration.positionCodesIn(markdown)).toEqual([]);
      expect(AdrMatrixDeclaration.parse(markdown, "001").severities.size).toBe(
        0,
      );
      expect(AdrMatrixDeclaration.declaresNoMatrix(markdown)).toBe(false);
      expect(AdrMatrixDeclaration.scanFaults("001", markdown)).toEqual([]);
    }
  });

  it("gives a marker no other table's rows: its search stops at the next heading or marker (#2655)", () => {
    const code = fullTable("<!-- MATRIX-SEVERITY code: E0800 -->");
    const wide = AdrMatrixDeclaration.SEVERITY_MARKER;
    // A marker whose table was deleted, then another marker's table.
    const deleted = `# ADR-001\n\n${wide}\n\nThe table is to come.\n\n${code}`;
    expect(AdrMatrixDeclaration.parse(deleted, "001").severities.size).toBe(0);
    expect(
      AdrMatrixDeclaration.parse(deleted, "001", {
        kind: "code",
        name: "E0800",
      }).severities.size,
    ).toBe(MatrixCell.all().length);
    // The same, with a heading before the next table and no marker.
    const headed = `# ADR-001\n\n${wide}\n\n## Next\n\n${code.replace(/^<!--.*-->\n/, "")}`;
    expect(AdrMatrixDeclaration.parse(headed, "001").severities.size).toBe(0);
    // A position marker whose table was deleted, then the next one's table.
    const positions = [
      "<!-- MATRIX-POSITION code: E0868 -->",
      "",
      "<!-- MATRIX-POSITION code: E0869 -->",
      "",
      "| Position | Severity |",
      "| --- | --- |",
      ...MatrixCell.POSITIONS.map((position) => `| ${position} | error |`),
      "",
    ].join("\n");
    expect(
      AdrMatrixDeclaration.parsePositions(positions, "001 E0868", "E0868")
        .severities.size,
    ).toBe(0);
    expect(
      AdrMatrixDeclaration.parsePositions(positions, "001 E0869", "E0869")
        .severities.size,
    ).toBe(MatrixCell.POSITIONS.length);
    // The control: prose and a list between the marker and its table.
    const prose = `# ADR-001\n\n${fullTable(wide).replace("\n\n|", "\n\nProse.\n\n- an item\n\n|")}`;
    expect(AdrMatrixDeclaration.parse(prose, "001").severities.size).toBe(
      MatrixCell.all().length,
    );
  });

  it("names a line that starts like a marker but is not one, and reads nothing there (#2655)", () => {
    for (const line of [
      " <!-- MATRIX-SEVERITY -->",
      "<!-- MATRIX-SEVERITY --> and its table",
      "> <!-- MATRIX-SEVERITY -->",
      "- <!-- MATRIX-SEVERITY -->",
      "1. <!-- MATRIX-SEVERITY -->",
      "<!-- MATRIX-SEVERITY rule: Divide_Check -->",
      "<!-- matrix-severity -->",
      "<!--MATRIX-SEVERITY-->",
      "<!--  MATRIX-SEVERITY -->",
    ]) {
      const markdown = fullTable(line);
      // One fault for the one cause: the line claims the table under it,
      // so the table is not also reported as having no marker.
      expect(AdrMatrixDeclaration.scanFaults("001", markdown)).toEqual([
        "ADR-001: line 1 starts like a matrix marker but is not one the gate reads -- a marker stands alone on its line, from the first column, spelled exactly",
      ]);
      expect(AdrMatrixDeclaration.declaresMatrix(markdown)).toBe(false);
      expect(AdrMatrixDeclaration.parse(markdown, "001").severities.size).toBe(
        0,
      );
    }
    // The same for a position table under a misspelled position marker.
    expect(
      AdrMatrixDeclaration.scanFaults(
        "001",
        positionTable("<!-- matrix-position code: E0868 -->"),
      ),
    ).toEqual([
      "ADR-001: line 1 starts like a matrix marker but is not one the gate reads -- a marker stands alone on its line, from the first column, spelled exactly",
    ]);
    // The control: the marker alone, trailing spaces allowed, is read.
    const alone = fullTable(`${AdrMatrixDeclaration.SEVERITY_MARKER}  `);
    expect(AdrMatrixDeclaration.scanFaults("001", alone)).toEqual([]);
    expect(AdrMatrixDeclaration.parse(alone, "001").severities.size).toBe(
      MatrixCell.all().length,
    );
  });

  it("names a matrix table that no marker claims, so no spelling of a marker loses its table silently (#2655)", () => {
    const unclaimed = (line: number) =>
      `ADR-001: the matrix table at line ${line} has no marker, so it is not read -- its marker stands alone on a line before it, spelled exactly, with no heading or other marker between them`;
    // A deleted marker, and spellings no line starts like a marker with.
    for (const line of [
      "",
      "<!-- MATRIX_SEVERITY -->",
      "<!-- SEVERITY -->",
      "Severity matrix:",
    ]) {
      expect(
        AdrMatrixDeclaration.scanFaults("001", `# ADR-001\n${fullTable(line)}`),
      ).toEqual([unclaimed(4)]);
      expect(
        AdrMatrixDeclaration.scanFaults(
          "001",
          `# ADR-001\n${positionTable(line)}`,
        ),
      ).toEqual([unclaimed(4)]);
    }
    // A marker claims only its own kind of table: a position table under a
    // severity marker is unclaimed, and the marker reads no cell.
    const crossed = `# ADR-001\n${positionTable(AdrMatrixDeclaration.SEVERITY_MARKER)}`;
    expect(AdrMatrixDeclaration.scanFaults("001", crossed)).toEqual([
      unclaimed(4),
    ]);
    // A heading between a marker and a table ends the claim.
    const headed = fullTable(AdrMatrixDeclaration.SEVERITY_MARKER).replace(
      "\n\n|",
      "\n\n## Next\n\n|",
    );
    expect(AdrMatrixDeclaration.scanFaults("001", headed)).toEqual([
      unclaimed(5),
    ]);
    // Not a fault: a claimed table of each kind, a fenced example of a
    // table, and a table with another header.
    for (const markdown of [
      fullTable(AdrMatrixDeclaration.SEVERITY_MARKER),
      fullTable("<!-- MATRIX-SEVERITY code: E0800 -->"),
      fullTable("<!-- MATRIX-SEVERITY rule: divide-check -->"),
      positionTable("<!-- MATRIX-POSITION code: E0868 -->"),
      `~~~markdown\n${fullTable("")}~~~\n`,
      `\`\`\`\`markdown\n${positionTable("")}\`\`\`\`\n`,
      "| Context | Behavior |\n| --- | --- |\n| a | b |\n",
    ]) {
      expect(AdrMatrixDeclaration.scanFaults("001", markdown)).toEqual([]);
    }
  });

  it("ends a table at a matrix header directly under its rows, so a table whose marker was deleted is not read as more of the table above (#2655)", () => {
    const unclaimed = (line: number) =>
      `ADR-001: the matrix table at line ${line} has no marker, so it is not read -- its marker stands alone on a line before it, spelled exactly, with no heading or other marker between them`;
    // No blank line between: GFM renders one table, and before, the second
    // header was skipped and its cells joined the first's with no fault.
    // A header with a column added is a matrix header too.
    for (const header of [
      "| Context | Relationship | Severity |",
      "| Context | Relationship | Severity | Note |",
    ]) {
      const merged = [
        AdrMatrixDeclaration.SEVERITY_MARKER,
        "",
        "| Context | Relationship | Severity |",
        "| --- | --- | --- |",
        "| top-level function | same file | error |",
        header,
        "| --- | --- | --- |",
        "| scope method | same file | error |",
        "",
      ].join("\n");
      expect(AdrMatrixDeclaration.parse(merged, "001")).toEqual({
        adr: "001",
        severities: new Map([["top-level-function|same-file", "error"]]),
        errors: [],
      });
      expect(AdrMatrixDeclaration.scanFaults("001", merged)).toEqual([
        unclaimed(6),
      ]);
    }
    // The same for a position table, and a table of the other kind.
    for (const header of [
      "| Position | Severity |",
      "| Position | Severity | Note |",
    ]) {
      const positions = [
        "<!-- MATRIX-POSITION code: E0868 -->",
        "",
        "| Position | Severity |",
        "| --- | --- |",
        "| declaration initializer | error |",
        header,
        "| --- | --- |",
        "| assignment | warn |",
        "",
      ].join("\n");
      expect([
        ...AdrMatrixDeclaration.parsePositions(positions, "001 E0868", "E0868")
          .severities,
      ]).toEqual([["declaration-initializer", "error"]]);
      expect(AdrMatrixDeclaration.scanFaults("001", positions)).toEqual([
        unclaimed(6),
      ]);
    }
    const crossed = [
      AdrMatrixDeclaration.SEVERITY_MARKER,
      "",
      "| Context | Relationship | Severity |",
      "| --- | --- | --- |",
      "| top-level function | same file | error |",
      "| Position | Severity |",
      "| --- | --- |",
      "| assignment | warn |",
      "",
    ].join("\n");
    expect(AdrMatrixDeclaration.parse(crossed, "001").errors).toEqual([]);
    expect(AdrMatrixDeclaration.scanFaults("001", crossed)).toEqual([
      unclaimed(6),
    ]);
  });

  it("ends a table at a blank line, as GFM does, so the table after it is not read as more rows (#2655)", () => {
    const severity = [
      AdrMatrixDeclaration.SEVERITY_MARKER,
      "",
      "| Context | Relationship | Severity |",
      "| --- | --- | --- |",
      "| top-level function | same file | error |",
      "",
    ].join("\n");
    // Before, another table's header was read as a row: "unknown context
    // "Code"". Rows with no header were read as more cells.
    for (const after of [
      "| Code | Meaning | Source |\n| --- | --- | --- |\n| E0001 | a | b |\n",
      "| --- | --- | --- |\n| scope method | same file | error |\n",
      "| Context | Relationship | Severity |\n| --- | --- | --- |\n| scope method | same file | error |\n",
    ]) {
      expect(
        AdrMatrixDeclaration.parse(`${severity}\n${after}`, "001"),
      ).toEqual({
        adr: "001",
        severities: new Map([["top-level-function|same-file", "error"]]),
        errors: [],
      });
    }
    // The same for a position table.
    const positions = [
      "<!-- MATRIX-POSITION code: E0868 -->",
      "",
      "| Position | Severity |",
      "| --- | --- |",
      ...MatrixCell.POSITIONS.map((position) => `| ${position} | error |`),
      "",
      "| Name | Value |",
      "| --- | --- |",
      "| assignment | b |",
      "",
    ].join("\n");
    expect(
      AdrMatrixDeclaration.parsePositions(positions, "001 E0868", "E0868")
        .errors,
    ).toEqual([]);
  });

  it("reads a row directly under a table as one of its rows, as GFM renders it, so a wrong one is reported (#2655)", () => {
    const markdown = [
      AdrMatrixDeclaration.SEVERITY_MARKER,
      "",
      "| Context | Relationship | Severity |",
      "| --- | --- | --- |",
      "| top-level function | same file | error |",
      "| Code | Meaning | Source |",
      "| --- | --- | --- |",
      "| scope method | same file | error |",
      "",
    ].join("\n");
    expect(AdrMatrixDeclaration.parse(markdown, "001")).toEqual({
      adr: "001",
      severities: new Map([
        ["top-level-function|same-file", "error"],
        ["scope-method|same-file", "error"],
      ]),
      errors: [
        'ADR-001: unknown context "Code" (expected one of global-variable, top-level-function, scope-member, scope-method, for-header)',
      ],
    });
  });

  it("reads a matrix table with a column added, and names one that no marker claims (#2655)", () => {
    const fourColumns = (marker: string) =>
      [
        marker,
        "",
        "| Context | Relationship | Severity | Note |",
        "| --- | --- | --- | --- |",
        "| top-level function | same file | error | a note |",
        "",
      ].join("\n");
    expect(
      AdrMatrixDeclaration.parse(
        fourColumns(AdrMatrixDeclaration.SEVERITY_MARKER),
        "001",
      ),
    ).toEqual({
      adr: "001",
      severities: new Map([["top-level-function|same-file", "error"]]),
      errors: [],
    });
    expect(
      AdrMatrixDeclaration.scanFaults(
        "001",
        fourColumns(AdrMatrixDeclaration.SEVERITY_MARKER),
      ),
    ).toEqual([]);
    const unclaimed =
      "ADR-001: the matrix table at line 3 has no marker, so it is not read -- its marker stands alone on a line before it, spelled exactly, with no heading or other marker between them";
    expect(AdrMatrixDeclaration.scanFaults("001", fourColumns(""))).toEqual([
      unclaimed,
    ]);
    const positions =
      "\n\n| Position | Severity | Note |\n| --- | --- | --- |\n| assignment | warn | a note |\n";
    expect(AdrMatrixDeclaration.scanFaults("001", positions)).toEqual([
      unclaimed,
    ]);
    // A header narrower than the kind's rows is prose, as in ADR-050 and
    // ADR-054: under a marker it would start a table of malformed rows.
    for (const prose of [
      "| Context | Behavior |\n| --- | --- |\n| Main code | a |\n",
      "| Position |\n| --- |\n| a |\n",
    ]) {
      expect(AdrMatrixDeclaration.scanFaults("001", prose)).toEqual([]);
    }
  });

  it("reads a table whose header is misspelled, so its rows are reported rather than none read", () => {
    const markdown = [
      AdrMatrixDeclaration.SEVERITY_MARKER,
      "",
      "| Contexts | Relationship | Severity |",
      "| --- | --- | --- |",
      "| top-level function | same file | error |",
      "",
    ].join("\n");
    const result = AdrMatrixDeclaration.parse(markdown, "001");
    expect(result.errors).toEqual([
      'ADR-001: unknown context "Contexts" (expected one of global-variable, top-level-function, scope-member, scope-method, for-header)',
    ]);
    expect(result.severities.size).toBe(1);
  });

  it("ends a table's search at a line that starts like a marker, so the marker before it takes no table (#2655)", () => {
    const markdown = [
      AdrMatrixDeclaration.SEVERITY_MARKER,
      "",
      "The table is to come.",
      "",
      fullTable("<!-- matrix-severity -->"),
    ].join("\n");
    expect(AdrMatrixDeclaration.parse(markdown, "001").severities.size).toBe(0);
  });

  it("reads a table after a fenced example of its marker, not the example (#2655)", () => {
    const markdown = [
      "~~~markdown",
      AdrMatrixDeclaration.SEVERITY_MARKER,
      "",
      "| Context | Relationship | Severity |",
      "| --- | --- | --- |",
      "| global variable | same file | off |",
      "~~~",
      "",
      AdrMatrixDeclaration.SEVERITY_MARKER,
      "",
      "| Context | Relationship | Severity |",
      "| --- | --- | --- |",
      "| top-level function | same file | error |",
      "",
    ].join("\n");
    expect([...AdrMatrixDeclaration.parse(markdown, "051").severities]).toEqual(
      [[MatrixCell.key("top-level-function", "same-file"), "error"]],
    );
  });

  it("takes a table's kind from its marker, not from its name (#1620 review)", () => {
    const markdown = [
      "<!-- MATRIX-SEVERITY code: E879 -->",
      "",
      "| Context | Relationship | Severity |",
      "| ------- | ------------ | -------- |",
      "| scope method | same file | error |",
    ].join("\n");
    expect(AdrMatrixDeclaration.tablesIn(markdown)).toEqual([
      { kind: "code", name: "E879" },
    ]);
    const table = AdrMatrixDeclaration.parse(markdown, "029 E879", {
      kind: "code",
      name: "E879",
    });
    expect(table.severities.size).toBe(1);
  });
});
