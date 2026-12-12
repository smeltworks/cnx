import { describe, expect, it } from "vitest";

import TypeDeclarationAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/TypeDeclarationAnalyzer";
import testAnalysisContextFor from "./testAnalysisContextFor";

/** The analyzer's findings on `source`, declared and resolved as 1.3/1.4 do */
const errors = (source: string, helpers?: Record<string, string>) => {
  const { context } = testAnalysisContextFor(source, {
    cppMode: false,
    helpers,
  });
  return new TypeDeclarationAnalyzer(context).analyze();
};

/** The field-type findings on `source` (#2583) */
const fieldErrors = (source: string) => {
  const { context } = testAnalysisContextFor(source, { cppMode: false });
  return new TypeDeclarationAnalyzer(context).analyzeFieldTypes();
};

describe("TypeDeclarationAnalyzer", () => {
  describe("E0950/E0951 -- a bitmap field's enum (ADR-034, #2583)", () => {
    it("reports a field typed by a struct and by a bitmap, at the field", () => {
      const found = fieldErrors(
        "struct Point {\n    u8 x;\n}\nbitmap8 Inner {\n    v[8]\n}\n" +
          "bitmap16 Fields {\n    Point AT[4],\n    Inner NESTED[8],\n    Reserved[4]\n}\n",
      );

      expect(found.map((e) => [e.code, e.span.line, e.span.column])).toEqual([
        ["E0950", 8, 4],
        ["E0950", 9, 4],
      ]);
      expect(found[0].message).toBe(
        "Bitmap field 'Fields.AT' is typed by 'Point', which is not a cnx enum",
      );
    });

    it("reports an enum whose highest value the field cannot hold", () => {
      const found = fieldErrors(
        "enum Five {\n    A, B, C, D, E\n}\nbitmap8 Fields {\n    Five WIDE[2],\n    Five FITS[3],\n    Reserved[3]\n}\n",
      );

      expect(found.map((e) => [e.code, e.span.line])).toEqual([["E0951", 5]]);
      expect(found[0].message).toBe(
        "Enum 'Five' does not fit bitmap field 'Fields.WIDE': its highest value 4 needs 3 bits, and the field has 2",
      );
    });

    it("stays silent on untyped fields and an enum that fits exactly", () => {
      expect(
        fieldErrors(
          "enum Mode {\n    A, B, C, D\n}\nbitmap8 Fields {\n    Mode MODE[2],\n    Reserved[6]\n}\n",
        ),
      ).toEqual([]);
    });
  });

  describe("E0893 -- a bitmap's field widths add up to its size (ADR-034)", () => {
    it("reports too few bits and too many, each at its own bitmap", () => {
      const found = errors(
        "bitmap8 Few {\n    a,\n    b[3]\n}\n\nbitmap16 Many {\n    v[17]\n}\n",
      );

      expect(found.map((e) => [e.code, e.span.line, e.span.column])).toEqual([
        ["E0893", 1, 0],
        ["E0893", 6, 0],
      ]);
      expect(found[0].message).toBe(
        "Bitmap 'Few' has 4 bits but bitmap8 requires exactly 8 bits",
      );
      expect(found[1].message).toBe(
        "Bitmap 'Many' has 17 bits but bitmap16 requires exactly 16 bits",
      );
    });

    // #2584 review: E0893 is about the declaration it is reported at, so no
    // other file supplies its subject -- the same fact E0953 states.
    it("is about the declaration at its own position", () => {
      const [found] = errors("bitmap8 Few {\n    a\n}\n");

      expect(found).toMatchObject({ code: "E0893", aboutItsPosition: true });
    });

    it("stays silent on a bitmap its fields fill exactly", () => {
      expect(errors("bitmap8 Exact {\n    a[4],\n    b[4]\n}\n")).toEqual([]);
    });

    it("names a scope-declared bitmap by its cnx name", () => {
      const found = errors(
        "scope Motor {\n    bitmap8 Flags {\n        Mode[3]\n    }\n}\n",
      );

      expect(found).toHaveLength(1);
      expect(found[0].message).toContain("'Motor.Flags'");
      expect([found[0].span.line, found[0].span.column]).toEqual([2, 4]);
    });
  });

  describe("E0953 -- a bitmap names each field once (ADR-034, #2584)", () => {
    it("reports the issue's reproduction as a repeated name, not as E0893", () => {
      const found = errors(
        "bitmap8 Cr { EN, Reserved[3], MODE[2], Reserved[2] }\n",
      );

      expect(found.map((e) => [e.code, e.span.line, e.span.column])).toEqual([
        ["E0953", 1, 39],
      ]);
      expect(found[0].message).toBe(
        "Bitmap 'Cr' names field 'Reserved' more than once: first at 1:17 (bits 1-3), again at 1:39 (bits 6-7)",
      );
    });

    it("reports every repeat against the first, and a one-bit field by its bit", () => {
      const found = errors(
        "scope Motor {\n    bitmap8 Flags {\n        Run,\n        Run,\n        Mode[5],\n        Run\n    }\n}\n",
      );

      expect(found.map((e) => e.message)).toEqual([
        "Bitmap 'Motor.Flags' names field 'Run' more than once: first at 3:8 (bit 0), again at 4:8 (bit 1)",
        "Bitmap 'Motor.Flags' names field 'Run' more than once: first at 3:8 (bit 0), again at 6:8 (bit 7)",
      ]);
    });

    // #2584 review: numbering is the fix for a repeated gap only. A field
    // that is not a gap wants a name of its own, not `Run1`, `Run2`.
    it("suggests numbering for a repeated gap, and a name of its own otherwise", () => {
      const found = errors(
        "bitmap8 Gap { EN, Reserved[3], MODE[2], Reserved[2] }\nbitmap8 Named { Run, Run, Mode[6] }\n",
      );

      expect(found.map((e) => e.helpText)).toEqual([
        "Give each field of a bitmap its own name (ADR-034). Number a gap that occurs more than once: Reserved1, Reserved2",
        "Give each field of a bitmap its own name (ADR-034)",
      ]);
    });

    // A gap is spelled exactly `Reserved`, so `RESERVED` and `reserved` are
    // ordinary fields: repeating one is E0953 with no numbering hint.
    it("treats a gap name in another case as an ordinary field", () => {
      const found = errors(
        "bitmap8 Upper { RESERVED[4], RESERVED[4] }\nbitmap8 Lower { reserved[4], reserved[4] }\n",
      );

      expect(found.map((e) => [e.code, e.helpText])).toEqual([
        ["E0953", "Give each field of a bitmap its own name (ADR-034)"],
        ["E0953", "Give each field of a bitmap its own name (ADR-034)"],
      ]);
    });

    // #2584 review: the suggested numbers are ones the bitmap does not
    // already use, so following the hint never makes a fresh repeat.
    it("suggests only gap numbers the bitmap does not already use", () => {
      const found = errors(
        "bitmap8 B { Reserved1[2], Reserved[2], Reserved[4] }\nbitmap8 C { Reserved2[2], Reserved[2], Reserved3[2], Reserved[2] }\n",
      );

      expect(found.map((e) => e.helpText)).toEqual([
        "Give each field of a bitmap its own name (ADR-034). Number a gap that occurs more than once: Reserved2, Reserved3",
        "Give each field of a bitmap its own name (ADR-034). Number a gap that occurs more than once: Reserved1, Reserved4",
      ]);
    });

    // #2584 review: the hint names one number per use of the gap, so a gap
    // written three times gets three names, not two.
    it("suggests one gap number per use of the name", () => {
      const found = errors(
        "bitmap8 T { Reserved[2], Reserved[2], Reserved[4] }\n",
      );

      expect(found.map((e) => e.helpText)).toEqual([
        "Give each field of a bitmap its own name (ADR-034). Number a gap that occurs more than once: Reserved1, Reserved2, Reserved3",
        "Give each field of a bitmap its own name (ADR-034). Number a gap that occurs more than once: Reserved1, Reserved2, Reserved3",
      ]);
    });

    // #2584 review: a gap is `Reserved` and digits only. A field whose name
    // merely starts with it is a field, and numbering it would rename it into
    // gap names, which #2591 makes unwritable.
    // cspell:ignore Reservedx
    it("gives a field that only starts with Reserved the plain help", () => {
      const found = errors(
        "bitmap8 A { ReservedBits[4], ReservedBits[4] }\nbitmap8 B { Reservedx[4], Reservedx[4] }\nbitmap8 C { Reserved1[4], Reserved1[4] }\n",
      );

      expect(found.map((e) => e.helpText)).toEqual([
        "Give each field of a bitmap its own name (ADR-034)",
        "Give each field of a bitmap its own name (ADR-034)",
        "Give each field of a bitmap its own name (ADR-034). Number a gap that occurs more than once: Reserved2, Reserved3",
      ]);
    });

    it("counts a repeated field's bits toward the width", () => {
      // 1 + 2 + 5 + 2 = 10: summing one field per name gave exactly 8.
      const found = errors("bitmap8 Cr { EN, Pad[2], MODE[5], Pad[2] }\n");

      expect(found.map((e) => e.code)).toEqual(["E0893", "E0953"]);
      expect(found[0].message).toBe(
        "Bitmap 'Cr' has 10 bits but bitmap8 requires exactly 8 bits",
      );
    });

    it("stays silent on numbered gaps, and on one name in two bitmaps", () => {
      expect(
        errors(
          "bitmap8 A { EN, Reserved1[3], MODE[2], Reserved2[2] }\nbitmap8 B { EN, Reserved[7] }\nbitmap8 C { EN, Reserved[7] }\n",
        ),
      ).toEqual([]);
    });

    // #2584 review: cnx identifiers are case-sensitive everywhere, so names
    // that differ only in case are different fields.
    it("compares names case-sensitively", () => {
      expect(errors("bitmap8 Cased { En, EN, Z[6] }\n")).toEqual([]);
    });
  });

  describe("E0894 -- an enum member's value is not negative (ADR-017)", () => {
    it("reports a negative member at the member, and stays silent on zero", () => {
      const found = errors("enum E {\n    ZERO <- 0,\n    NEG <- -1\n}\n");

      expect(found.map((e) => [e.code, e.span.line, e.span.column])).toEqual([
        ["E0894", 3, 4],
      ]);
      expect(found[0].message).toBe(
        "Negative values not allowed in enum (found -1 in E.NEG)",
      );
    });

    it("reports a member that counts on from a negative value", () => {
      const found = errors("enum E {\n    A <- -2,\n    B,\n    C\n}\n");

      // C counts on to 0, which is allowed.
      expect(found.map((e) => e.message)).toEqual([
        "Negative values not allowed in enum (found -2 in E.A)",
        "Negative values not allowed in enum (found -1 in E.B)",
      ]);
    });

    it("names a scope-declared enum's member by its cnx name", () => {
      const found = errors(
        "scope Motor {\n    enum EMode {\n        OFF <- -2\n    }\n}\n",
      );

      expect(found).toHaveLength(1);
      expect(found[0].message).toContain("Motor.EMode.OFF");
    });
  });

  describe('E0909-E0911 -- an enum member\'s value (ADR-017 "Member Values", #1669)', () => {
    const codes = (source: string, helpers?: Record<string, string>) =>
      errors(source, helpers).map((e) => [
        e.code,
        e.span.line,
        e.span.column,
        e.message,
      ]);

    it("reports a value with no value at the member, saying why", () => {
      expect(
        codes("mut u32 limit <- 3;\nenum E {\n    A <- limit\n}\n"),
      ).toEqual([
        [
          "E0909",
          3,
          4,
          "Enum member value must be known at compile time (E.A): 'limit' is a variable",
        ],
      ]);
    });

    it("reports a member continuing from one without a value only once", () => {
      // B is A plus one; A's own report is the cause, B's would be a consequence
      expect(
        codes("mut u32 limit <- 3;\nenum E {\n    A <- limit,\n    B\n}\n").map(
          (c) => c[1],
        ),
      ).toEqual([3]);
    });

    it("lets a member name members above it, with no cast, and not itself or below", () => {
      const found = codes(
        "enum E {\n    A <- E.B,\n    B <- 1,\n    C <- E.C,\n    D <- E.B | 2\n}\n",
      );
      expect(found.map((c) => [c[0], c[1]])).toEqual([
        ["E0909", 2],
        ["E0909", 4],
      ]);
      expect(found[0][3]).toContain("'E.B' is declared below it");
      expect(found[1][3]).toContain("'E.C' is the member itself");
    });

    it("reports arithmetic ADR-044 would clamp", () => {
      expect(codes("enum E {\n    A <- (u8)200 + (u8)100\n}\n")).toEqual([
        [
          "E0910",
          2,
          4,
          "Enum member value overflows u8 at compile time (E.A): the arithmetic would clamp or wrap (ADR-044)",
        ],
      ]);
    });

    it("reports a value outside i32, and stays silent at its maximum", () => {
      expect(
        codes(
          "enum E {\n    A <- 0x80000000\n}\nenum F {\n    MAX <- 0x7FFFFFFF\n}\n",
        ),
      ).toEqual([
        [
          "E0911",
          2,
          4,
          "Enum member value does not fit i32 (found 2147483648 in E.A)",
        ],
      ]);
    });

    it("folds a const declared in an included file", () => {
      expect(
        codes('#include "lib.cnx"\nenum E {\n    A <- BASE + 1\n}\n', {
          "lib.cnx": "u32 BASE <- 4;\n",
        }),
      ).toEqual([]);
    });
  });

  it("judges only the file being analyzed, not the files it includes", () => {
    // Each file reports its own declarations when it is analyzed. Judging an
    // included file's here as well would report its error once per includer,
    // at the wrong file.
    const found = errors('#include "lib.cnx"\n\nbitmap8 Ok {\n    a[8]\n}\n', {
      "lib.cnx": "bitmap8 Bad {\n    a\n}\n\nenum ELib {\n    X <- -1\n}\n",
    });

    expect(found).toEqual([]);
  });

  it("reports in source order, whatever order the declarations were registered in", () => {
    const found = errors(
      "enum E {\n    N <- -1\n}\n\nbitmap8 B {\n    a\n}\n\nenum F {\n    M <- -1\n}\n",
    );

    expect(found.map((e) => e.span.line)).toEqual([2, 5, 10]);
  });
});
