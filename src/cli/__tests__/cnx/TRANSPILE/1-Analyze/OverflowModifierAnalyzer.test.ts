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
  });
});
