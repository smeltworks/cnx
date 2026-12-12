import { describe, expect, it } from "vitest";

import BitmapAccessAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/BitmapAccessAnalyzer";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import testAnalysisContextFor from "./testAnalysisContextFor";
import headerFlagsTable from "./headerFlagsTable";

/**
 * #1322. ADR-034's three access rules: E0881 (a literal too wide for the
 * field), E0882 (a member the bitmap does not declare) and E0883 (bracket
 * indexing where a named field is required).
 *
 * A bitmap's layouts come from the per-file symbol view, which the program
 * 1.4 builds from the declarations below. The register route needs a register
 * whose member is typed by the bitmap as well, which is what separates the
 * two ways a bitmap is reached.
 */
const FLAGS = "bitmap8 Flags { Mode[3], Enable, Reserved[4] }";
const REGISTER =
  "register Peripheral { 0x00 rw Flags CTRL, } Peripheral R(0x40000000);";

const errors = (source: string) => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
  });
  return new BitmapAccessAnalyzer(context).analyze(
    syntax,
    ValuePositions.of(syntax, context),
  );
};

describe("BitmapAccessAnalyzer (E0881)", () => {
  it("rejects a value wider than the field, in every literal base", () => {
    const found = errors(
      [
        FLAGS,
        "Flags f;",
        "void t() {",
        "    f.Mode <- 8;",
        "    f.Mode <- 0x8;",
        "    f.Mode <- 0b1000;",
        "}",
      ].join("\n"),
    );
    expect(found.map((e) => [e.code, e.span.line])).toEqual([
      ["E0881", 4],
      ["E0881", 5],
      ["E0881", 6],
    ]);
    expect(found[0].message).toBe(
      "Value 8 exceeds 3-bit field 'Mode' maximum of 7",
    );
  });

  // ADR-072 ruling 17: only an untyped value is judged by its value. A typed
  // one, a const included, is judged by its type, which E0869 owns.
  it("folds an untyped constant expression, and leaves a typed const to E0869", () => {
    const found = errors(
      [
        FLAGS,
        "Flags f;",
        "u8 BIG <- 20;",
        "u8 FITS <- 7;",
        "void t() {",
        "    f.Mode <- BIG;",
        "    f.Mode <- FITS + 1;",
        "    f.Mode <- 7 + 1;",
        "    f.Mode <- 3 + 4;",
        "}",
      ].join("\n"),
    );
    expect(found.map((e) => [e.code, e.span.line, e.message])).toEqual([
      ["E0881", 8, "Value 8 exceeds 3-bit field 'Mode' maximum of 7"],
    ]);
  });

  // ADR-022: each arm of a ternary lands in the field, so a literal arm of
  // one that does not fold is judged where it stands, as E0869 judges a typed
  // arm. A constant condition still folds: `OFF` picks the 1.
  it("judges each literal arm of a ternary whose condition is not constant", () => {
    const found = errors(
      [
        FLAGS,
        "Flags f;",
        "bool OFF <- false;",
        "void t(u8 m, bool c) {",
        "    f.Mode <- (c = true) ? 9 : 1;",
        "    f.Mode <- (c = true) ? m[0, 3] : 12;",
        "    f.Mode <- (c = true) ? 7 : 0;",
        "    f.Enable <- (c = true) ? true : false;",
        "    f.Mode <- (OFF = true) ? 9 : 1;",
        "}",
      ].join("\n"),
    );
    expect(found.map((e) => [e.code, e.span.line, e.message])).toEqual([
      ["E0881", 5, "Value 9 exceeds 3-bit field 'Mode' maximum of 7"],
      ["E0881", 6, "Value 12 exceeds 3-bit field 'Mode' maximum of 7"],
    ]);
  });

  it("accepts the widest value the field holds, and declines a runtime one", () => {
    expect(
      errors(
        [
          FLAGS,
          "Flags f;",
          "void t(u8 v) {",
          "    f.Mode <- 7;",
          "    f.Enable <- true;",
          "    f.Mode <- v;",
          "}",
        ].join("\n"),
      ),
    ).toEqual([]);
  });
});

describe("BitmapAccessAnalyzer (E0882)", () => {
  it("rejects a member the bitmap does not declare, and names the ones it does", () => {
    const [found] = errors(
      `${FLAGS}\nFlags f;\nvoid t() {\n    f.Missing <- 1;\n}`,
    );
    expect(found.code).toBe("E0882");
    expect(found.message).toBe("Unknown bitmap field 'Missing' on 'Flags'");
    expect(found.helpText).toContain("'Mode'");
  });

  it("does not report ADR-058's shape properties as unknown fields", () => {
    // They describe the type rather than name a field. Both analyzers read one
    // shared list so this cannot drift; before it was shared, `f.type_bit_length`
    // reported "Unknown bitmap field" while ADR-058 defined it.
    expect(
      errors(
        `${FLAGS}\nFlags f;\nvoid t() {\n    u8 a <- f.type_bit_length;\n    u8 b <- f.type_byte_length;\n}`,
      ),
    ).toEqual([]);
  });
});

