import { describe, expect, it } from "vitest";

import OverflowModifierAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/OverflowModifierAnalyzer";
import testAnalysisContextFor from "./testAnalysisContextFor";

/** The analyzer's findings on `source`, declared and resolved as 1.3/1.4 do */
const errors = (source: string) => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
  });
  return new OverflowModifierAnalyzer(context).analyze(syntax);
};

/** Each finding as `line:column`, the code checked once for all */
const positions = (source: string) => {
  const found = errors(source);
  expect(found.every((e) => e.code === "E0955")).toBe(true);
  return found.map((e) => `${e.span.line}:${e.span.column}`);
};

describe("OverflowModifierAnalyzer", () => {
  describe("E0955 -- a modifier on a type that is not an integer (#1988)", () => {
    it("rejects each kind that is not an integer", () => {
      const source = [
        "enum Mode { A, B }",
        "bitmap8 Flags { LO[4], HI[4] }",
        "struct Point { u8 x; }",
        "mut wrap bool flag <- false;",
        "mut clamp f32 level <- 0.0;",
        "mut wrap f64 ratio <- 0.0;",
        "mut wrap Mode mode <- Mode.A;",
        "mut clamp Flags flags <- 0;",
        "mut wrap Point point <- {x: 1};",
        'mut wrap string<8> name <- "hi";',
      ].join("\n");
      expect(positions(source)).toEqual([
        "4:9",
        "5:10",
        "6:9",
        "7:9",
        "8:10",
        "9:9",
        "10:9",
      ]);
    });

    it("reads every position a modifier is written in", () => {
      const source = [
        "struct Reading { wrap bool valid; }",
        "wrap void reset() { }",
        "clamp f32 gain() { return 1.0; }",
        "void main() {",
        "    f32 raw <- 2.5;",
        "    mut clamp bool seen <- false;",
        "    f32 scaled <- (wrap f32)raw;",
        "    for (mut wrap bool done <- false; done = false; done <- true) { }",
        "}",
        "scope Sensor {",
        "    wrap bool ready <- false;",
        "    public void poll() { clamp f64 last <- 0.0; }",
        "}",
      ].join("\n");
      expect(positions(source)).toEqual([
        "1:22",
        "2:5",
        "3:6",
        "6:14",
        "7:24",
        "8:18",
        "11:9",
        "12:31",
      ]);
    });

    it("names the modifier and the written type", () => {
      const [found] = errors("mut wrap bool flag <- false;");
      expect(found.message).toBe(
        "'wrap' cannot stand on 'bool', which is not an integer type",
      );
      expect(found.helpText).toContain("ADR-044");
    });

    it("accepts every integer type, an array of one and an integer cast", () => {
      // The negative control: an analyzer that rejected every modifier
      // would pass the cases above.
      const source = [
        "mut clamp u8 a <- 0;",
        "mut wrap u16 b <- 0;",
        "mut clamp u32 c <- 0;",
        "mut wrap u64 d <- 0;",
        "mut clamp i8 e <- 0;",
        "mut wrap i16 f <- 0;",
        "mut clamp i32 g <- 0;",
        "mut wrap i64 h <- 0;",
        "mut wrap u8[4] buffer <- [0*];",
        "struct Counter { wrap u8 count; }",
        "wrap u32 next(u32 x) { return (clamp u16)x; }",
        "void main() {",
        "    for (mut wrap u8 i <- 0; i < 4; i +<- 1) { }",
        "}",
      ].join("\n");
      expect(errors(source)).toEqual([]);
    });

    it("accepts a declaration with no modifier on any type", () => {
      expect(errors("mut bool flag <- false;\nmut f32 level <- 0.0;")).toEqual(
        [],
      );
    });

    it("rejects the element type of an array that is not an integer", () => {
      expect(positions("mut wrap bool[2] flags <- [false*];")).toEqual(["1:9"]);
    });
  });

  describe("E0954 -- bounds that are not valid on their type (#2602)", () => {
    /** Each finding as `code line:column: message`, in order */
    const found = (source: string) =>
      errors(source).map(
        (e) => `${e.code} ${e.span.line}:${e.span.column}: ${e.message}`,
      );

    it("names each cause: low above high, outside the type, its whole range", () => {
      const source = [
        "mut clamp(10, 5) u8 backwards <- 7;",
        "mut clamp(0, 300) u8 tooWide <- 0;",
        "mut wrap(-129, 0) i8 tooLow <- 0;",
        "mut clamp(0, 255) u8 sameAsBare <- 0;",
        "mut wrap(-32768, 32767) i16 signedWhole <- 0;",
      ].join("\n");
      expect(found(source)).toEqual([
        "E0954 1:9: 'clamp(10, 5)' on 'u8' has invalid bounds: the low bound, 10, is above the high bound, 5",
        "E0954 2:9: 'clamp(0, 300)' on 'u8' has invalid bounds: 300 does not fit 'u8', which holds 0 to 255",
        "E0954 3:8: 'wrap(-129, 0)' on 'i8' has invalid bounds: -129 does not fit 'i8', which holds -128 to 127",
        "E0954 4:9: 'clamp(0, 255)' on 'u8' has invalid bounds: 0 to 255 is the whole range of 'u8'",
        "E0954 5:8: 'wrap(-32768, 32767)' on 'i16' has invalid bounds: -32768 to 32767 is the whole range of 'i16'",
      ]);
    });

    it("accepts bounds inside the type, equal bounds and a folded constant", () => {
      const source = [
        "u8 COUNT <- 20;",
        "mut clamp(0, COUNT - 1) u8 channel <- 0;",
        "mut clamp(5, 5) u8 single <- 5;",
        "mut wrap(-100, 100) i8 signed <- 0;",
        "mut clamp(0, 254) u8 oneShort <- 0;",
        "mut clamp(1, 0xFFFFFFFFFFFFFFFF) u64 wide <- 1;",
      ].join("\n");
      expect(errors(source)).toEqual([]);
    });

    it("reads a cast's and a parameter's bounds as 1.4 settled them", () => {
      const source = [
        "u8 TOP <- 9;",
        "u16 BIG <- 900;",
        "u8 pick(clamp(TOP, 1) u8 step) {",
        "    return (wrap(0, BIG) u8)step;",
        "}",
      ].join("\n");
      expect(found(source)).toEqual([
        "E0954 3:13: 'clamp(TOP, 1)' on 'u8' has invalid bounds: the low bound, 9, is above the high bound, 1",
        "E0954 4:16: 'wrap(0, BIG)' on 'u8' has invalid bounds: 900 does not fit 'u8', which holds 0 to 255",
      ]);
    });

    it("rejects a bound whose arithmetic overflows, as a dimension's (E0910)", () => {
      // TOP is a u8, so TOP * 100 overflows it, as an array dimension would
      expect(
        found("u8 TOP <- 9;\nmut wrap(0, TOP * 100) u16 wide <- 0;"),
      ).toEqual([
        "E0910 2:12: The bound 'TOP * 100' of a 'wrap' overflows u8 at compile time: the arithmetic would clamp or wrap (ADR-044)",
      ]);
    });

    it("is about the declaration of a constant a bound reads", () => {
      const [error] = errors("u8 TOP <- 9;\nmut clamp(TOP, 1) u8 level <- 1;");
      expect(error.code).toBe("E0954");
      expect(error.declaredAt?.line).toBe(1);
      expect(error.aboutItsPosition).toBeUndefined();
    });

    it("is about the bounds where they are written", () => {
      const [error] = errors("mut clamp(9, 1) u8 level <- 1;");
      expect(error.aboutItsPosition).toBe(true);
      expect(error.declaredAt).toBeUndefined();
    });
  });

  describe("E0955 -- a bound that is not fixed at compile time (#2602)", () => {
    it("says why each bound has no value, and checks no further", () => {
      const source = [
        "mut u8 limit <- 9;",
        "u8 top() { return 7; }",
        "mut clamp(0, limit) u8 index <- 0;",
        "u8 cap(u8 n) {",
        "    clamp(n, 300) u8 byParameter <- 0;",
        "    clamp(0, top()) u8 byCall <- 0;",
        "    return byParameter + byCall;",
        "}",
      ].join("\n");
      expect(errors(source).map((e) => `${e.code} ${e.message}`)).toEqual([
        "E0955 the bound 'limit' of a 'clamp' is not a value fixed at compile time: 'limit' is a variable",
        "E0955 the bound 'n' of a 'clamp' is not a value fixed at compile time: 'n' is a parameter",
        "E0955 the bound 'top()' of a 'clamp' is not a value fixed at compile time: 'top()' is a function call",
      ]);
    });

    it("leaves a bound whose reason is another code's to that code", () => {
      // An undeclared name is E0427's, which reports it once
      expect(errors("mut clamp(0, NOWHERE) u8 index <- 0;")).toEqual([]);
    });

    it("reports a bounded modifier on a type that is not an integer for the type alone", () => {
      expect(
        errors("clamp(0.0, 1.0) f32 gain <- 0.5;").map((e) => e.message),
      ).toEqual([
        "'clamp' cannot stand on 'f32', which is not an integer type",
      ]);
    });
  });

  describe("E0955 -- what the error is about", () => {
    it("is about the declaration of a named type", () => {
      const [found] = errors(
        ["enum Mode { A, B }", "mut wrap Mode mode <- Mode.A;"].join("\n"),
      );
      expect(found.declaredAt?.line).toBe(1);
      expect(found.aboutItsPosition).toBeUndefined();
    });

    it("is about its own position for a type cnx names itself", () => {
      const [found] = errors("mut wrap bool flag <- false;");
      expect(found.declaredAt).toBeUndefined();
      expect(found.aboutItsPosition).toBe(true);
    });

    // #2726 review: the declaration is found by the name the written type
    // resolves to, not by its typing, which has none for an ADR-029 callback
    it("is about the declaration of a callback type one include away", () => {
      const { syntax, context } = testAnalysisContextFor(
        [
          '#include "lib.cnx"',
          "void tick() { }",
          "mut wrap Handler handler <- tick;",
          "mut wrap Mode mode <- Mode.A;",
        ].join("\n"),
        {
          cppMode: false,
          helpers: { "lib.cnx": "void Handler() { }\nenum Mode { A, B }" },
        },
      );
      const found = new OverflowModifierAnalyzer(context).analyze(syntax);
      expect(
        found.map((error) => [
          error.declaredAt?.sourcePath.endsWith("lib.cnx"),
          error.declaredAt?.line,
          error.aboutItsPosition,
        ]),
      ).toEqual([
        [true, 1, undefined],
        [true, 2, undefined],
      ]);
    });
  });
});
