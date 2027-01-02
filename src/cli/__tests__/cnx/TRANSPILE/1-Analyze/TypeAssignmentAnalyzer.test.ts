import { describe, expect, it } from "vitest";

import TypeAssignmentAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/TypeAssignmentAnalyzer";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import headerTable from "./headerTable";
import testAnalysisContextFor from "./testAnalysisContextFor";
import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../cnx/PARSE/3-Declare/c/index";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import type THeaderMacro from "../../../../../cnx/types/THeaderMacro";

/**
 * #1498: the one type-assignment check's analyzer. ADR-045's string pair -- E0914,
 * a string where a number goes, and E0923, a value that is no string where a
 * `string<N>` goes -- moved here from the integer rule with these tests, and
 * so did E0891, a float where an integer goes.
 */
const errors = (source: string, macros: Record<string, THeaderMacro> = {}) => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
    macros,
  });
  const analyzer = new TypeAssignmentAnalyzer(context);
  const found = analyzer.analyze(syntax, ValuePositions.of(syntax, context));
  // E0866's are reported in the whole-array step, and asserted here too
  return [...found, ...analyzer.wholeArrayErrors()];
};

const inMain = (body: string): string =>
  `u32 wide <- 1000;\ni32 neg <- -5;\nu8 byte <- 7;\nu32 main() {\n${body}\n    return 0;\n}`;