describe("BitmapAccessAnalyzer -- a field typed by an enum (#2583)", () => {
  const CODES =
    "enum Gappy { Zero, One, Three <- 3 }\nenum Whole { A, B, C, D }\n" +
    "enum Rank { R1 <- 1, R2, R3 }\n" +
    "bitmap8 Codes { Gappy GAPPY[2], Whole WHOLE[2], Rank RANK[2], Reserved[2] }";

  it("allows a write of a field whose enum has a gap, and a read of each field", () => {
    expect(
      errors(
        `${CODES}\nmut Codes c;\nvoid t() {\n    c.GAPPY <- Gappy.Three;\n    Whole w <- c.WHOLE;\n    Rank r <- c.RANK;\n}`,
      ),
    ).toEqual([]);
  });

  it("leaves a member's value to E0428, not E0881", () => {
    expect(
      errors(`${CODES}\nmut Codes c;\nvoid t() {\n    c.WHOLE <- Whole.D;\n}`),
    ).toEqual([]);
  });

  it("reads, indexes and measures a field whose enum has a gap", () => {
    expect(
      errors(
        `${CODES}\nCodes c;\nvoid t() {\n    Gappy g <- c.GAPPY;\n    bool b <- c.GAPPY[0];\n    u32 n <- c.GAPPY.type_bit_length;\n}`,
      ),
    ).toEqual([]);
  });
});

describe("BitmapAccessAnalyzer (E0883)", () => {
  it("rejects bracket indexing on a bitmap VARIABLE -- the route codegen could not see", () => {
    const [found] = errors(
      `${FLAGS}\nFlags f;\nvoid t() {\n    bool b <- f[0];\n}`,
    );
    expect(found.code).toBe("E0883");
    expect(found.message).toBe(
      "Cannot use bracket indexing on bitmap type 'Flags'",
    );
  });

  it("rejects it through a register member typed by a bitmap, read and written", () => {
    const found = errors(
      [
        FLAGS,
        REGISTER,
        "void t() {",
        "    bool b <- R.CTRL[0];",
        "    R.CTRL[1] <- true;",
        "}",
      ].join("\n"),
    );
    expect(found.map((e) => [e.code, e.span.line])).toEqual([
      ["E0883", 4],
      ["E0883", 5],
    ]);
  });

  it("accepts the named-field form on both routes", () => {
    expect(
      errors(
        [
          FLAGS,
          REGISTER,
          "Flags f;",
          "void t() {",
          "    bool a <- f.Enable;",
          "    f.Mode <- 1;",
          "    bool b <- R.CTRL.Enable;",
          "    R.CTRL.Mode <- 1;",
          "}",
        ].join("\n"),
      ),
    ).toEqual([]);
  });
});

// #1991: read off 1.2's syntax, so where each report lands, and a chain that
// starts at `this.`, are asserted directly.
describe("BitmapAccessAnalyzer -- positions and rooted chains", () => {
  const where = (source: string) =>
    errors(source).map((e) => [e.code, e.span.line, e.span.column]);

  it("reports a too-wide value at the value", () => {
    expect(
      where(
        [FLAGS, "Flags f;", "void t() {", "    f.Mode <- 8;", "}"].join("\n"),
      ),
    ).toEqual([["E0881", 4, 14]]);
  });

  it("rejects bracket indexing on a bitmap reached through `this.`", () => {
    expect(
      where(
        [
          FLAGS,
          "scope S {",
          "    Flags f;",
          "    public void t() {",
          "        this.f[3] <- true;",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual([["E0883", 5, 8]]);
  });
});

// #2186: a field belongs to one bitmap value, so a field of an array of
// bitmaps, or of a row of one, names no storage.
describe("BitmapAccessAnalyzer (E0921)", () => {
  it("rejects a field of an array or a row, and accepts a whole element's", () => {
    const found = errors(
      [
        FLAGS,
        "mut Flags[2] a1;",
        "mut Flags[2][2] g2;",
        "void t() {",
        "    a1.Enable <- true;",
        "    g2[1].Enable <- true;",
        "    g2[1][0].Enable <- true;",
        "}",
      ].join("\n"),
    );
    expect(found.map((e) => [e.code, e.span.line])).toEqual([
      ["E0921", 5],
      ["E0921", 6],
    ]);
    expect(found[0].message).toBe(
      "Field 'Enable' of an array of 'Flags' names no element",
    );
  });
});

// ADR-072 ruling 19: a header struct's bit-field takes a bitmap field's
// rules, in an initializer as by `<-`. A cnx struct's field is an integer,
// whose values E0868 judges, so E0881 leaves it alone.
describe("BitmapAccessAnalyzer -- a header struct's bit-field in an initializer", () => {
  it("judges a header struct's bit-field by its width, and not a cnx struct's field", () => {
    const { syntax, context } = testAnalysisContextFor(
      [
        "struct Local {",
        "    u8 whole;",
        "}",
        "void t() {",
        "    HeaderFlags h <- { whole: 200, part: 9 };",
        "    Local l <- { whole: 300 };",
        "}",
      ].join("\n"),
      { symbolTable: headerFlagsTable(), cppMode: false },
    );
    const found = new BitmapAccessAnalyzer(context).analyze(
      syntax,
      ValuePositions.of(syntax, context),
    );
    expect(found.map((e) => [e.code, e.span.line])).toEqual([["E0881", 5]]);
    expect(found[0].message).toBe(
      "Value 9 exceeds 3-bit field 'part' maximum of 7",
    );
  });
});
