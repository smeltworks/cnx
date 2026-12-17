import { describe, expect, it } from "vitest";

import CResolver from "../../../../../cnx/PARSE/3-Declare/c/index";
import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import LengthPropertyAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/LengthPropertyAnalyzer";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import testAnalysisContextFor from "./testAnalysisContextFor";

/**
 * #1322. ADR-058's length properties, E0867, replacing eighteen throws in
 * `PostfixExpressionGenerator` -- fourteen diagnostics and four internal
 * conditions the audit had read as diagnostics.
 *
 * The rule asks a question of the chain WITHOUT the property step, so a walk
 * that included it would ask about `.type_element_count`'s own type. The tests that
 * exercise structs, enums and bitmaps declare them in their source, so the
 * symbol view is the one 1.3 and 1.4 build in production.
 */
const errors = (source: string) => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
  });
  return new LengthPropertyAnalyzer(context).analyze(syntax);
};

const inMain = (decls: string, expr: string): string =>
  `${decls}\nu32 main() {\n    u32 n <- ${expr};\n    return n;\n}`;

describe("LengthPropertyAnalyzer", () => {
  it("rejects .type_element_count on a scalar, with a real position", () => {
    const found = errors(inMain("u32 v <- 5;", "v.type_element_count"));
    expect(found).toHaveLength(1);
    expect(found[0].code).toBe("E0867");
    expect(found[0].span.line).toBe(3);
    expect(found[0].span.column).toBeGreaterThan(0);
  });

  it("rejects .value_char_count on a float, and answers it on an integer and an array", () => {
    expect(errors(inMain("f32 v <- 5.0;", "v.value_char_count"))).toHaveLength(
      1,
    );
    expect(errors(inMain("u32 v <- 5;", "v.value_char_count"))).toEqual([]);
    expect(errors(inMain("u32[4] a;", "a.value_char_count"))).toEqual([]);
  });

  describe("a value's length now, at file scope (ADR-058)", () => {
    it("rejects a runtime length in a file-scope initializer", () => {
      for (const expr of [
        "v.value_bit_length",
        "v.value_char_count",
        "s.value_char_count",
        "s.value_byte_length",
      ]) {
        const found = errors(
          `u32 v <- 5;\nstring<8> s <- "ab";\nu32 n <- ${expr};`,
        );
        expect(found.map((e) => e.message)).toEqual([
          `.${expr.split(".")[1]} is read at runtime, and a file-scope initializer must be constant`,
        ]);
      }
    });

    it("rejects one in a scope's member initializer, which is at file scope too", () => {
      const found = errors(
        "u32 v <- 5;\nscope M {\n    u32 n <- v.value_bit_length;\n}",
      );
      expect(found).toHaveLength(1);
    });

    it("accepts it inside a function, and a constant length at file scope", () => {
      expect(errors(inMain("u32 v <- 5;", "v.value_bit_length"))).toEqual([]);
      expect(errors("u32 v <- 5;\nu32 n <- v.type_bit_length;")).toEqual([]);
      expect(errors("u32 v <- 5;\nu32 n <- v.memory_byte_length;")).toEqual([]);
    });
  });

  it("accepts a struct's three lengths (#1535, ADR-058 q7)", () => {
    const decls = "struct S { u32 a; u8 b; }\nS s;";
    for (const p of [
      "type_bit_length",
      "type_byte_length",
      "type_element_count",
    ]) {
      expect(errors(inMain(decls, `s.${p}`))).toEqual([]);
    }
    // a struct holds no characters of memory: only a string does
    expect(errors(inMain(decls, "s.memory_char_count"))).toHaveLength(1);
  });

  it("accepts every property on a type that answers it", () => {
    expect(errors(inMain("u32[4] a;", "a.type_element_count"))).toEqual([]);
    expect(
      errors(inMain('string<8> t <- "hi";', "t.value_char_count")),
    ).toEqual([]);
    expect(errors(inMain("u32 v <- 5;", "v.type_bit_length"))).toEqual([]);
    expect(errors(inMain("u32[4] a;", "a.type_byte_length"))).toEqual([]);
    expect(errors(inMain('string<8> t <- "hi";', "t.type_bit_length"))).toEqual(
      [],
    );
  });

  it("accepts an unsized const string as a string", () => {
    // Its type text is `string`, not `string<N>`. A check keyed on the `<`
    // called it not-a-string and rejected `.value_char_count` on it.
    expect(errors(inMain('string V <- "1.0";', "V.value_char_count"))).toEqual(
      [],
    );
  });

  it("accepts .type_bit_length on an enum and a bitmap, which have widths", () => {
    expect(
      errors(
        inMain(
          "enum Color { RED }\nColor c <- Color.RED;",
          "c.type_bit_length",
        ),
      ),
    ).toEqual([]);
    expect(
      errors(
        inMain("bitmap8 Flags { A, Rest[7] }\nFlags f;", "f.type_byte_length"),
      ),
    ).toEqual([]);
  });

  it("sees an array FIELD as an array -- the dimensions the walk used to drop", () => {
    // `structFields` stores the element type; the shape lives in a second map.
    // Reading only the first made `Sample[10] samples` look scalar, and this
    // rejected `.type_element_count` on it.
    expect(
      errors(
        inMain(
          "struct Sample { u32 t; }\nstruct Batch { Sample[10] samples; }\nBatch b;",
          "b.samples.type_element_count",
        ),
      ),
    ).toEqual([]);
  });

  it("rejects .type_element_count once the array is fully subscripted", () => {
    const found = errors(inMain("u32[4] a;", "a[0].type_element_count"));
    expect(found).toHaveLength(1);
  });

  it("treats `args` specially: only .type_element_count answers", () => {
    const src = (p: string) =>
      `u32 main(string<64>[] args) {\n    u32 n <- args.${p};\n    return n;\n}`;
    expect(errors(src("type_bit_length"))).toHaveLength(1);
    expect(errors(src("type_element_count"))).toEqual([]);
    // a removed name is E0886 there too, whose help names the replacement
    expect(errors(src("element_count")).map((e) => e.code)).toEqual(["E0886"]);
  });

  it("says nothing about a subject it cannot resolve", () => {
    // An undeclared name is E0427's, reported in this same pass before this
    // step. Guessing here would be a second diagnostic for one mistake.
    expect(errors(inMain("", "undeclared.type_element_count"))).toEqual([]);
  });

  // #1760 review: ADR-058 -- a field named like a property is a field
  it("reads a struct's field named like a property as the field", () => {
    const decls =
      "struct Buf {\n    u32 length;\n    u32 size;\n    u32 capacity;\n    u32 bit_length;\n}\nBuf b;";
    for (const field of ["length", "size", "capacity", "bit_length"]) {
      expect(errors(inMain(decls, `b.${field}`))).toEqual([]);
    }
  });

  it("still reads a property a struct declares no field of", () => {
    // The control: the same struct without the field is asked the property
    const decls = "struct Buf {\n    u32 count;\n}\nBuf b;";
    expect(errors(inMain(decls, "b.size")).map((e) => e.code)).toEqual([
      "E0887",
    ]);
    expect(errors(inMain(decls, "b.length")).map((e) => e.code)).toEqual([
      "E0886",
    ]);
  });

  it("never asks the subject rules of a chain being written, and judges the property instead (#1991, #2079)", () => {
    // #1991: the subject rules ask about a value read -- a written chain is
    // never their subject (no E0867 for `args[0].type_element_count <- 3`).
    // #2079 revised what "not a subject" means: a written chain passing
    // through a property is judged by its own rule -- a current length name
    // is E0977, a removed or deprecated name keeps its E0886 -- and only a
    // chain the typer resolves as a field, in any of these three positions,
    // stays silent.
    // #2079 review: this pins the claim. The earlier cases cannot reach a
    // subject rule at all; here the READ of `x.type_element_count` WOULD be
    // E0867 (a u8 answers no element count), and the write is E0977 alone.
    // Making `written()` also run `check()` reddens exactly this assertion.
    expect(
      errors(
        "u32 f() {\n    mut u8 x <- 0;\n    x.type_element_count <- 1;\n    return x;\n}",
      ).map((e) => e.code),
    ).toEqual(["E0977"]);
    const writes = [
      "void f() {\n    mut u8 x <- 0;\n    x.length <- 1;\n}",
      "scope S {\n    public void f() {\n        mut u8 x <- 0;\n        x.length <- 1;\n    }\n}",
      "void f() {\n    mut u8 x <- 0;\n    for (u8 i <- 0; i < 2; x.length <- 1) {\n    }\n}",
    ];
    for (const source of writes)
      expect(errors(source).map((e) => e.code)).toEqual(["E0886"]);
    expect(
      errors(
        "struct Buf {\n    u32 length;\n}\nu32 f() {\n    Buf b <- {length: 1};\n    b.length <- 2;\n    return b.length;\n}",
      ),
    ).toEqual([]);
    expect(
      errors(
        "struct Point {\n    u32 x;\n}\nu32 f() {\n    mut Point p <- {x: 1};\n    p.type_byte_length <- 3;\n    return p.x;\n}",
      ).map((e) => e.code),
    ).toEqual(["E0977"]);
    // The control: the same chain read is judged
    expect(
      errors("void f() {\n    u8 x <- 0;\n    u8 y <- x.length;\n}").map(
        (e) => e.code,
      ),
    ).toEqual(["E0886"]);
  });

  it("gives a removed name on the chain its own E0886 over an earlier length (#2079 review round 2)", () => {
    // `x.memory_byte_length.byte_length <- 1` passes through BOTH a current
    // length and a removed name; ADR-058 keeps the removed name's rejection
    // ("not E0977's") so the replacement guidance survives. Preferring the
    // first length step reddens exactly this pair.
    const body = (stmt: string) =>
      `u32 f() {\n    mut u8 x <- 0;\n    ${stmt}\n    return 0;\n}`;
    expect(
      errors(body("x.memory_byte_length.byte_length <- 1;")).map((e) => e.code),
    ).toEqual(["E0886"]);
    // reached through a subscript, compound form with a bool RHS: the
    // operand and compound stages defer to this rule, which says E0886
    expect(
      errors(body("x.byte_length[0] +<- true;")).map((e) => e.code),
    ).toEqual(["E0886"]);
  });

  it("judges a chain written THROUGH a property, wherever the chain ends (#2079 review)", () => {
    // `p.type_bit_length[0] <- true` ENDS on a subscript and PASSES THROUGH
    // the length -- one op further along, and the same #2079 defect: exit
    // 0, and a C the compiler rejects. The removed spelling written through
    // a subscript keeps its own E0886.
    const struct =
      "struct Point {\n    u32 x;\n}\nu32 f() {\n    mut Point p <- {x: 1};\n";
    expect(
      errors(
        `${struct}    p.type_bit_length[0] <- true;\n    return p.x;\n}`,
      ).map((e) => e.code),
    ).toEqual(["E0977"]);
    expect(
      errors(`${struct}    p.byte_length[0] <- 1;\n    return p.x;\n}`).map(
        (e) => e.code,
      ),
    ).toEqual(["E0886"]);
  });

  it("rejects the deprecated `.length` by name, ahead of the subject rules (#2079 review)", () => {
    // #2079 review measured: on the parent, `args.length` fell through to
    // the subject rules (E0867: not available on 'args'); `reportRemovedName`
    // now answers the name first. Better, but nothing pinned it -- this does,
    // so the ordering cannot silently flip back.
    expect(
      errors(
        "i32 main(string args[]) {\n    u32 count <- args.length;\n    return 0;\n}",
      ).map((e) => e.code),
    ).toEqual(["E0886"]);
  });

  describe("a C header's struct (#1975)", () => {
    /** `typedef struct { uint32_t a; uint8_t b; } Cfg;` and a pointer holder */
    const headerErrors = (expr: string) => {
      // A header's struct is a declared type, as Stage 2 declares it
      const symbolTable = new SymbolTable();
      const tree = HeaderParser.parseC(
        "typedef struct { uint32_t a; uint8_t b; } Cfg;\n" +
          "typedef struct { int32_t i; char *p; } Odd;\n",
      ).syntax;
      symbolTable.addCSymbols(
        CResolver.resolve(tree!, "shapes.h", symbolTable).symbols,
      );
      const { syntax, context } = testAnalysisContextFor(
        inMain("Cfg c;\nOdd o;", expr),
        { cppMode: false, symbolTable },
      );
      return new LengthPropertyAnalyzer(context).analyze(syntax);
    };

    it("answers its fields' sizes, on the type and on a value", () => {
      for (const expr of [
        "Cfg.type_byte_length",
        "c.type_byte_length",
        "c.a.type_byte_length",
        "Cfg.b.type_bit_length",
        "o.i.type_byte_length",
      ]) {
        expect(headerErrors(expr)).toEqual([]);
      }
    });

    it("has no length for a pointer field, or a struct holding one", () => {
      for (const expr of [
        "o.p.type_byte_length",
        "Odd.type_byte_length",
        "o.type_bit_length",
      ]) {
        const found = headerErrors(expr);
        expect(found.map((e) => e.code)).toEqual(["E0867"]);
        expect(found[0].message).toMatch(/char\*|Odd/);
      }
    });
  });
});