describe("TypeAssignmentAnalyzer", () => {
  // #2372, moved from the integer rule with its tests (#1498): an integer
  // takes no Boolean, character or enum value (MISRA C:2012 Rule 10.3)
  describe("E0945 -- a value keeps its essential type category", () => {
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

    it("names a field by its bits, and casts to its integer and takes them", () => {
      const [found] = errors(
        "enum Color { RED, GREEN }\nmut Color color;\nbitmap8 Small { LOW[3], HIGH[5] }\n" +
          inMain("    mut Small s;\n    s.LOW <- color;"),
      );
      expect(found.code).toBe("E0945");
      expect(found.message).toContain("to a 3-bit field");
      expect(found.helpText).toContain("((u8)value)[0, 3]");
    });
  });

  // #2372, moved from the integer rule with its tests (#1498): a bool takes
  // only a Boolean (ADR-024), and an extraction is judged by its bits
  describe("a bool keeps its essential type category", () => {
    const declarations =
      "enum Color { RED, GREEN }\nmut Color color;\nmut bool flag;\nu8[4] table;\n";
    const bools = (body: string, macros: Record<string, THeaderMacro> = {}) =>
      errors(declarations + inMain(body), macros);
    const integerMacro = (value: number): THeaderMacro => ({
      kind: "integer",
      valueByIntBits: new Map([
        [16, value],
        [32, value],
      ]),
    });
    const ON: THeaderMacro = {
      kind: "integer",
      valueByIntBits: new Map([
        [16, 1],
        [32, 1],
      ]),
      isBoolean: true,
    };

    it("rejects a number into a bool, a literal past parentheses or folded", () => {
      const found = bools(
        "    bool a <- 1;\n    bool b <- (1);\n    bool c <- 1 + 1;\n    bool d <- wide;\n    bool e <- 'y';\n    bool f <- color;",
      );
      expect(found.map((e) => `${e.code} ${e.message}`)).toEqual([
        "E0945 Cannot assign an integer literal value to bool (MISRA C:2012 Rule 10.3): '1'",
        "E0945 Cannot assign an integer literal value to bool (MISRA C:2012 Rule 10.3): '1'",
        "E0945 Cannot assign an integer literal value to bool (MISRA C:2012 Rule 10.3): '1 + 1'",
        "E0945 Cannot assign an unsigned integer value to bool (MISRA C:2012 Rule 10.3): 'wide'",
        "E0945 Cannot assign a character value to bool (MISRA C:2012 Rule 10.3): ''y''",
        "E0945 Cannot assign an enum value to bool (MISRA C:2012 Rule 10.3): 'color'",
      ]);
      expect(found[0].helpText).toBe(
        "A number is not a bool (ADR-024); say what makes it true: value != 0",
      );
    });

    it("judges each ternary arm into a bool on its own", () => {
      expect(
        bools("    bool a <- (wide = 1) ? true : 0;").map((e) => e.message),
      ).toEqual([
        "Cannot assign an integer literal value to bool (MISRA C:2012 Rule 10.3): '0'",
      ]);
    });

    it("accepts a bool, a comparison and a one-bit extraction into a bool", () => {
      expect(
        bools(
          "    bool a <- ((true));\n    bool b <- wide != 0;\n    bool c <- flag;\n    bool d <- wide[0, 1];\n    bool e <- wide[3];",
        ),
      ).toEqual([]);
    });

    it("rejects a wider extraction into a bool as narrowing, named by its bits", () => {
      const [found, ...rest] = bools("    bool a <- wide[0, 3];");
      expect(rest).toEqual([]);
      expect(found.code).toBe("E0869");
      expect(found.message).toBe(
        "Cannot assign a 3-bit extraction to bool (narrowing)",
      );
      expect(found.helpText).toBe(
        "Extract one bit, [start, 1], or say what makes it true: value != 0",
      );
    });

    it("leaves a value written into a bit to the bit write's own check", () => {
      expect(
        bools("    mut u8 x <- 0;\n    x[3] <- 1;\n    x[0, 1] <- wide;"),
      ).toEqual([]);
    });

    it("rejects a length and an integer macro, alone or in an operation", () => {
      const found = bools(
        "    bool a <- table.type_element_count;\n    bool b <- MODE;\n    bool c <- MODE + 1;",
        { MODE: integerMacro(2) },
      );
      expect(found.map((e) => `${e.code} ${e.message}`)).toEqual([
        "E0945 Cannot assign a length value to bool (MISRA C:2012 Rule 10.3): 'table.type_element_count'",
        "E0945 Cannot assign an integer macro value to bool (MISRA C:2012 Rule 10.3): 'MODE'",
        "E0945 Cannot assign an integer macro value to bool (MISRA C:2012 Rule 10.3): 'MODE + 1'",
      ]);
    });

    it("takes a bool macro into a bool, and into no number", () => {
      expect(bools("    bool a <- ON;", { ON })).toEqual([]);
      const found = bools("    u8 a <- ON;\n    f32 b <- ON;", { ON });
      expect(found.map((e) => `${e.code} ${e.message}`)).toEqual([
        "E0945 Cannot assign a bool value to u8 (MISRA C:2012 Rule 10.3): 'ON'",
        "E0945 Cannot assign a bool value to f32 (MISRA C:2012 Rule 10.3): 'ON'",
      ]);
      expect(found[0].helpText).toContain("(value = true) ? 1 : 0");
    });

    it("converts a bitmap as its unsigned integer, and into no bool (ADR-034)", () => {
      const found = errors(
        "bitmap16 Wide { LOW[8], HIGH[8] }\n" +
          inMain(
            "    Wide w <- 3;\n    u8 a <- w;\n    i16 b <- w;\n    u32 c <- w;\n    bool d <- w;",
          ),
      );
      expect(found.map((e) => `${e.code} ${e.message}`)).toEqual([
        "E0869 Cannot assign Wide to u8 (narrowing)",
        "E0869 Cannot assign Wide to i16 (sign change)",
        "E0945 Cannot assign a bitmap value to bool (MISRA C:2012 Rule 10.3): 'w'",
      ]);
      expect(found[0].helpText).toContain("store it in u16 first");
      expect(found[2].helpText).toBe(
        "A bitmap is not a bool (ADR-034); say what makes it true: value != 0",
      );
    });

    it("takes an integer macro into a number", () => {
      expect(bools("    u8 a <- MODE;", { MODE: integerMacro(2) })).toEqual([]);
    });
  });

  // #1322, moved from the integer rule with its tests (#1498): ADR-024's
  // integer conversions, at every site a value lands and in every cast
  describe("E0869 -- an integer neither narrows nor changes sign", () => {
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

    it("reports a for header's declaration (#1760 second review)", () => {
      expect(
        errors(inMain("    for (u8 q <- wide; q < 10; q +<- 1) {\n    }")).map(
          (error) => error.code,
        ),
      ).toEqual(["E0869"]);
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
      // Storing that floating composite in a u8 is E0891 (#1800), which the
      // one type-assignment check decides (#1498).
      expect(
        errors(inMain("    u8 x <- wide * 2.5;")).map((e) => e.code),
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

  // #2498: what a C pointer points to has C's type, and so has an operation on
  // it. Each of these was an internal error or a bit of the pointer.
  describe("a value C types (#2498)", () => {
    const header = [
      "typedef const uint8_t *bytes_t;",
      "typedef struct { const char *name; const uint8_t *raw; } Frame;",
      "extern const uint8_t *line;",
      "extern const uint8_t *lines[2];",
    ].join("\n");
    const leftToC = (value: string) => {
      const { syntax, context } = testAnalysisContextFor(
        `void f(Frame held, bytes_t[2] mine) {\n    u8 x <- ${value};\n}`,
        { symbolTable: headerTable("c", header), cppMode: false },
      );
      const analyzer = new TypeAssignmentAnalyzer(context);
      const found = analyzer.analyze(
        syntax,
        ValuePositions.of(syntax, context),
      );
      analyzer.assertEveryValueTyped();
      return found;
    };

    it.each([
      "line[0]",
      "lines[1][0]",
      "mine[1][0]",
      "held.raw[1]",
      "~line[0]",
      "line[0] >> 2",
      "~(mine[1][0] >> 2)",
    ])("converts %s as C does", (value) => {
      expect(leftToC(value)).toEqual([]);
    });
  });

  // #1609: each of these was an internal error on a class cnx reads a field of
  describe("a C++ class's member cnx lists no type for (#1609)", () => {
    const header = [
      "class Base { public: unsigned inherited() const; unsigned step; };",
      "class Counter : public Base { public: unsigned count;",
      "  template <typename T> T same(T value) const; };",
      "class Plain : public Base { public: unsigned listed() const; };",
    ].join("\n");
    const leftToCpp = (value: string) => {
      const { syntax, context } = testAnalysisContextFor(
        `void f(Counter counter, Plain[2] plains) {\n    u32 x <- ${value};\n}`,
        { symbolTable: headerTable("cpp", header), cppMode: true },
      );
      const analyzer = new TypeAssignmentAnalyzer(context);
      const found = analyzer.analyze(
        syntax,
        ValuePositions.of(syntax, context),
      );
      analyzer.assertEveryValueTyped();
      return found;
    };

    it.each([
      "counter.inherited()",
      "counter.step",
      "counter.same(1)",
      "plains[1].inherited()",
      "plains[1].step",
    ])("converts %s as C++ does", (value) => {
      expect(leftToCpp(value)).toEqual([]);
    });
  });

  // #1800, owner ruling 2026-09-28: "this should be a compiler error with an
  // explicit cast". The implicit form was emitted as C's conversion, which is
  // undefined for NaN and past the target's range; the cast saturates.
  describe("E0891 -- a float reaches an integer only through a cast", () => {
    const withFloat = (line: string): string =>
      `f32 read() {\n    return 1.5;\n}\n${inMain(`    f32 k <- 2.5;\n    bool c <- true;\n${line}`)}`;
    const codes = (line: string): string[] =>
      errors(withFloat(line)).map((error) => error.code);

    it.each([
      ["a float variable", "    u32 b <- k;"],
      ["a floating composite", "    u32 b <- k + 1.0;"],
      ["a call returning a float", "    u32 b <- read();"],
      ["a float literal", "    u32 b <- 3.5;"],
      ["an assignment", "    u32 b <- 0;\n    b <- k;"],
    ])("rejects %s", (_label, line) => {
      expect(codes(line)).toEqual(["E0891"]);
    });

    // An integer into a float is the category's pair (E0945), not E0891's
    it("reports an integer into a float as its category, not as E0891", () => {
      expect(codes("    f32 f <- byte;")).toEqual(["E0945"]);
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
    it("rejects a float in a for header", () => {
      expect(codes("    for (u32 i <- k; i < 10; i +<- 1) {\n    }")).toEqual([
        "E0891",
      ]);
    });

    // #1498: each arm of a ternary lands in the place, so each float arm is
    // its own conversion, as every other pair the check decides
    it("rejects each float arm of a ternary, and only those", () => {
      const found = errors(withFloat("    u32 b <- (c = true) ? k : 1.0;"));
      expect(found.map((error) => error.message)).toEqual([
        "Implicit conversion from floating f32 to integer u32",
        "Implicit conversion from floating f64 to integer u32",
      ]);
      // CONTROL: an integer arm beside a float one is no conversion
      expect(codes("    u32 b <- (c = true) ? k : byte;")).toEqual(["E0891"]);
    });

    // A bitmap takes an integer too, and words its own help (ADR-034)
    it("rejects a float into a bitmap with the bitmap's help", () => {
      const [found] = errors(
        "bitmap8 Flags { a, b, c, d, e, f, g, h }\n" +
          withFloat("    Flags f <- k;"),
      );
      expect(found.code).toBe("E0891");
      expect(found.helpText).toContain("A bitmap takes only an integer");
    });
  });

  // #1209, #2194, #2209, moved from the array rule (#1498): an array is
  // never converted, so a whole array lands as one of its place's shape and
  // element type
  // ADR-029, ADR-040: an ISR's declaration and its return are its places as
  // its assignment is (#1498 review: `ISR handler <- 5;` was not judged)
  describe("E0978 -- an ISR takes only a function", () => {
    const handlers =
      "void tick() {\n}\nISR numbered() {\n    return 5;\n}\nISR made() {\n    return tick;\n}\n";

    it("rejects a number returned as, initializing and assigned to an ISR", () => {
      const found = errors(
        handlers +
          inMain(
            "    ISR first <- 5;\n    mut ISR second <- tick;\n    second <- 7;\n    first();\n    second();",
          ),
      );
      expect(found.map((e) => `${e.code} ${e.span.line} ${e.message}`)).toEqual(
        [
          "E0978 4 Cannot return '5' as ISR: a place of a function type takes only a function (ADR-029)",
          "E0978 13 Cannot assign '5' to ISR: a place of a function type takes only a function (ADR-029)",
          "E0978 15 Cannot assign '7' to ISR: a place of a function type takes only a function (ADR-029)",
        ],
      );
    });
  });

  describe("E0866 -- an array lands as an array of its place's type", () => {
    const declarations = [
      "enum E { A, B }",
      "enum F { X, Y }",
      "bitmap8 M { P, Q[7] }",
      "bitmap8 N { R, S[7] }",
      "struct S { u32 a; }",
      "struct T { u32 a; }",
      "void takesU8(u8[4] b) {\n}",
      "void takesF(F[2] f) {\n}",
      "u8[4] bytes <- [1, 2, 3, 4];",
      "u16[4] words <- [1, 2, 3, 4];",
      "E[2] es <- [E.A, E.B];",
      "M[2] ms <- [0, 0];",
      "S[2] ss;",
      'string<4>[2] short <- ["a", "b"];',
      "",
    ].join("\n");
    const arrays = (body: string) =>
      errors(declarations + inMain(body))
        .filter((e) => e.code === "E0866")
        .map((e) => e.message);

    it.each([
      [
        "an assignment target",
        "    mut u8[2] a;\n    a <- bytes;",
        "An array of shape [4] is copied into a target of shape [2]",
      ],
      [
        "a declaration",
        "    u8[2] a <- bytes;",
        "An array of shape [4] is copied into a declaration of shape [2]",
      ],
      [
        "a parameter",
        "    u8[2] a <- [1, 2];\n    takesU8(a);",
        "An array of shape [2] is passed for a parameter of shape [4]",
      ],
    ])(
      "rejects another shape at %s (#1209, #2194)",
      (_label, body, message) => {
        expect(arrays(body)).toEqual([message]);
      },
    );

    it.each([
      ["a number's", "    u8[4] a <- words;", "u16", "u8"],
      [
        "a string's capacity",
        "    string<8>[2] a <- short;",
        "string<4>",
        "string<8>",
      ],
      ["a struct's", "    T[2] a <- ss;", "S", "T"],
      // Each was copied or passed at exit 0, the C a mismatched pointer
      ["an enum's", "    F[2] a <- es;", "E", "F"],
      ["a bitmap's", "    N[2] a <- ms;", "M", "N"],
    ])("rejects %s element type (#2209)", (_label, body, given, taken) => {
      expect(arrays(body)).toEqual([
        `An array of ${given} is copied into a declaration of ${taken}`,
      ]);
    });

    it("names the place an array is passed, copied or returned into", () => {
      expect(arrays("    takesF(es);")).toEqual([
        "An array of E is passed for a parameter of F",
      ]);
      expect(
        errors(`${declarations}F[2] back() {\n    return es;\n}\n`).map(
          (e) => e.message,
        ),
      ).toEqual(["An array of E is copied into a return type of F"]);
    });

    // ADR-045: an array of string<N> reaches C's rows of `char` as rows of
    // N + 1, and says so (#1498 review: `string<15>[2]` passed for `const
    // char names[2][16]`, which C accepts, was E0866)
    it("compares strings with C's rows of char as the rows they are stored in", () => {
      const table = new SymbolTable();
      const tree = HeaderParser.parseC(
        "void names_of(const char names[2][16]);",
      ).syntax;
      table.addCSymbols(CResolver.resolve(tree!, "rows.h", table).symbols);
      const passed = (capacity: number) => {
        const { syntax, context } = testAnalysisContextFor(
          inMain(
            `    string<${capacity}>[2] names <- ["ab", "cd"];\n    global.names_of(names);`,
          ),
          { cppMode: false, symbolTable: table },
        );
        const analyzer = new TypeAssignmentAnalyzer(context);
        analyzer.analyze(syntax, ValuePositions.of(syntax, context));
        return analyzer.wholeArrayErrors().map((e) => e.message);
      };
      expect(passed(15)).toEqual([]);
      expect(passed(7)).toEqual([
        "An array of shape [2][8] is passed for a parameter of shape [2][16]",
      ]);
    });

    it("judges each arm of a ternary of arrays", () => {
      expect(
        arrays(
          "    bool c <- true;\n    u8[4] a <- (c = true) ? bytes : words;",
        ),
      ).toEqual(["An array of u16 is copied into a declaration of u8"]);
    });

    it("accepts an array of the place's type, and leaves a list to ADR-035", () => {
      expect(
        arrays(
          "    u8[4] a <- bytes;\n    takesU8(bytes);\n    F[2] f <- [F.X, F.Y];\n    takesF(f);",
        ),
      ).toEqual([]);
    });
  });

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

  // #2622: 2.2 reads which values the check judged of their place's own type
  // and never compares two types itself
  describe("records each value of its place's own type, as it lands", () => {
    // An unsuffixed literal has no type of its own (ADR-024), and a cast's
    // result is judged where it lands, its operand against the cast
    it("records a leaf inside parentheses, each arm and a cast's result", () => {
      const source = [
        "bitmap8 Flags {",
        "  LOW[4],",
        "  HIGH[4]",
        "}",
        "u8 take(Flags value) {",
        "  return value;",
        "}",
        "void f(u8 narrow) {",
        "  Flags own <- 0;",
        "  u8 a <- take(own);",
        "  u8 b <- take((own));",
        "  u8 c <- take(narrow);",
        "  Flags d <- (narrow > 1) ? own : narrow;",
        "  u8 e <- (u8)own;",
        "}",
      ];
      const { syntax, context } = testAnalysisContextFor(source.join("\n"), {
        cppMode: false,
        macros: {},
      });
      const analyzer = new TypeAssignmentAnalyzer(context);
      analyzer.analyze(syntax, ValuePositions.of(syntax, context));
      const recorded = [...analyzer.decided().sameTypeValues].map((value) => {
        const span = value.span;
        return `${span.line}:${source[span.line - 1].slice(span.column, span.endColumn)}`;
      });
      expect(recorded.sort()).toEqual([
        "10:own",
        "10:take(own)",
        "11:own",
        "11:take((own))",
        "12:take(narrow)",
        "13:own",
        "14:(u8)own",
      ]);
    });
  });
});
