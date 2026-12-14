import { describe, expect, it } from "vitest";

import IntegerConversionAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/IntegerConversionAnalyzer";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import testAnalysisContextFor from "./testAnalysisContextFor";

/**
 * #1322. ADR-024's integer conversions -- E0868 (a literal out of range) and
 * E0869 (narrowing or sign change) -- replacing six rules and two rethrow
 * wrappers spread across `TypeResolver`, `TypeValidator`, `CodeGenerator` and
 * two helpers. One rule, three spellings, one analyzer.
 */
/**
 * A struct field's type comes from the per-file symbol view, which 1.3 and 1.4
 * build from the struct the source declares. Without it the analyzer cannot
 * type `p.col` and stays silent, which looks exactly like the rule not firing.
 */
const errors = (source: string) => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
  });
  return new IntegerConversionAnalyzer(context).analyze(
    syntax,
    ValuePositions.of(syntax, context),
  );
};

const inMain = (body: string): string =>
  `u32 wide <- 1000;\ni32 neg <- -5;\nu8 byte <- 7;\nu32 main() {\n${body}\n    return 0;\n}`;

describe("IntegerConversionAnalyzer", () => {
  describe("E0868 -- a literal must fit", () => {
    it("rejects a value past the unsigned bound, with a real position", () => {
      const found = errors(inMain("    u8 x <- 256;"));
      expect(found).toHaveLength(1);
      expect(found[0].code).toBe("E0868");
      expect(found[0].span.line).toBe(5);
      expect(found[0].span.column).toBeGreaterThan(0);
    });

    it("accepts the bound itself, in every base", () => {
      expect(
        errors(
          inMain(
            "    u8 a <- 255;\n    u8 b <- 0xFF;\n    u8 c <- 0b11111111;",
          ),
        ),
      ).toEqual([]);
    });

    it("rejects a negative into an unsigned type and accepts it into a signed one", () => {
      expect(errors(inMain("    u8 x <- -1;"))[0].message).toContain(
        "Negative value",
      );
      expect(errors(inMain("    i8 x <- -128;"))).toEqual([]);
      expect(errors(inMain("    i8 x <- -129;"))).toHaveLength(1);
    });

    it("checks a 64-bit bound exactly, where a double would not", () => {
      // 2^64 - 1 is past 2^53; parseInt would round it INTO range.
      expect(errors(inMain("    u64 x <- 0xFFFFFFFFFFFFFFFF;"))).toEqual([]);
      expect(errors(inMain("    u64 x <- 0x10000000000000000;"))).toHaveLength(
        1,
      );
    });

    it("checks a literal assigned through an assignment statement too", () => {
      expect(errors(inMain("    u8 x <- 0;\n    x <- 300;"))).toHaveLength(1);
    });
  });

  describe("E0869 -- no implicit narrowing or sign change", () => {
    it("rejects narrowing in a declaration, an assignment and a cast", () => {
      expect(errors(inMain("    u8 x <- wide;"))[0].message).toContain(
        "narrowing",
      );
      expect(
        errors(inMain("    u8 x <- 0;\n    x <- wide;"))[0].message,
      ).toContain("assign u32 to u8");
      expect(errors(inMain("    u8 x <- (u8)wide;"))[0].message).toContain(
        "cast u32 to u8",
      );
    });

    it("rejects a sign change and accepts a widening", () => {
      expect(errors(inMain("    u32 x <- neg;"))[0].message).toContain(
        "sign change",
      );
      expect(errors(inMain("    u32 x <- byte;"))).toEqual([]);
      // The help never extracts more bits than the source has
      expect(errors(inMain("    i16 x <- byte;"))[0].helpText).toContain(
        "value[0, 8]",
      );
      expect(errors(inMain("    i16 x <- byte[0, 8];"))).toEqual([]);
      expect(errors(inMain("    u32 x <- (u32)byte;"))).toEqual([]);
    });

    // ADR-072 ruling 17: a bitmap field holds its own width, not the u8's
    it("judges a bitmap field write against the field's width", () => {
      const field = (body: string): string =>
        `bitmap16 F { Mode[3], Wide[8], Flag, Rest[4] }\nmut F f <- 0;\nu8 FITS <- 7;\n${inMain(body)}`;
      const found = errors(
        field(
          "    f.Mode <- byte;\n    f.Mode <- neg;\n    f.Mode <- FITS;\n    f.Wide <- wide;",
        ),
      );
      expect(found.map((e) => e.message)).toEqual([
        "Cannot assign u8 to a 3-bit field (narrowing)",
        "Cannot assign i32 to a 3-bit field (narrowing)",
        "Cannot assign u8 to a 3-bit field (narrowing)",
        "Cannot assign u32 to u8 (narrowing)",
      ]);
      expect(found[0].helpText).toContain("[0, 3]");
      expect(
        errors(
          field(
            "    f.Mode <- byte[0, 3];\n    f.Mode <- 7;\n    f.Wide <- byte;\n    f.Rest <- f.Mode;\n    i8 x <- wide[0, 8];",
          ),
        ),
      ).toEqual([]);
      expect(
        errors(field("    f.Mode <- f.Rest;\n    f.Mode <- byte[0, 4];")).map(
          (e) => e.message,
        ),
      ).toEqual([
        "Cannot assign a 4-bit field to a 3-bit field (narrowing)",
        "Cannot assign a 4-bit extraction to a 3-bit field (narrowing)",
      ]);
      expect(errors(field("    i8 x <- f.Mode;"))[0].helpText).toContain(
        "value[0, 3]",
      );
      // An extraction already names its bits: the help narrows it, rather
      // than subscripting it again (E0856)
      expect(errors(field("    f.Mode <- byte[0, 4];"))[0].helpText).toBe(
        "Extract no more bits than the target holds: [start, 3]",
      );
    });

    it("accepts a bit extraction -- the explicit reinterpret the message asks for", () => {
      // Typing `wide[0, 8]` would make the sanctioned form fail the very check
      // it exists to satisfy.
      expect(errors(inMain("    u8 x <- wide[0, 8];"))).toEqual([]);
      expect(errors(inMain("    u8 x <- (u8)wide[0, 8];"))).toEqual([]);
    });

    it("rejects a literal operand that does not fit the target", () => {
      expect(
        errors(inMain("    u8 x <- 0;\n    x +<- 300;")).map((e) => e.code),
      ).toEqual(["E0868"]);
      expect(
        errors(
          "u8 f(u8 p) {\n    return p + 300;\n}\nu32 main() { return 0; }",
        ).map((e) => e.code),
      ).toEqual(["E0868"]);
      // `byte` is known (7), so the sum folds and overflows u8: E0910 (#1618)
      expect(
        errors(inMain("    u8 x <- byte + 300;")).map((e) => e.code),
      ).toEqual(["E0910"]);
      expect(errors(inMain("    u8 x <- byte + 248;"))).toEqual([]);
      expect(
        errors(
          "u8 f(u8 p) {\n    return p + 255;\n}\nu32 main() { return 0; }",
        ),
      ).toEqual([]);
      expect(
        errors(
          "u8 f(u8 p) {\n    return p | 0x100;\n}\nu32 main() { return 0; }",
        ).map((e) => e.code),
      ).toEqual(["E0868"]);
      expect(
        errors(inMain("    u8 x <- byte | 0x100;")).map((e) => e.code),
      ).toEqual(["E0910"]);
      expect(errors(inMain("    u8 x <- byte / 300;"))).toEqual([]);
      expect(errors(inMain("    u8 x <- byte & 0x1FF;"))).toEqual([]);
      expect(errors(inMain("    u8 x <- 0;\n    x %<- 300;"))).toEqual([]);
      expect(errors(inMain("    i16 x <- 0;\n    x ^<- 0xAAAA;"))).toEqual([]);
      expect(errors(inMain("    u8 x <- 0;\n    x +<- 255;"))).toEqual([]);
    });

    it("checks a compound operator as its target and value combined", () => {
      const found = errors(inMain("    u8 x <- 0;\n    x +<- wide;"));
      expect(found.map((e) => e.code)).toEqual(["E0869"]);
      expect(found[0].helpText).toContain("[0, 8]");
      expect(errors(inMain("    u8 x <- 0;\n    x +<- wide[0, 8];"))).toEqual(
        [],
      );
    });

    it("skips a slice target, which ADR-007 governs", () => {
      expect(errors(inMain("    u8[16] buf;\n    buf[0, 4] <- wide;"))).toEqual(
        [],
      );
    });
  });

  describe("what is typed, and what codegen never typed", () => {
    it("types a composite in a declaration: first operand's category, widest width", () => {
      expect(errors(inMain("    u8 x <- wide + 1;"))).toHaveLength(1);
      expect(errors(inMain("    u32 x <- byte + 1;"))).toEqual([]);
    });

    it("types a composite through an assignment too -- the divergence closed", () => {
      // Codegen never typed a composite on this path, and #1322 reproduced
      // that rather than closing it. Ruled a bug: the same operands convert the
      // same way whichever side of a declaration they land on.
      expect(
        errors(inMain("    u8[4] cells;\n    cells[0] <- wide + 1;")),
      ).toHaveLength(1);
    });

    it("does not type a composite with a float literal as an integer (#1668)", () => {
      // 2.2 types a float literal operand as floating, so this composite is not
      // an integer composite and is no integer narrowing. 2.1 reads the literal
      // the same way; skipping it read `wide * 2.5` as a u32 and reported a u32
      // narrowing. E0810 rejects the mix itself -- this is the passes agreeing.
      // The composite is floating, so storing it in a u8 is E0891 (#1800):
      // a float reaches an integer only through a cast.
      expect(
        errors(inMain("    u8 x <- wide * 2.5;")).map((error) => error.code),
      ).toEqual(["E0891"]);
      // CONTROL: an integer literal is contextually typed and still narrows.
      expect(errors(inMain("    u8 x <- wide * 2;"))).toHaveLength(1);
    });

    it("leaves a ternary untyped: literal branches have no declared type", () => {
      expect(errors(inMain("    i32 s <- (wide > 0) ? 1 : -1;"))).toEqual([]);
    });

    it("checks an assignment against the type the value lands in, not the root's", () => {
      // Codegen looked up `arr` / `p` and skipped anything whose declared base
      // type was not an integer, so a struct root was never checked at all and
      // `p.col <- wide` emitted a silent truncation. Ruled a bug and closed.
      expect(
        errors(inMain("    u8[4] arr;\n    arr[0] <- wide;")),
      ).toHaveLength(1);
      expect(
        errors(
          "struct P { u8 col; u32 data; }\nu32 wide <- 9;\nu32 main() {\n    P p;\n    p.col <- wide;\n    return 0;\n}",
        ),
      ).toHaveLength(1);
      // CONTROL: the same chain into a field wide enough for the value.
      expect(
        errors(
          "struct P { u8 col; u32 data; }\nu32 wide <- 9;\nu32 main() {\n    mut P p;\n    p.data <- wide + 1;\n    return 0;\n}",
        ),
      ).toEqual([]);
    });

    it("resolves `this.` inside a scope -- the hole this closes", () => {
      const found = errors(
        "scope S {\n    u32 wide <- 1000;\n    u8 narrow <- this.wide;\n}",
      );
      expect(found).toHaveLength(1);
      expect(found[0].span.line).toBe(3);
    });
  });

  // #1800, owner ruling 2026-09-28: "this should be a compiler error with an
  // explicit cast". The implicit form was emitted as C's conversion, which is
  // undefined for NaN and past the target's range; the cast saturates.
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
        ["E0923", 10, 9],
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

  describe("E0891 -- a float reaches an integer only through a cast", () => {
    const withFloat = (line: string): string =>
      `f32 read() {\n    return 1.5;\n}\n${inMain(`    f32 k <- 2.5;\n    bool c <- true;\n${line}`)}`;
    const codes = (line: string): string[] =>
      errors(withFloat(line)).map((error) => error.code);

    it.each([
      ["a float variable", "    u32 b <- k;"],
      ["a floating composite", "    u32 b <- k + 1.0;"],
      ["a floating ternary", "    u32 b <- (c = true) ? k : 1.0;"],
      ["a call returning a float", "    u32 b <- read();"],
      ["a float literal", "    u32 b <- 3.5;"],
      ["an assignment", "    u32 b <- 0;\n    b <- k;"],
    ])("rejects %s", (_label, line) => {
      expect(codes(line)).toEqual(["E0891"]);
    });

    it("names the floating type and the cast to write", () => {
      const [found] = errors(withFloat("    i16 b <- k;"));
      expect(found.message).toBe(
        "Implicit conversion from floating f32 to integer i16",
      );
      expect(found.helpText).toContain("(i16)value");
    });

    it.each([
      ["the explicit cast", "    u32 b <- (u32)k;"],
      ["a float's bit range (ADR-007)", "    u32 b <- k[0, 32];"],
      ["an integer", "    u32 b <- byte;"],
      ["an integer into a float", "    f32 f <- byte;"],
    ])("accepts %s", (_label, line) => {
      expect(codes(line)).toEqual([]);
    });

    // #1760 second review, owner ruling "all positions now": every position
    // a value lands in, not only a declaration or an assignment
    const positioned = (body: string): string[] =>
      errors(
        [
          "struct Pair {\n    u32 a;\n    f32 b;\n}",
          "void take(u32 n) {\n}",
          "void takeFloat(f32 x) {\n}",
          "u32 give(f32 x) {\n" + body + "\n}",
        ].join("\n"),
      ).map((error) => error.code);

    it.each([
      ["an argument", "    take(x);\n    return 0;"],
      ["a return value", "    return x;"],
      ["a struct field", "    Pair p <- { a: x, b: x };\n    return 0;"],
      ["an array element", "    u32[2] l <- [x, 1];\n    return 0;"],
      ["an array fill", "    u32[2] l <- [x*];\n    return 0;"],
      ["a nested element", "    u32[1][2] l <- [[x, 1]];\n    return 0;"],
    ])("rejects a float as %s", (_label, body) => {
      expect(positioned(body)).toEqual(["E0891"]);
    });

    it.each([
      ["a cast argument", "    take((u32)x);\n    return 0;"],
      ["a float parameter", "    takeFloat(x);\n    return 0;"],
      ["a cast return", "    return (u32)x;"],
      ["a cast field", "    Pair p <- { a: (u32)x, b: x };\n    return 0;"],
      ["an integer element", "    u32[2] l <- [(u32)x, 1];\n    return 0;"],
    ])("accepts %s", (_label, body) => {
      expect(positioned(body)).toEqual([]);
    });

    // A `for` header's declaration is a declaration (#1760 second review)
    it.each([
      ["E0891", "    for (u32 i <- k; i < 10; i +<- 1) {\n    }"],
      ["E0868", "    for (u8 j <- 300; j < 10; j +<- 1) {\n    }"],
      ["E0869", "    for (u8 q <- wide; q < 10; q +<- 1) {\n    }"],
    ])("reports %s in a for header", (code, line) => {
      expect(codes(line)).toEqual([code]);
    });
  });
});

