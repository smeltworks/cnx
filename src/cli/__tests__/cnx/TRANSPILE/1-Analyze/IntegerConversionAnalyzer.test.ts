import { describe, expect, it } from "vitest";

import IntegerConversionAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/IntegerConversionAnalyzer";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import testAnalysisContextFor from "./testAnalysisContextFor";

/**
 * #1322. ADR-024's values known at compile time -- E0868 (a literal out of
 * range) and E0910 (a fold that overflows). E0869, narrowing or sign change,
 * moved to the one type-assignment check with its tests (#1498).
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

  describe("E0868, E0910 -- a literal operand must fit its target", () => {
    it("rejects a literal operand that does not fit the target", () => {
      expect(
        errors(inMain("    mut u8 x <- 0;\n    x +<- 300;")).map((e) => e.code),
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
      expect(errors(inMain("    mut u8 x <- 0;\n    x %<- 300;"))).toEqual([]);
      expect(errors(inMain("    mut i16 x <- 0;\n    x ^<- 0xAAAA;"))).toEqual(
        [],
      );
      expect(errors(inMain("    mut u8 x <- 0;\n    x +<- 255;"))).toEqual([]);
    });
  });

  // A `for` header's declaration is a declaration (#1760 second review)
  // ADR-044: no unsigned type holds the divisor or the quotient
  describe("E0868 -- a negative divisor of an unsigned division", () => {
    const messagesOf = (body: string): string[] =>
      errors(inMain(body)).map((error) => error.message);

    it.each([
      ["mut u32 m <- 9; u32 x <- m / -3;", "u32"],
      ["bool x <- byte % -3 = 1;", "u8"],
      ["mut u32 m <- 9; u32 x <- m / (1 - 4);", "u32"],
      ["mut u32 x <- 9; x /<- -3;", "u32"],
      ["mut u32 x <- 9; bool d <- safe_div(x, wide, -3, 1);", "u32"],
      ["mut u32 x <- 9; bool d <- safe_mod(x, wide, -3, 1);", "u32"],
    ])("rejects it once: %s", (body, type) => {
      expect(messagesOf(body)).toEqual([
        `Negative divisor -3 in a division of ${type} values`,
      ]);
    });

    it.each([
      "i32 x <- neg / -3;",
      "u8 x <- byte / 300;",
      "i32 x <- 7 / -3;",
      "f32 x <- 2.0 / -3.0;",
      "mut i32 x <- 9; bool d <- safe_div(x, neg, -3, 1);",
      "i32 x <- (i32)byte[0, 8] % -3;",
    ])("accepts a signed, floating or positive one: %s", (body) => {
      expect(messagesOf(body)).toEqual([]);
    });

    it("says of a u64 that no signed type holds each value", () => {
      const [error] = errors(inMain("u64 huge <- 9; bool x <- huge / -3 = 1;"));
      expect(error.helpText).toContain("No signed type holds every u64 value");
    });

    it.each(["m * -3", "m / 3 * -3"])(
      "is about a divisor, not the factor of %s",
      (value) => {
        const messages = messagesOf(`mut u32 m <- 9; u32 x <- ${value};`);
        expect(messages).toHaveLength(1);
        expect(messages[0]).not.toContain("divisor");
      },
    );

    // Two rules, two errors: the divisor, and a known quotient no u32 holds
    it("is E0910 as well where the quotient is known", () => {
      expect(
        errors(inMain("u32 x <- wide / -3;")).map((error) => error.code),
      ).toEqual(expect.arrayContaining(["E0868", "E0910"]));
      expect(errors(inMain("u32 x <- wide / -3;"))).toHaveLength(2);
    });

    it.each([
      ["byte", "i16 dividend <- value[0, 8];"],
      ["wide", "i64 dividend <- value[0, 32];"],
    ])("names a signed type that holds each value of %s", (name, form) => {
      const [error] = errors(
        inMain(`u64 huge <- 9; bool x <- ${name} / -3 = 1;`),
      );
      expect(error.helpText).toContain(form);
    });
  });

  describe("a for header's declaration", () => {
    it.each([["E0868", "    for (u8 j <- 300; j < 10; j +<- 1) {\n    }"]])(
      "reports %s",
      (code, line) => {
        expect(errors(inMain(line)).map((error) => error.code)).toEqual([code]);
      },
    );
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

  // Into an integer, E0945 is the one type-assignment check's (#1498)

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
