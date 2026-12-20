import { describe, expect, it } from "vitest";

import TypeAssignmentAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/TypeAssignmentAnalyzer";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import testAnalysisContextFor from "./testAnalysisContextFor";

/**
 * #1498: the one type-assignment check's analyzer. ADR-045's string pair -- E0914,
 * a string where a number goes, and E0923, a value that is no string where a
 * `string<N>` goes -- moved here from the integer rule with these tests.
 */
const errors = (source: string) => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
  });
  return new TypeAssignmentAnalyzer(context).analyze(
    syntax,
    ValuePositions.of(syntax, context),
  );
};

const inMain = (body: string): string =>
  `u32 wide <- 1000;\ni32 neg <- -5;\nu8 byte <- 7;\nu32 main() {\n${body}\n    return 0;\n}`;

describe("TypeAssignmentAnalyzer", () => {
  describe("E0914 -- a string lands in no scalar (#1739)", () => {
    const codes = (source: string) => errors(source).map((e) => e.code);

    it("rejects a string in an integer, a bool, an enum and a bitmap", () => {
      expect(
        codes(
          "enum EColor { RED, GREEN }\nbitmap8 Flags { a, b, c, d, e, f, g, h }\n" +
            inMain(
              '    u32 x <- "a";\n    bool b <- "b";\n    EColor c <- "RED";\n    Flags f <- "x";',
            ),
        ),
      ).toEqual(["E0914", "E0914", "E0914", "E0914"]);
    });

    it("looks through parentheses and into each ternary arm", () => {
      expect(
        codes(
          inMain('    u32 x <- ("y");\n    u32 y <- (wide = 1) ? 2 : "n";'),
        ),
      ).toEqual(["E0914", "E0914"]);
    });

    it("accepts a string into a string and a cast char into a u8", () => {
      expect(
        codes(
          inMain(
            '    string<8> s <- (wide = 1) ? "x" : "y";\n    u8 c <- (u8)\'A\';',
          ),
        ),
      ).toEqual([]);
    });

    it("rejects a string assigned, passed, returned and in a field", () => {
      const found = errors(
        "struct P {\n    u32 v;\n}\nu32 take(u32 v) {\n    return v;\n}\n" +
          'u32 give() {\n    return "r";\n}\n' +
          inMain('    wide <- "a";\n    take("b");\n    P p <- { v: "c" };'),
      );
      expect(found.map((e) => [e.code, e.span.line, e.span.column])).toEqual([
        ["E0914", 8, 11],
        ["E0914", 14, 12],
        ["E0914", 15, 9],
        ["E0914", 16, 16],
      ]);
    });
  });

  describe("E0923 -- only a string lands in a string<N> (#1634)", () => {
    const codes = (source: string) => errors(source).map((e) => e.code);

    it("rejects an integer, a literal, a float's bits, a bool, a char literal and an enum", () => {
      expect(
        codes(
          "enum EColor { RED, GREEN }\n" +
            inMain(
              "    f32 fv <- 1.5;\n    bool b <- true;\n    EColor c <- EColor.RED;\n" +
                "    string<8> s1 <- byte;\n    string<8> s2 <- 5;\n    string<8> s3 <- fv[0, 8];\n" +
                "    string<8> s4 <- b;\n    string<8> s5 <- 'A';\n    string<8> s6 <- c;",
            ),
        ),
      ).toEqual(["E0923", "E0923", "E0923", "E0923", "E0923", "E0923"]);
    });

    it("rejects a struct and an array, which no category list names (#1731 review)", () => {
      expect(
        codes(
          "struct Pt {\n    u8 x;\n}\n" +
            inMain(
              "    Pt p <- {x: 1};\n    u8[4] bytes <- [1, 2, 3, 4];\n" +
                "    string<8> s1 <- p;\n    string<8> s2 <- bytes;",
            ),
        ),
      ).toEqual(["E0923", "E0923"]);
    });

    it("rejects one assigned, passed and in a ternary arm", () => {
      const found = errors(
        "void take(string<8> v) {\n}\n" +
          inMain(
            '    mut string<8> s <- "x";\n    s <- byte;\n    take(wide);\n    s <- (wide = 1) ? "y" : byte;',
          ),
      );
      expect(found.map((e) => [e.code, e.span.line, e.span.column])).toEqual([
        ["E0923", 8, 9],
        ["E0923", 9, 9],
        // A ternary arm lands on its own: the error is at `byte`, not the ternary
        ["E0923", 10, 28],
      ]);
    });

    it("accepts every string form: a literal, a string, an element, a field, a concatenation and a substring", () => {
      expect(
        codes(
          'struct C {\n    string<8> name;\n}\nC g;\nstring<8>[2] names <- ["a", "b"];\n' +
            inMain(
              '    string<4> s <- "ab";\n    string<8> t <- s;\n    string<8> u <- names[1];\n' +
                '    string<8> v <- g.name;\n    string<8> w <- s + "c";\n    string<8> x <- s[0, 1];\n' +
                '    string<8> w2 <- s + s;\n    string<8> w3 <- "ab" + "cd";\n    string<12> w4 <- s + s + s;\n' +
                '    string<8> y <- (wide = 1) ? "y" : "n";\n    string<1> z <- s[0];\n' +
                '    mut string<8> buffer <- "";\n    u16 half <- 7;\n    buffer[0, 2] <- half;',
            ),
        ),
      ).toEqual([]);
    });
  });
});