// #1991: the rule reads 1.2's syntax, so how a value is written and which
// shapes it skips are asserted directly.
describe("IntegerConversionAnalyzer -- on 1.2's syntax", () => {
  it("reads a literal spelled with spaces, as the parse tree's text did", () => {
    const found = errors("void f() {\n    u8 x <- - 5;\n}");
    expect(found.map((e) => e.code)).toEqual(["E0868"]);
    expect(found[0].message).toContain("-5");
  });

  it("checks each arm of a ternary against the target", () => {
    const found = errors(
      "u16 a;\nu16 b;\nvoid f(bool c) {\n    u8 x <- (c) ? a : b;\n}",
    );
    expect(found.map((e) => e.code)).toEqual(["E0869", "E0869"]);
    expect(
      errors(
        "u16 a;\nu16 b;\nvoid f(bool c) {\n    u8 x <- (c) ? a[0, 8] : b[0, 8];\n}",
      ),
    ).toEqual([]);
  });

  describe("E0928 -- a string<N>'s characters take a character, a string or an integer (#1748, #2385)", () => {
    const inF = (body: string): string =>
      `mut string<8> s;\nstring<8> t <- "QRS";\nmut u8 n <- 66;\nmut f32 x <- 1.5;\nvoid f() {\n${body}\n}`;
    const codesOf = (body: string): string[] =>
      errors(inF(body)).map((e) => e.code);

    it("rejects a bool and a float written into one character or a range", () => {
      expect(
        codesOf(
          "    s[2] <- true;\n    s[3] <- x;\n    s[0, 2] <- true;\n    s[4, 1] <- x;",
        ),
      ).toEqual(["E0928", "E0928", "E0928", "E0928"]);
    });

    it("accepts an integer, split into bytes as a slice's is (#2385)", () => {
      expect(
        codesOf("    s[0] <- 65;\n    s[1] <- n;\n    s[2] <- n + n;"),
      ).toEqual([]);
    });

    it("names the value, at the value's position", () => {
      const [found] = errors(inF("    s[0] <- true;"));
      expect(found.message).toBe(
        "A value that is not a character, a string or an integer cannot be written into a string's characters: 'true'",
      );
      expect(found.span.line).toBe(6);
    });

    it("accepts a character, another string's character, and a string", () => {
      expect(
        codesOf(
          "    s[0] <- 'a';\n    s[1] <- t[0];\n    s[2] <- \"x\";\n    s[3] <- (n > 0) ? 'a' : 'b';",
        ),
      ).toEqual([]);
    });

    it("accepts MISRA's exempt character + integer pair, a character (#2375)", () => {
      expect(codesOf("    s[0] <- 'a' + n;\n    s[1] <- n + 'a';")).toEqual([]);
    });

    it("leaves a compound assignment and a whole-string write to other rules", () => {
      expect(codesOf("    s[0] +<- 1;")).not.toContain("E0928");
      expect(codesOf('    s <- "abc";')).toEqual([]);
    });
  });

  describe("E0945 -- a value keeps its essential type category (#2372)", () => {
    const declarations =
      "enum Color { RED, GREEN }\nmut Color color;\nmut bool flag;\n";
    const category = (body: string) =>
      errors(declarations + inMain(body)).filter((e) => e.code === "E0945");

    it("rejects a bool, character or enum into an integer, with its help", () => {
      const found = category(
        "    u8 a <- flag;\n    u8 b <- 'a';\n    u8 c <- color;",
      );
      expect(found.map((e) => e.message)).toEqual([
        "Cannot assign a bool value to u8 (MISRA C:2012 Rule 10.3): 'flag'",
        "Cannot assign a character value to u8 (MISRA C:2012 Rule 10.3): ''a''",
        "Cannot assign an enum value to u8 (MISRA C:2012 Rule 10.3): 'color'",
      ]);
      expect(found[0].helpText).toContain("(value = true) ? 1 : 0");
      expect(found[1].helpText).toContain("(u8)value");
      expect(found[2].helpText).toContain("(u8)value");
    });

    it("accepts each conversion written, and a bit extraction", () => {
      expect(
        category(
          "    u8 a <- (u8)'a';\n    u8 b <- (u8)color;\n    u8 c <- (flag = true) ? 1 : 0;\n    u8 d <- wide[0, 8];",
        ),
      ).toEqual([]);
    });

    it("rejects a number into a bool, a literal past parentheses or folded", () => {
      const found = category(
        "    bool a <- 1;\n    bool b <- (1);\n    bool c <- 1 + 1;\n    bool d <- wide;\n    bool e <- 'y';",
      );
      expect(found.map((e) => e.message)).toEqual([
        "Cannot assign an integer literal value to bool (MISRA C:2012 Rule 10.3): '1'",
        "Cannot assign an integer literal value to bool (MISRA C:2012 Rule 10.3): '1'",
        "Cannot assign an integer literal value to bool (MISRA C:2012 Rule 10.3): '1 + 1'",
        "Cannot assign an unsigned integer value to bool (MISRA C:2012 Rule 10.3): 'wide'",
        "Cannot assign a character value to bool (MISRA C:2012 Rule 10.3): ''y''",
      ]);
      expect(found[0].helpText).toContain("value != 0");
    });

    it("judges each ternary arm into a bool on its own", () => {
      expect(
        category("    bool a <- (wide = 1) ? true : 0;").map((e) => e.message),
      ).toEqual([
        "Cannot assign an integer literal value to bool (MISRA C:2012 Rule 10.3): '0'",
      ]);
    });

    it("accepts a bool, a comparison and a bit extraction into a bool", () => {
      expect(
        category(
          "    bool a <- ((true));\n    bool b <- wide != 0;\n    bool c <- flag;\n    bool d <- wide[0, 1];",
        ),
      ).toEqual([]);
    });
  });

  describe("a struct initializer's field is declared by the struct it builds", () => {
    // Devin, #2746: the assignment target's type is a C name already, which
    // resolving its spelling again inside `scope S` took for S's own `Point`
    const source = [
      "struct Point {",
      "    u8 x;",
      "}",
      "mut Point shared;",
      "scope S {",
      "    struct Point {",
      "        u32 x;",
      "    }",
      "    public void t() {",
      "        global.shared <- { x: 300 };",
      "        Point own <- { x: 70000 };",
      "    }",
      "}",
    ].join("\n");

    it("names the struct the target holds, not the scope's of its name", () => {
      expect(
        errors(source).map((e) => [e.code, e.span.line, e.declaredAt?.line]),
      ).toEqual([["E0868", 10, 1]]);
    });
  });
});
