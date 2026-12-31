/**
 * #1668: the one operand typer, a row per shape (design §3), through real
 * declared and resolved programs.
 */
import SyntaxLowering from "../../../../cnx/PARSE/2-Parse/SyntaxLowering";
import ForeignTypeFacts from "../../../../cnx/utils/ForeignTypeFacts";
import { describe, it, expect, vi } from "vitest";
import { ParserRuleContext, ParseTreeWalker } from "antlr4ng";
import { CnxListener } from "../../../../cnx/PARSE/2-Parse/grammar/CnxListener";
import * as Parser from "../../../../cnx/PARSE/2-Parse/grammar/CnxParser";
import SymbolTable from "../../../../cnx/PARSE/3-Declare/SymbolTable";
import OperandTyper from "../../../../cnx/utils/OperandTyper";
import QualifiedCName from "../../../../cnx/utils/QualifiedCName";
import HeaderParser from "../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../cnx/PARSE/3-Declare/c/index";
import CppResolver from "../../../../cnx/PARSE/3-Declare/cpp/index";
import CompositeType from "../../../../cnx/utils/CompositeType";
import ESourceLanguage from "../../../../cnx/utils/types/ESourceLanguage";
import TestSourceSpan from "../../../../cnx/types/__testUtils__/testSourceSpan";
import testAnalysisContextFor from "../TRANSPILE/1-Analyze/testAnalysisContextFor";
import type IOperandType from "../../../../cnx/types/IOperandType";
import type ITypingContext from "../../../../cnx/types/ITypingContext";
import type TExpression from "../../../../cnx/types/syntax/TExpression";
import type TSubscriptKind from "../../../../cnx/types/TSubscriptKind";
import ExpressionUnwrapper from "../../../../cnx/PARSE/2-Parse/ExpressionUnwrapper";
import ExpressionShape from "../../../../cnx/utils/ExpressionShape";

/** Register a C symbol, as Stage 2 would from a header */
function withC(
  table: SymbolTable,
  symbols: Array<Record<string, unknown> & { kind: string; name: string }>,
): SymbolTable {
  for (const symbol of symbols) {
    table.addCSymbol({
      sourceFile: "api.h",
      span: TestSourceSpan.at(1),
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
      ...symbol,
    } as never);
  }
  return table;
}

/** A real header, parsed and resolved as Stage 2 does, in a fresh table */
function header(source: string, cpp = false): SymbolTable {
  const table = new SymbolTable();
  if (cpp) {
    const tree = HeaderParser.parseCpp(source).syntax;
    table.addCppSymbols(CppResolver.resolve(tree!, "api.hpp", table).symbols);
  } else {
    const tree = HeaderParser.parseC(source).syntax;
    table.addCSymbols(CResolver.resolve(tree!, "api.h", table).symbols);
  }
  return table;
}

/** The initializer of the declaration of `name`, and the context to type it */
function initializerOf(
  source: string,
  name: string,
  symbolTable?: SymbolTable,
  helpers?: Record<string, string>,
): {
  node: Parser.ExpressionContext;
  ctx: ITypingContext;
  nodeOf: (node: ParserRuleContext) => TExpression;
} {
  const { tree, context, nodeOf } = testAnalysisContextFor(source, {
    cppMode: false,
    symbolTable,
    helpers,
  });
  let found: Parser.ExpressionContext | null = null;
  ParseTreeWalker.DEFAULT.walk(
    new (class extends CnxListener {
      override enterVariableDeclaration = (
        ctx: Parser.VariableDeclarationContext,
      ): void => {
        if (ctx.IDENTIFIER().getText() === name) found = ctx.expression();
      };
    })(),
    tree,
  );
  expect(found).not.toBeNull();
  return {
    node: found!,
    ctx: { ...context, sourceFile: "test.cnx" },
    nodeOf,
  };
}

function typeOf(
  source: string,
  name = "r",
  symbolTable?: SymbolTable,
  helpers?: Record<string, string>,
): IOperandType | null {
  const { node, ctx, nodeOf } = initializerOf(
    source,
    name,
    symbolTable,
    helpers,
  );
  return OperandTyper.typeOf(nodeOf(node as ParserRuleContext), ctx);
}

/** The facts a row asserts */
function facts(t: IOperandType | null) {
  return t === null
    ? null
    : {
        typeName: t.typeName,
        category: t.category,
        bitWidth: t.bitWidth,
        form: t.form.kind,
      };
}

const inMain = (body: string) => `void main() {\n${body}\n}`;

describe("OperandTyper.typeOf: names", () => {
  it.each([
    ["a local", inMain("u8 a <- 1;\nu8 r <- a;"), "u8", "unsigned", 8],
    ["a parameter", "void f(i16 p) {\n    i16 r <- p;\n}", "i16", "signed", 16],
    [
      "a global",
      "f32 g <- 1.0;\n" + inMain("f32 r <- g;"),
      "f32",
      "floating",
      null,
    ],
    [
      "a bool",
      inMain("bool b <- true;\nbool r <- b;"),
      "bool",
      "boolean",
      null,
    ],
  ])("types %s", (_why, source, typeName, category, bitWidth) => {
    expect(facts(typeOf(source))).toEqual({
      typeName,
      category,
      bitWidth,
      form: "declared",
    });
  });

  it("carries a whole variable's overflow behavior and binding", () => {
    const t = typeOf(inMain("wrap u8 a <- 1;\nu8 r <- a;"));
    expect(t?.overflow).toBe("wrap");
    expect(t?.binding?.kind).toBe("local");
  });

  it("binds a local that shadows a scope member to the local (#1700)", () => {
    const t = typeOf(`scope S {
    u32 n <- 1;
    public void f() {
        u8 n <- 2;
        u8 r <- n;
    }
}`);
    expect(t?.typeName).toBe("u8");
  });

  it("types this.x in a scope reopened in another file (#1699)", () => {
    const t = typeOf(
      `#include "other.cnx"
scope S {
    public void f() {
        u32 r <- this.x;
    }
}`,
      "r",
      undefined,
      { "other.cnx": "scope S {\n    u32 x <- 300;\n}" },
    );
    expect(t?.typeName).toBe("u32");
  });

  it("types global.x, never the local that shadows it (#1701)", () => {
    const t = typeOf(`u32 x <- 1;
void f() {
    u8 x <- 2;
    u32 r <- global.x;
}`);
    expect(t?.typeName).toBe("u32");
  });

  it("types Scope.member (C07)", () => {
    const t = typeOf(`scope S {
    public u16 m <- 1;
}
void f() {
    u16 r <- S.m;
}`);
    expect(t?.typeName).toBe("u16");
  });

  it("marks a volatile or atomic read as a side effect", () => {
    expect(
      typeOf(inMain("volatile u8 a <- 1;\nu8 r <- a;"))?.hasSideEffect,
    ).toBe(true);
    expect(typeOf(inMain("u8 a <- 1;\nu8 r <- a;"))?.hasSideEffect).toBe(false);
  });
});

describe("OperandTyper.typeOf: grouped chains (#2612)", () => {
  it("types a nested parenthesized chain in bounded work", () => {
    const depth = 12;
    let text = "x[0, 8]";
    for (let i = 0; i < depth; i++) text = `(${text})[0, 8]`;
    const { node, ctx, nodeOf } = initializerOf(
      inMain(`u8 x <- 1;\nu8 r <- ${text};`),
      "r",
    );
    const chainOf = vi.spyOn(OperandTyper, "chainOf");
    const headOf = vi.spyOn(ExpressionShape, "headOf");
    try {
      const typing = OperandTyper.chainOf(nodeOf(node), ctx);
      expect(typing.steps.at(-1)?.after?.typeName).toBe("u8");
      expect(chainOf.mock.calls.length).toBeLessThanOrEqual(depth + 1);
      expect(headOf.mock.calls.length).toBeLessThanOrEqual(depth + 1);
    } finally {
      chainOf.mockRestore();
      headOf.mockRestore();
    }
  });
});

describe("OperandTyper.typeOf: .value_char_count (#1742)", () => {
  it.each([
    [
      "a string's",
      inMain('string<8> s <- "ab";\nu32 r <- s.value_char_count;'),
    ],
    ["an integer's", inMain("u16 w <- 7;\nu32 r <- w.value_char_count;")],
  ])("types %s count as a u32", (_why, source) => {
    expect(facts(typeOf(source))).toEqual({
      typeName: "u32",
      category: "unsigned",
      bitWidth: 32,
      form: "declared",
    });
  });

  it.each([
    ["a bool's", "bool f <- true;\nu8 r <- f.value_char_count;"],
    ["an array's", "u8[3] a <- [1, 2, 3];\nu8 r <- a.value_char_count;"],
  ])(
    "leaves %s spelled count untyped, as .type_char_count is",
    (_why, body) => {
      expect(typeOf(inMain(body))?.typeName ?? null).toBeNull();
    },
  );

  it("leaves another length property untyped", () => {
    expect(
      typeOf(inMain("u16 w <- 7;\nu32 r <- w.value_bit_length;"))?.typeName ??
        null,
    ).toBeNull();
  });
});

describe("OperandTyper.typeOf: the memory row (#1806)", () => {
  const STRUCT = "struct Cfg {\n    u8 a;\n}\nenum Mode { A, B, C }\n";
  it.each([
    ["an array's bytes", "u8[300] a <- [0*];\nu32 r <- a.memory_byte_length;"],
    ["an array's bits", "u8[3] a <- [0*];\nu32 r <- a.memory_bit_length;"],
    ["a string's chars", 'string<8> s <- "ab";\nu32 r <- s.memory_char_count;'],
    [
      "a string's bytes",
      'string<8> s <- "ab";\nu32 r <- s.memory_byte_length;',
    ],
    [
      "a struct value's bytes",
      "Cfg c <- { a: 1 };\nu32 r <- c.memory_byte_length;",
    ],
    ["a struct type's bytes", "u32 r <- Cfg.memory_byte_length;"],
    ["an enum type's bytes", "u32 r <- Mode.memory_byte_length;"],
    ["a primitive type's bits", "u32 r <- u16.memory_bit_length;"],
  ])("types %s as a u32", (_why, body) => {
    expect(facts(typeOf(STRUCT + inMain(body)))).toEqual({
      typeName: "u32",
      category: "unsigned",
      bitWidth: 32,
      form: "declared",
    });
  });

  it("leaves .memory_element_count untyped, as .type_element_count is", () => {
    expect(
      typeOf(inMain("u8[3] a <- [0*];\nu8 r <- a.memory_element_count;"))
        ?.typeName ?? null,
    ).toBeNull();
  });
});

describe("OperandTyper.typeOfWritten (#1668)", () => {
  it.each([
    ["this.T inside its scope", "this.EMode", ["Motor", "EMode"]],
    ["a bare T inside its scope", "EMode", ["Motor", "EMode"]],
    ["global.T", "global.EMode", ["EMode"]],
    ["Scope.T", "Motor.EMode", ["Motor", "EMode"]],
  ])("types a cast to %s by 1.3's one ladder", (_why, written, parts) => {
    const source = `enum EMode { A, B }\nscope Motor {\nenum EMode { C, D }\npublic void f() {\nu8 x <- 1;\nu8 r <- (${written})x;\n}\n}`;
    const t = typeOf(source);
    expect(t?.category).toBe("enum");
    expect(t?.enumTypeName).toBe(
      QualifiedCName.fromSourceName(parts.join(".")),
    );
  });
});

describe("OperandTyper.constantOf (#1668)", () => {
  function constantOf(source: string): number | null {
    const { node, ctx, nodeOf } = initializerOf(source, "r");
    return OperandTyper.constantOf(nodeOf(node as ParserRuleContext), ctx);
  }

  it.each([
    ["a literal", "u8 r <- 9;", 9],
    ["a suffixed literal", "u8 r <- 9u8;", 9],
    ["a negated literal", "i8 r <- -9;", -9],
    ["a doubly negated literal", "i8 r <- - -9;", 9],
    ["a const local", "u8 N <- 7;\nu8 r <- N;", 7],
    ["a mutable local", "mut u8 N <- 7;\nu8 r <- N;", null],
    ["a leading-zero literal (#1728)", "u8 r <- 010;", null],
    // #1175: arithmetic folds now, at its operands' width (ADR-044), where it
    // used to be called a runtime value because folding ignored that width
    ["arithmetic", "u8 r <- 2 + 3;", 5],
    ["a bitwise complement: an untyped literal is an i32", "u8 r <- ~3;", -4],
    ["arithmetic over a variable", "mut u8 v <- 2;\nu8 r <- v + 3;", null],
    ["arithmetic ADR-044 would clamp", "u8 A <- 200;\nu8 r <- A + A;", null],
  ])("evaluates %s", (_why, body, value) => {
    expect(constantOf(inMain(body))).toBe(value);
  });

  it("binds a file const, and a const local shadowing it", () => {
    expect(constantOf("u8 N <- 4;\nvoid main() {\nu8 r <- N;\n}")).toBe(4);
    expect(
      constantOf("u8 N <- 4;\nvoid main() {\nu8 N <- 6;\nu8 r <- N;\n}"),
    ).toBe(6);
  });

  it("binds this.NAME and global.NAME to the scope's and the file's", () => {
    const source = (spelling: string) =>
      `const u8 N <- 4;\nscope S {\nconst u8 N <- 6;\npublic void f() {\nu8 r <- ${spelling};\n}\n}`;
    expect(constantOf(source("this.N"))).toBe(6);
    expect(constantOf(source("global.N"))).toBe(4);
  });

  it("does not evaluate an element of a const array", () => {
    expect(constantOf(inMain("u8[2] T <- [1, 2];\nu8 r <- T[0];"))).toBeNull();
  });
});

describe("OperandTyper.typeOf: literals (R2)", () => {
  it.each([
    ["an unsuffixed integer", "5", "int", "none", null, "literal"],
    ["a suffixed integer", "5u16", "u16", "unsigned", 16, "literal"],
    ["a signed suffix", "5i32", "i32", "signed", 32, "literal"],
    ["a hex integer", "0xFF", "int", "none", null, "literal"],
    ["a float", "2.5", "f64", "floating", null, "literal"],
    ["a suffixed float", "2.5f32", "f32", "floating", null, "literal"],
    ["a Boolean", "true", "bool", "boolean", null, "literal"],
    ["a character", "'A'", "char", "character", 8, "literal"],
  ])("types %s", (_why, literal, typeName, category, bitWidth, form) => {
    expect(facts(typeOf(inMain(`u32 r <- ${literal};`)))).toEqual({
      typeName,
      category,
      bitWidth,
      form,
    });
  });
});

describe("OperandTyper.typeOf: operators", () => {
  it("types a cast by its target type, keeping the operand's side effect", () => {
    const t = typeOf(`u8 get() {
    return 1;
}
void main() {
    f32 r <- (f32)get();
}`);
    expect(facts(t)).toEqual({
      typeName: "f32",
      category: "floating",
      bitWidth: null,
      form: "cast",
    });
    expect(t?.hasSideEffect).toBe(true);
  });

  it("types a composite by its leaves", () => {
    const t = typeOf(inMain("u8 a <- 1;\nu8 b <- 2;\nu8 r <- a + b;"));
    expect(t?.form.kind).toBe("composite");
    expect(t?.category).toBe("unsigned");
    expect(t?.typeName).toBe("u8");
  });

  // #1760 second review: an integer composite of mixed widths was untyped,
  // so each consumer rebuilt its type from the leaves
  it.each([
    ["u32 + u16", "u32 a <- 1;\nu16 b <- 2;\nu32 r <- a + b;", "u32", 32],
    ["i8 x i16", "i8 a <- 1;\ni16 b <- 2;\ni16 r <- a * b;", "i16", 16],
    ["u8 + a literal", "u8 a <- 1;\nu8 r <- a + 5;", "u8", 8],
    ["u32 + a character", "u32 a <- 1;\nu32 r <- a + 'A';", "u32", 32],
  ])(
    "types an integer composite, %s, with its width",
    (_why, body, name, width) => {
      expect(typeOf(inMain(body))).toMatchObject({
        typeName: name,
        bitWidth: width,
      });
    },
  );

  it("gives a non-integer composite no width", () => {
    expect(typeOf(inMain("f32 k <- 2.0;\nf32 r <- k * k;"))).toMatchObject({
      typeName: "f32",
      bitWidth: null,
    });
  });

  it("types a parenthesized composite (ETR :759-763)", () => {
    const t = typeOf(inMain("u8 a <- 1;\nu8 r <- (a + a);"));
    expect(t?.form.kind).toBe("composite");
  });

  it("types a ternary by its value arms, never its condition", () => {
    const same = typeOf(
      inMain("i32 c <- 1;\nu8 a <- 1;\nu8 r <- (c > 0) ? a : a;"),
    );
    expect(same).toMatchObject({ typeName: "u8", category: "unsigned" });
    expect(same?.form.kind).toBe("ternary");
    const mixed = typeOf(
      inMain("u8 a <- 1;\ni8 s <- 1;\nu8 r <- (a > 0) ? a : s;"),
    );
    expect(mixed).toMatchObject({ typeName: null, category: "none" });
  });

  // #1760 review: floating leaves of different names were untyped, so a
  // cast of them skipped ADR-024's saturation
  it.each([
    ["f32 x f64 literal", "f32 k <- 2.0;\nf32 r <- k * 2.0;", "f64"],
    ["f32 + f64", "f32 k <- 2.0;\nf64 d <- 2.0;\nf64 r <- k + d;", "f64"],
    ["f32 x integer literal", "f32 k <- 2.0;\nf32 r <- k * 2;", "f32"],
    ["a control: one name", "f32 k <- 2.0;\nf32 r <- k * k;", "f32"],
  ])(
    "types a floating composite, %s, by C's conversion",
    (_why, body, name) => {
      expect(typeOf(inMain(body))).toMatchObject({
        typeName: name,
        category: "floating",
      });
    },
  );

  it("types floating arms of different names by C's conversion", () => {
    const arms = typeOf(inMain("f32 k <- 2.0;\nf64 r <- (k > 1.0) ? k : 2.0;"));
    expect(arms).toMatchObject({ typeName: "f64", category: "floating" });
    // Control: an integer arm beside a floating one stays untyped (E0810)
    const mixed = typeOf(
      inMain("f32 k <- 2.0;\nu8 a <- 1;\nf32 r <- (k > 1.0) ? k : a;"),
    );
    expect(mixed).toMatchObject({ typeName: null, category: "none" });
  });

  it.each([
    ["-x", "-a", "i16"],
    ["~x", "~a", "i16"],
  ])("types %s as its operand", (_why, expr, typeName) => {
    expect(typeOf(inMain(`i16 a <- 1;\ni16 r <- ${expr};`))?.typeName).toBe(
      typeName,
    );
  });

  it("types !x and a comparison as Boolean", () => {
    expect(typeOf(inMain("u8 a <- 1;\nbool r <- !(a > 0);"))?.form.kind).toBe(
      "boolean",
    );
    expect(typeOf(inMain("u8 a <- 1;\nbool r <- a > 0;"))?.form.kind).toBe(
      "boolean",
    );
  });

  it("types a shift by its left operand (C01)", () => {
    expect(
      typeOf(inMain("u16 a <- 1;\ni32 n <- 2;\nu16 r <- a << n;"))?.typeName,
    ).toBe("u16");
  });
});

describe("OperandTyper.typeOf: fields, elements and bits", () => {
  it("types a struct field", () => {
    const t = typeOf(`struct P { i8 v; }
void main() {
    P p <- {v: 1};
    i8 r <- p.v;
}`);
    expect(t).toMatchObject({
      typeName: "i8",
      category: "signed",
      overflow: "clamp",
    });
  });

  it("removes the LEADING dimension per subscript (ETR :706-716)", () => {
    const row = typeOf(inMain("u32[2][3] grid;\nu32 r <- grid[1][0];"));
    expect(row).toMatchObject({ typeName: "u32", dimensions: [] });
    const part = typeOf(inMain("u32[2][3] grid;\nu32 r <- grid[1];"), "r");
    expect(part?.dimensions).toEqual([3]);
  });

  it("types a string's element as a character", () => {
    expect(typeOf(inMain('string<8> s <- "hi";\nu8 r <- s[0];'))).toMatchObject(
      {
        typeName: "char",
        category: "character",
      },
    );
  });

  it("types one bit of a scalar as a bit range of 1, not a Boolean", () => {
    // ADR-007 §1: `w[3]` is `w[3, 1]` -- the same type, spelled either way
    for (const read of ["w[3]", "w[3, 1]"]) {
      const t = typeOf(inMain(`u32 w <- 1;\nbool r <- ${read};`));
      expect(t?.typeName).toBe("bool");
      expect(t?.form).toEqual({ kind: "bitRange", width: 1 });
      expect(OperandTyper.isBoolean(t)).toBe(false);
    }
  });

  it("gives an element read the side effect of its index (#1668, C26)", () => {
    const decls =
      "mut u32 calls <- 0;\nf32[4] arr;\nu32 nextIndex() { calls +<- 1; return 0; }\n";
    const called = typeOf(
      `${decls}void main() {\nf32 r <- arr[nextIndex()];\n}`,
    );
    expect(called?.hasSideEffect).toBe(true);
    const pure = typeOf(`${decls}void main() {\nf32 r <- arr[0];\n}`);
    expect(pure?.hasSideEffect).toBe(false);
  });

  it("types a string field as a string, not an array of its C buffer", () => {
    const struct = "struct Config {\nstring<32> name;\nstring<8>[4] tags;\n}\n";
    const name = typeOf(
      `${struct}void main() {\nConfig c;\nstring<32> r <- c.name;\n}`,
    );
    expect(name).toMatchObject({ stringCapacity: 32, dimensions: [] });
    const tags = typeOf(
      `${struct}void main() {\nConfig c;\nstring<8> r <- c.tags[1];\n}`,
    );
    expect(tags).toMatchObject({ stringCapacity: 8, dimensions: [] });
  });

  it("decays a string field like an array, though its buffer is no dimension (#1737)", () => {
    const struct = "struct Config {\nstring<32> name;\nu8 count;\n}\n";
    const name = typeOf(
      `${struct}void main() {\nConfig c;\nstring<32> r <- c.name;\n}`,
    );
    expect(OperandTyper.decaysToPointer(name)).toBe(true);
    const count = typeOf(
      `${struct}void main() {\nConfig c;\nu8 r <- c.count;\n}`,
    );
    expect(OperandTyper.decaysToPointer(count)).toBe(false);
  });

  it("gives a scalar string's capacity, and none for an array of them (#1737)", () => {
    const decls = "string<8>[2][3] grid;\nstring<8> one;\n";
    expect(
      OperandTyper.scalarStringCapacity(
        typeOf(`${decls}void main() {\nstring<8> r <- grid[0][1];\n}`),
      ),
    ).toBe(8);
    expect(
      OperandTyper.scalarStringCapacity(
        typeOf(`${decls}void main() {\nstring<8> r <- one;\n}`),
      ),
    ).toBe(8);
    expect(
      OperandTyper.scalarStringCapacity(
        typeOf(`${decls}void main() {\nstring<8>[3] row <- grid[0];\n}`, "row"),
      ),
    ).toBeNull();
    expect(
      OperandTyper.scalarStringCapacity(
        typeOf(`${decls}void main() {\nu8 r <- one[0];\n}`),
      ),
    ).toBeNull();
  });

  it("does not call an array of bools a Boolean", () => {
    const row = typeOf(inMain("bool[2][3] f;\nbool r <- f[0];"));
    expect(row).toMatchObject({ typeName: "bool", dimensions: [3] });
    expect(OperandTyper.isBoolean(row)).toBe(false);
    const cell = typeOf(inMain("bool[2][3] f;\nbool r <- f[0][1];"));
    expect(OperandTyper.isBoolean(cell)).toBe(true);
  });

  it("types a bit range at its folded width (C18b)", () => {
    const t = typeOf(inMain("u8 W <- 8;\nu32 w <- 1;\nu8 r <- w[0, W];"));
    expect(t).toMatchObject({ typeName: "u8", bitWidth: 8 });
    expect(t?.form).toEqual({ kind: "bitRange", width: 8 });
  });

  it("gives a bit range wider than 64 bits no integer type", () => {
    const t = typeOf(inMain("u64 w <- 1;\nu64 r <- w[0, 72];"));
    expect(t).toMatchObject({ typeName: null, bitWidth: null });
    expect(t?.form).toEqual({ kind: "bitRange", width: 72 });
  });

  it("types a variable of an enum, and an enum member", () => {
    const source = `enum Color { RED, GREEN }
void main() {
    Color c <- Color.RED;
    Color r <- c;
    Color m <- Color.GREEN;
}`;
    expect(typeOf(source)).toMatchObject({
      category: "enum",
      enumTypeName: "Color",
    });
    expect(typeOf(source, "m")).toMatchObject({
      category: "enum",
      enumTypeName: "Color",
      form: { kind: "enumMember" },
    });
  });

  it("types a bitmap field: one bit Boolean, wider unsigned", () => {
    const source = `bitmap8 Flags { Mode[3], Enable, Rest[4] }
void main() {
    Flags f;
    u8 r <- f.Mode;
    bool e <- f.Enable;
}`;
    expect(typeOf(source)).toMatchObject({
      typeName: "u8",
      category: "unsigned",
      bitWidth: 3,
    });
    expect(typeOf(source, "e")).toMatchObject({ category: "boolean" });
  });

  it("types a register member (C11)", () => {
    const t = typeOf(`register Peripheral {
    0x00 rw u16 CTRL,
}
    Peripheral R(0x40000000);
void main() {
    u16 r <- R.CTRL;
}`);
    expect(t).toMatchObject({ typeName: "u16", overflow: null });
  });
});

describe("OperandTyper.typeOf: calls", () => {
  it("binds a bare call in a scope to the scope's function (#1698)", () => {
    const t = typeOf(`u8 get() {
    return 1;
}
scope S {
    u32 get() {
        return 300;
    }
    public void f() {
        u32 r <- get();
    }
}`);
    expect(t).toMatchObject({ typeName: "u32", form: { kind: "call" } });
  });

  it.each([
    ["this.f()", "this.get()"],
    ["Scope.f()", "S.get()"],
  ])("types %s (C17)", (_why, call) => {
    const t = typeOf(`scope S {
    public u16 get() {
        return 1;
    }
    public void f() {
        u16 r <- ${call};
    }
}`);
    expect(t?.typeName).toBe("u16");
  });

  it("keeps walking after a call: get().v (C10)", () => {
    const t = typeOf(`struct P { i8 v; }
P make() {
    P p <- {v: 1};
    return p;
}
void main() {
    i8 r <- make().v;
}`);
    expect(t?.typeName).toBe("i8");
  });
});

describe("OperandTyper.typeOf: C and C++ operands (R4)", () => {
  it.each([
    ["uint32_t", "", "u32", "unsigned", 32],
    ["int", "", "i32", "signed", 32],
    ["int", "#pragma target avr\n", "i16", "signed", 16],
    ["unsigned long", "", "u64", "unsigned", 64],
    ["unsigned long", "#pragma target cortex-m7\n", "u32", "unsigned", 32],
    ["uint_fast16_t", "", null, "unsigned", null],
    ["float", "", "f32", "floating", null],
    ["double", "#pragma target avr\n", "f32", "floating", null],
    ["char", "", "char", "character", 8],
  ])(
    "types a C %s variable (%s)",
    (cType, pragma, typeName, category, bitWidth) => {
      const table = withC(new SymbolTable(), [
        { kind: "variable", name: "cVar", type: cType },
      ]);
      const t = typeOf(`${pragma}${inMain("u32 r <- cVar;")}`, "r", table);
      expect(t).toMatchObject({ typeName, category, bitWidth });
    },
  );

  it("matches the fixed-width name before following its typedef (M34)", () => {
    const table = withC(new SymbolTable(), [
      { kind: "type", name: "uint32_t", type: "unsigned long" },
      { kind: "variable", name: "cVar", type: "uint32_t" },
    ]);
    expect(typeOf(inMain("u32 r <- cVar;"), "r", table)?.typeName).toBe("u32");
  });

  it("follows a typedef to a known spelling", () => {
    const table = withC(new SymbolTable(), [
      { kind: "type", name: "real_t", type: "float" },
      { kind: "variable", name: "cVar", type: "real_t" },
    ]);
    expect(typeOf(inMain("f32 r <- cVar;"), "r", table)?.category).toBe(
      "floating",
    );
  });

  it("keeps a C array's dimensions, so its subscript is an element (#978)", () => {
    const table = withC(new SymbolTable(), [
      {
        kind: "variable",
        name: "buf",
        type: "uint8_t",
        isArray: true,
        arrayDimensions: [""],
      },
    ]);
    expect(typeOf(inMain("u8 r <- buf[3];"), "r", table)).toMatchObject({
      typeName: "u8",
      dimensions: [],
    });
  });

  it("leaves a pointer untyped", () => {
    const table = withC(new SymbolTable(), [
      { kind: "variable", name: "ptr", type: "uint8_t *" },
    ]);
    expect(typeOf(inMain("u8 r <- ptr;"), "r", table)).toBeNull();
  });
});

describe("OperandTyper.valueLeaves", () => {
  function leaves(source: string) {
    const { node, ctx, nodeOf } = initializerOf(source, "r");
    return OperandTyper.valueLeaves(nodeOf(node as ParserRuleContext), ctx).map(
      (leaf) => leaf?.typeName ?? null,
    );
  }

  it("collects every value leaf of a composite", () => {
    expect(
      leaves(inMain("u8 a <- 1;\nu16 b <- 2;\nu16 r <- a + b * 2;")),
    ).toEqual(["u8", "u16", "int"]);
  });

  it("never counts a shift count or a ternary's condition", () => {
    expect(
      leaves(
        inMain(
          "u8 a <- 1;\ni32 n <- 1;\ni8 c <- 1;\nu8 r <- (a << n) + ((c > 0) ? a : a);",
        ),
      ),
    ).toEqual(["u8", "u8", "u8"]);
  });

  it("descends through parentheses and unary minus, not an address", () => {
    expect(leaves(inMain("i8 a <- 1;\ni8 r <- -(a + a);"))).toEqual([
      "i8",
      "i8",
    ]);
  });

  it("stops at a comparison, as one Boolean leaf", () => {
    expect(leaves(inMain("u8 a <- 1;\nu8 r <- a + (a > 0);"))).toEqual([
      "u8",
      "bool",
    ]);
  });
});

describe("CompositeType.integerOf", () => {
  function integerOf(source: string, table?: SymbolTable) {
    const { node, ctx, nodeOf } = initializerOf(source, "r", table);
    return CompositeType.integerOf(
      OperandTyper.valueLeaves(nodeOf(node as ParserRuleContext), ctx),
    );
  }

  it.each([
    ["the widest integer", "u8 a <- 1;\nu32 b <- 1;\nu32 r <- a + b;", "u32"],
    [
      "an unsuffixed literal is not counted",
      "u8 a <- 1;\nu8 r <- a + 300;",
      "u8",
    ],
    [
      "a suffixed literal counts at its suffix",
      "u8 b <- 1;\nu32 r <- b + 100u32;",
      "u32",
    ],
    ["a float vetoes", "u32 a <- 1;\nf32 k <- 1.0;\nf32 r <- a * k;", null],
    [
      "a bit range counts at its width",
      "u32 w <- 1;\nu8 b <- 1;\nu16 r <- b + w[0, 12];",
      "u16",
    ],
    ["a Boolean is not counted", "u8 a <- 1;\nu8 r <- a + (a > 0);", "u8"],
  ])("%s", (_why, body, expected) => {
    expect(integerOf(inMain(body))).toBe(expected);
  });

  it("counts a C integer at the target's width (S23)", () => {
    const table = withC(new SymbolTable(), [
      { kind: "variable", name: "cU32", type: "uint32_t" },
    ]);
    expect(integerOf(inMain("u8 b <- 1;\nu32 r <- b + cU32;"), table)).toBe(
      "u32",
    );
  });

  it("vetoes a C integer of unknown width (S24)", () => {
    const table = withC(new SymbolTable(), [
      { kind: "variable", name: "cFast", type: "uint_fast16_t" },
    ]);
    expect(
      integerOf(inMain("u8 b <- 1;\nu32 r <- b + cFast;"), table),
    ).toBeNull();
  });
});

describe("OperandTyper", () => {
  it("holds no state: a static class with no fields", () => {
    const own = Object.getOwnPropertyNames(OperandTyper).filter(
      (name) =>
        typeof (OperandTyper as unknown as Record<string, unknown>)[name] !==
        "function",
    );
    expect(own.sort()).toEqual(["length", "name", "prototype"]);
  });
});

describe("OperandTyper.typeOf: headers, end to end", () => {
  it("keeps an array typedef's dimensions, so gv[0] is an element (C20)", () => {
    const table = header("typedef float vec3[3];\nextern vec3 gv;");
    expect(typeOf(inMain("f32 r <- gv[0];"), "r", table)).toMatchObject({
      typeName: "f32",
      category: "floating",
      dimensions: [],
    });
  });

  it("types a C struct's field, and a C function's result", () => {
    const table = header(
      "typedef struct { float v; unsigned short n; } Sample;\nextern Sample cs;\nint cGet(void);",
    );
    expect(typeOf(inMain("f32 r <- cs.v;"), "r", table)?.category).toBe(
      "floating",
    );
    expect(typeOf(inMain("u16 r <- cs.n;"), "r", table)?.typeName).toBe("u16");
    const call = typeOf(inMain("i32 r <- cGet();"), "r", table);
    expect(call).toMatchObject({ typeName: "i32", hasSideEffect: true });
  });

  it("leaves a C++ overload set whose categories disagree indeterminate (C03)", () => {
    const table = header(
      "#include <stdint.h>\nuint32_t choose(uint32_t x);\nfloat choose(float x);",
      true,
    );
    const t = typeOf(inMain("u32 y <- 1;\nu32 r <- choose(y);"), "r", table);
    expect(t?.form).toEqual({ kind: "foreign", indeterminate: true });
    expect(t?.category).toBe("none");
  });

  it("types a namespaced C++ function by its :: key (C05)", () => {
    const table = header("namespace ns {\n    float scale();\n}", true);
    expect(typeOf(inMain("f32 r <- ns.scale();"), "r", table)?.category).toBe(
      "floating",
    );
  });
});

describe("OperandTyper.typeOf: a struct's name (#1498)", () => {
  const point = "struct Point {\n    u32 x;\n}\n";
  it.each([
    [
      "a cnx struct",
      point + inMain("Point p <- {x: 1};\nPoint r <- p;"),
      "Point",
    ],
    [
      "an array of them",
      point + inMain("Point[2] ps;\nPoint r <- ps;"),
      "Point",
    ],
    [
      "a cnx enum",
      "enum Mode {\n    A\n}\n" + inMain("Mode r <- Mode.A;"),
      null,
    ],
    [
      "a cnx bitmap",
      "bitmap8 Flags {\n    a,\n    rest[7]\n}\n" +
        inMain("Flags f <- 0;\nFlags r <- f;"),
      null,
    ],
    ["a number", inMain("u32 r <- 1;"), null],
  ])("%s", (_shape, source, expected) => {
    expect(typeOf(source)?.structTypeName).toBe(expected);
  });

  it("names a C struct a header declares, read through its typedef", () => {
    const table = header(
      "typedef struct { float v; } Sample;\nextern Sample cs;",
    );
    expect(typeOf(inMain("Sample r <- cs;"), "r", table)?.structTypeName).toBe(
      "Sample",
    );
  });

  it("names no C++ struct, which cnx does not convert as a C struct", () => {
    const table = header(
      "struct Vec {\n    float x;\n};\nextern Vec cv;",
      true,
    );
    const t = typeOf(inMain("Vec r <- cv;"), "r", table);
    expect(t?.typeName).toBe("Vec");
    expect(t?.structTypeName).toBeNull();
  });

  it("names no opaque struct, whose fields no header lists, but its handle", () => {
    const table = header("typedef struct Dev Dev;\nvoid use(Dev* d);");
    const t = typeOf("void f(Dev d) {\n    Dev r <- d;\n}", "r", table);
    expect(t?.typeName).toBe("Dev");
    expect(t?.structTypeName).toBeNull();
    expect(t?.handleTypeName).toBe("Dev");
  });

  it("names no handle for a struct whose fields a header lists", () => {
    const table = header(
      "typedef struct { float v; } Sample;\nextern Sample cs;",
    );
    expect(
      typeOf(inMain("Sample r <- cs;"), "r", table)?.handleTypeName,
    ).toBeNull();
  });
});

describe("OperandTyper.typeOf: callbacks (ADR-029)", () => {
  it("types a callback field's call by its defining function", () => {
    const t = typeOf(`u16 handler(u8 x) {
    return 1;
}
struct Ops { handler fn; }
void main() {
    Ops ops <- {fn: handler};
    u16 r <- ops.fn(1);
}`);
    expect(t).toMatchObject({ typeName: "u16", form: { kind: "call" } });
  });
});

describe("OperandTyper.chainOf", () => {
  /** The first assignment target in `source`, and the context to type it */
  function targetOf(
    source: string,
    view: (ctx: ITypingContext) => ITypingContext = (ctx) => ctx,
  ) {
    const { tree, context } = testAnalysisContextFor(source, {
      cppMode: false,
    });
    let found: Parser.AssignmentTargetContext | null = null;
    ParseTreeWalker.DEFAULT.walk(
      new (class extends CnxListener {
        override enterAssignmentTarget = (
          ctx: Parser.AssignmentTargetContext,
        ): void => {
          found ??= ctx;
        };
      })(),
      tree,
    );
    expect(found).not.toBeNull();
    return OperandTyper.chainOf(
      SyntaxLowering.assignmentTarget(found!),
      view({ ...context, sourceFile: "test.cnx" }),
    );
  }

  it("types each operation of a target, with its subscript kind", () => {
    const chain = targetOf(`struct P { u8[4] data; u32 word; }
void main() {
    mut P p;
    p.data[2] <- 1;
}`);
    expect(chain.root?.kind).toBe("local");
    expect(
      chain.steps.map((step) => [
        step.before?.typeName ?? null,
        step.subscript,
        step.after?.typeName ?? null,
        step.after?.dimensions,
      ]),
    ).toEqual([
      ["P", null, "u8", [4]],
      ["u8", "array_element", "u8", []],
    ]);
  });

  it("classifies a subscript on a scalar field as a bit", () => {
    const chain = targetOf(`struct P { u32 word; }
void main() {
    mut P p;
    p.word[3] <- true;
}`);
    expect(chain.steps.at(-1)?.subscript).toBe("bit_range");
  });

  // #2158/#2185: the register member a step's prefix is, however the
  // register is spelled -- the one answer the classifier and handlers read
  describe("the register member a step reads from", () => {
    const declarations = `register MotorController {
    0x00 rw u8 CTRL,
}
    MotorController MOTOR(0x40000000);
scope Drive {
    register PwmChannel {
        0x04 w1c u8 FLAGS,
    }
    PwmChannel PWM(0x40001000);
    public void bare() { %BODY% }
}
`;
    const lastOf = (body: string) =>
      targetOf(declarations.replace("%BODY%", body)).steps.at(-1);

    it.each([
      [
        "a scope's own bare register",
        "PWM.FLAGS[0] <- true;",
        "Drive__PWM__FLAGS",
        "Drive__PWM",
      ],
      [
        "this.",
        "this.PWM.FLAGS[0] <- true;",
        "Drive__PWM__FLAGS",
        "Drive__PWM",
      ],
      [
        "the scope's name",
        "Drive.PWM.FLAGS[0] <- true;",
        "Drive__PWM__FLAGS",
        "Drive__PWM",
      ],
      ["a global register", "MOTOR.CTRL[1] <- true;", "MOTOR__CTRL", "MOTOR"],
      ["global.", "global.MOTOR.CTRL[1] <- true;", "MOTOR__CTRL", "MOTOR"],
    ])("names the member through %s", (_, body, member, register) => {
      const step = lastOf(body);
      expect(step?.beforeRegisterMember).toBe(member);
      expect(step?.beforeRegister).toBe(register);
      expect(step?.subscript).toBe("bit_range");
    });

    // #2275: `this.` through a scope spanned from an un-included file still
    // reaches a register this file's view does not type (`global.` cannot:
    // E0427); the member is still named. Retire with that fix
    it("names a member this file's view does not type", () => {
      const step = targetOf(
        declarations.replace("%BODY%", "global.MOTOR.CTRL[1] <- true;"),
        (ctx) => ({
          ...ctx,
          symbols: { ...ctx.symbols, registerMemberCTypes: new Map() },
        }),
      ).steps.at(-1);
      expect(step?.beforeRegisterMember).toBe("MOTOR__CTRL");
      expect(step?.beforeRegister).toBe("MOTOR");
      expect(step?.before?.typeName).toBeNull();
    });

    it("names the member a bitmap field of a register member is in", () => {
      const step = targetOf(`bitmap8 Control { A, B, Mode[3], C, D, E }
scope Drive {
    register PwmChannel {
        0x00 rw Control CTRL,
    }
    PwmChannel PWM(0x40001000);
    public void bare() { PWM.CTRL.Mode <- 2; }
}
`).steps.at(-1);
      expect(step?.member).toBe("Mode");
      expect(step?.beforeRegisterMember).toBe("Drive__PWM__CTRL");
      expect(step?.beforeRegister).toBe("Drive__PWM");
      expect(step?.before?.bitmapTypeName).toBe("Control");
    });

    it("names no member for a struct's field", () => {
      const step = targetOf(`struct P { u8 word; }
void main() {
    mut P p;
    p.word[3] <- true;
}`).steps.at(-1);
      expect(step?.beforeRegisterMember).toBeNull();
    });

    it("records the name a member step reads", () => {
      const steps = targetOf(`struct P { u8 word; }
void main() {
    mut P p;
    p.word <- 1;
}`).steps;
      expect(steps.map((step) => step.member)).toEqual(["word"]);
    });
  });

  describe("a subscript's kind on a C or C++ header's value (S25)", () => {
    /** The subscript kind of `r`'s initializer, a postfix chain */
    function subscriptOf(
      body: string,
      table: SymbolTable,
    ): TSubscriptKind | null {
      return lastStepOf(inMain(body), "r", table)?.subscript ?? null;
    }

    /** The last step of the postfix chain that initializes `name` */
    function lastStepOf(source: string, name: string, table: SymbolTable) {
      const { node, ctx, nodeOf } = initializerOf(source, name, table);
      const postfix = ExpressionUnwrapper.getPostfixExpression(node);
      expect(postfix).not.toBeNull();
      return OperandTyper.chainOf(nodeOf(postfix!), ctx).steps.at(-1);
    }

    const c = header(`#include <stdint.h>
extern uint32_t word;
extern uint8_t buf[];
extern uint8_t *ptr;
extern float cf;
typedef struct { uint8_t v; } pod_t;
extern pod_t pod;`);

    it.each([
      ["a scalar integer is bits (ADR-024)", "bool r <- word[4];", "bit_range"],
      ["an unsized array is elements", "u8 r <- buf[3];", "array_element"],
      ["a pointer is elements", "u8 r <- ptr[1];", "array_element"],
      // #1760 review: a header float is a float (ADR-024), and a float's
      // subscript is a bit (ADR-007). This row said "left to C", and C got
      // `cf[1]`, a subscript of a float, which it rejects
      ["a float is bits (ADR-007)", "bool r <- cf[1];", "bit_range"],
      [
        "a struct is not indexable (ADR-007)",
        "u8 r <- pod[1];",
        "not_indexable",
      ],
    ])("%s", (_why, body, expected) => {
      expect(subscriptOf(body, c)).toBe(expected);
    });

    it("leaves a C++ type's own operator[] to C++", () => {
      const cpp = header(
        `#include <stdint.h>
struct Frame { uint8_t data[4]; uint8_t operator[](int i) const; };
extern Frame frame;
template <typename T> class Vector { public: T operator[](uint32_t i) const; };`,
        true,
      );
      expect(subscriptOf("u8 r <- frame[2];", cpp)).toBe("array_element");
      // A cnx declaration of a template's instance, which the typer cannot
      // read (#2497 review: `mine[2]` was `((mine >> 2U) & 0x1U)`)
      expect(subscriptOf("Vector<uint32_t> v;\nu32 r <- v[2];", cpp)).toBe(
        "array_element",
      );
    });

    // #1609 review: only a header's own variable was left to C++. A class's
    // value a cnx declaration holds was bit-indexed.
    describe("on a cnx declaration of a C++ class", () => {
      const classes = header(
        `#include <stdint.h>
class Address { public: operator uint32_t() const; uint8_t operator[](int i) const; };
typedef Address address_t;
typedef Address pair_t[2];
extern Address shared[2];
extern uint32_t words[2];`,
        true,
      );

      it.each([
        ["a value", "Address a;\nu8 r <- a[1];", "array_element"],
        ["a typedef of it", "address_t a;\nu8 r <- a[1];", "array_element"],
        ["a cnx array", "Address[2] a;\nu8 r <- a[1][3];", "array_element"],
        ["a typedef array", "pair_t a;\nu8 r <- a[1][3];", "array_element"],
        ["a header's array", "u8 r <- shared[1][3];", "array_element"],
        // Control: an integer the same header declares keeps its bits
        ["a header's integers", "bool r <- words[1][3];", "bit_range"],
      ])("%s", (_why, body, expected) => {
        expect(subscriptOf(body, classes)).toBe(expected);
      });
    });

    // #1760 review: the rows above assert the subscript's KIND only, which is
    // how an element with no dimensions came to be typed `char` unnoticed.
    it("types no dimensionless header element as a character", () => {
      /** The typer's answer for `r`'s initializer, after its last subscript */
      function elementOf(body: string, table: SymbolTable) {
        return lastStepOf(inMain(body), "r", table)?.after ?? null;
      }
      expect(elementOf("u8 r <- pod[1];", c)).toBeNull();
      const cpp = header(
        `#include <stdint.h>
struct Frame { uint8_t data[4]; uint8_t operator[](int i) const; };
extern Frame frame;`,
        true,
      );
      expect(elementOf("u8 r <- frame[2];", cpp)).toBeNull();
      // Control: a string's element is a character
      expect(
        elementOf('string<4> s <- "ab";\nchar r <- s[0];', new SymbolTable()),
      ).toMatchObject({ category: "character" });
    });

    it("keeps a cnx scalar's subscript a bit", () => {
      // The control: the header rule does not reach cnx's own values
      expect(
        subscriptOf("u32 w <- 16;\nbool r <- w[4];", new SymbolTable()),
      ).toBe("bit_range");
    });

    // #2498: such an element has no bits cnx sees, so the subscript after it
    // reads what it points to
    describe("on an element of an array of C pointers (#2498)", () => {
      const arrays = header(`#include <stdint.h>
typedef VENDOR_INT vendor_count_t;
typedef const uint8_t *bytes_t;
typedef const uint8_t *pair_t[2];
extern const uint8_t *lines[2];
extern bytes_t rows[2];
extern pair_t pair;
extern uint32_t words[2];
extern vendor_count_t counts[2];`);

      it.each([
        ["a header's array", "u8 r <- lines[1][3];", "array_element"],
        ["an array of a typedef", "u8 r <- rows[1][3];", "array_element"],
        ["a typedef of an array", "u8 r <- pair[1][3];", "array_element"],
        [
          "a cnx array",
          "bytes_t[2] mine;\nu8 r <- mine[1][3];",
          "array_element",
        ],
        // Controls: an integer's bits stay bits, one a macro names included
        ["header integers", "bool r <- words[1][3];", "bit_range"],
        ["integers a macro names", "bool r <- counts[1][3];", "bit_range"],
        ["cnx integers", "u32[2] own;\nbool r <- own[1][3];", "bit_range"],
      ])("%s", (_why, body, expected) => {
        expect(subscriptOf(body, arrays)).toBe(expected);
      });
    });

    // #2497: a cnx declaration of a header type the typer cannot read, such
    // as a pointer typedef, is subscripted as the header's own value of that
    // type is: an element, as `ptr[1]` above is.
    describe("on a cnx declaration of a header type (#2497)", () => {
      const typedefs = header(`#include <stdint.h>
typedef const uint8_t *bytes_t;
typedef bytes_t bytes2_t;
typedef uint32_t reg_t;
typedef enum { MODE_A, MODE_B } mode_t;`);

      it.each([
        [
          "a pointer typedef's local is elements",
          "bytes_t p;\nu8 r <- p[1];",
          "array_element",
        ],
        [
          "a typedef of a pointer typedef is elements",
          "bytes2_t p;\nu8 r <- p[1];",
          "array_element",
        ],
        [
          "an integer typedef's local is bits (ADR-024)",
          "reg_t w <- 5;\nbool r <- w[4];",
          "bit_range",
        ],
        [
          "an enum typedef's local is not indexable",
          "mode_t m <- MODE_A;\nbool r <- m[0];",
          "not_indexable",
        ],
      ])("%s", (_why, body, expected) => {
        expect(subscriptOf(body, typedefs)).toBe(expected);
      });

      it("is elements on a cnx struct's field, a parameter and a function's result", () => {
        const source = `struct Rec {
    bytes_t data;
}
bytes_t give(bytes_t p) {
    return p;
}
void f(Rec rec, bytes_t p) {
    u8 r <- rec.data[1];
    u8 q <- p[2];
    u8 s <- give(p)[3];
}`;
        for (const name of ["r", "q", "s"]) {
          const step = lastStepOf(source, name, typedefs);
          expect(step?.subscript).toBe("array_element");
          // The typer cannot see into the pointee, as for a header `T*`
          expect(step?.after).toBeNull();
        }
      });
    });
  });

  it("consumes a this. root's first member", () => {
    const chain = targetOf(`scope S {
    mut u16[3] vals;
    public void f() {
        this.vals[0] <- 1;
    }
}`);
    expect(chain.root).toMatchObject({ kind: "variable" });
    expect(chain.steps.map((step) => step.subscript)).toEqual([
      "array_element",
    ]);
  });
});

// #1760 review: whether `.name` reads a property or a field named like one is
// the typer's, recorded on the step for 2.1 and render (ADR-058)
describe("OperandTyper.chainOf: a field named like a property", () => {
  function lastStep(body: string, table: SymbolTable, decls = "") {
    const { node, ctx, nodeOf } = initializerOf(
      `${decls}${inMain(body)}`,
      "r",
      table,
    );
    const postfix = ExpressionUnwrapper.getPostfixExpression(node);
    expect(postfix).not.toBeNull();
    return OperandTyper.chainOf(nodeOf(postfix!), ctx).steps.at(-1);
  }

  it("types a cnx struct's field as the field", () => {
    const step = lastStep(
      "u32 r <- b.length;",
      new SymbolTable(),
      "struct Buf {\n    u32 length;\n}\nBuf b;\n",
    );
    expect(step?.property).toBeNull();
    expect(step?.after).toMatchObject({ typeName: "u32" });
  });

  it("types a header struct's field as the field", () => {
    const c = header(`#include <stdint.h>
typedef struct { uint32_t size; } ring_t;
extern ring_t ring;`);
    const step = lastStep("u32 r <- ring.size;", c);
    expect(step?.property).toBeNull();
    expect(step?.after).toMatchObject({ typeName: "u32" });
  });

  it("reads the property of a value that declares no such field", () => {
    const step = lastStep(
      'string<8> name <- "ab";\nu32 r <- name.value_char_count;',
      new SymbolTable(),
    );
    expect(step?.property).toBe("value_char_count");
  });
});

// #2724, #2727: evaluating an expression has a side effect wherever a child
// that is evaluated has one -- a cast's operand, a comparison's operands, a
// ternary's condition and a shift's count included -- and a call counts
// whether or not the typer can type it. An operation's stored type carries
// the same answer.
describe("OperandTyper.hasSideEffect: every child that is evaluated (#2724, #2727)", () => {
  const declarations = `mut u32 calls <- 0;
volatile mut u8 v <- 0;
u8 plain <- 0;
u8[4] table <- [1, 2, 3, 4];
u8 next() {
    calls +<- 1;
    return 1;
}
`;
  /** The test's answer for `r`'s initializer, and the typer's where it types it */
  const answersFor = (
    declaration: string,
  ): { found: boolean; typed: boolean | null } => {
    const { node, ctx, nodeOf } = initializerOf(
      `${declarations}void main() {\n    ${declaration}\n}`,
      "r",
    );
    const expression = nodeOf(node as ParserRuleContext);
    return {
      found: OperandTyper.hasSideEffect(expression, ctx),
      typed: OperandTyper.typeOf(expression, ctx)?.hasSideEffect ?? null,
    };
  };

  it.each([
    [
      "a call under a cast",
      "u8 r <- (u8)(next() > 0);",
      "u8 r <- (u8)(plain > 0);",
    ],
    [
      "a call the typer cannot type, as a cast's whole operand",
      "f32 r <- (f32)mystery();",
      "f32 r <- (f32)plain;",
    ],
    [
      "a call the typer cannot type, under two casts",
      "u8 r <- (u8)((f32)(1.0 + mystery()));",
      "u8 r <- (u8)((f32)(1.0 + 2.0));",
    ],
    [
      "a volatile read in a comparison",
      "bool r <- v > 0;",
      "bool r <- plain > 0;",
    ],
    [
      "a volatile read in a ternary's condition",
      "u8 r <- (v > 0) ? 1 : 0;",
      "u8 r <- (plain > 0) ? 1 : 0;",
    ],
    [
      "a volatile read in a shift's count",
      "u32 r <- 1 << v;",
      "u32 r <- 1 << plain;",
    ],
    // The positions a call was always found in stay found
    [
      "a call in an arithmetic operand",
      "u8 r <- plain + next();",
      "u8 r <- plain + plain;",
    ],
    ["a call under a unary operator", "u8 r <- ~next();", "u8 r <- ~plain;"],
    ["a bracketed call", "u8 r <- (next());", "u8 r <- (plain);"],
    [
      "a call in a ternary's arm",
      "u8 r <- (plain > 0) ? next() : 0;",
      "u8 r <- (plain > 0) ? plain : 0;",
    ],
    [
      "a call in a subscript's index",
      "u8 r <- table[next()];",
      "u8 r <- table[plain];",
    ],
  ])("finds %s, and nothing in its control", (_position, flagged, control) => {
    const side = answersFor(flagged);
    expect(side.found).toBe(true);
    // Where the typer types the expression, it carries the same answer
    expect(side.typed ?? side.found).toBe(true);
    const pure = answersFor(control);
    expect(pure.found).toBe(false);
    expect(pure.typed ?? pure.found).toBe(false);
  });
});

describe("OperandTyper.typeOf: a header's function pointer (#2065, #2543)", () => {
  const pointers = header(
    [
      "#include <stdint.h>",
      "typedef uint32_t (*op_fn)(uint32_t);",
      "extern uint32_t (*g_op)(uint32_t);",
      "extern op_fn g_typed;",
      "extern op_fn g_ops[2];",
      "extern const char* (*g_make)(void);",
      "extern uint32_t g_count;",
      "typedef struct { float (*read)(int channel); op_fn op; uint32_t n;",
      "  op_fn ops[2]; float (*reads[2][3])(int channel); uint32_t ns[2]; } Driver;",
      "extern Driver drv;",
    ].join("\n"),
  );
  const typed = (expr: string) =>
    typeOf(inMain(`u32 r <- ${expr};`), "r", pointers);

  it.each([
    ["an inline variable", "g_op", "uint32_t (*)(uint32_t)"],
    ["a variable of a typedef", "g_typed", "op_fn"],
    ["global. before a variable", "global.g_op", "uint32_t (*)(uint32_t)"],
    ["a pointer-returning variable", "g_make", "const char* (*)(void)"],
    ["an array's element", "g_ops[1]", "op_fn"],
    ["an inline field", "drv.read", "float (*)(int channel)"],
    ["a field of a typedef", "drv.op", "op_fn"],
    ["an array field's element", "drv.ops[1]", "op_fn"],
    [
      "an inline array field's element",
      "drv.reads[1][2]",
      "float (*)(int channel)",
    ],
  ])("%s is a function value: %s", (_, expr, typeName) => {
    expect(typed(expr)).toMatchObject({ typeName, functionPointer: true });
  });

  it.each([
    ["a variable's call", "g_op(4)", "u32"],
    ["a typedef variable's call", "g_typed(4)", "u32"],
    ["a field's call", "drv.op(4)", "u32"],
    // #1498 review: an element of a header's array of them was untyped
    ["an array element's call", "g_ops[1](4)", "u32"],
    // As was an element of a struct's array of them
    ["an array field's element's call", "drv.ops[1](4)", "u32"],
    ["an inline array field's element's call", "drv.reads[1][2](4)", "f32"],
  ])("%s is its result: %s", (_, expr, typeName) => {
    const t = typed(expr);
    expect(t).toMatchObject({ typeName, hasSideEffect: true });
    expect(t?.functionPointer).toBeUndefined();
  });

  it.each([
    ["a number variable", "g_count", "u32"],
    ["a number field", "drv.n", "u32"],
    ["an array field's number", "drv.ns[1]", "u32"],
  ])("%s stays a number: %s", (_, expr, typeName) => {
    expect(typed(expr)).toMatchObject({ typeName });
    expect(typed(expr)?.functionPointer).toBeUndefined();
  });

  // #2543: a variable is recorded with its function pointer's type, the
  // return's `const` included
  it("records a const-returning variable's type whole", () => {
    expect(ForeignTypeFacts.functionPointerVariable("g_make", pointers)).toBe(
      "const char* (*)(void)",
    );
  });

  it.each([
    ["g_ops", "op_fn", [2]],
    ["drv.ops", "op_fn", [2]],
    ["drv.reads", "float (*)(int channel)", [2, 3]],
    ["drv.reads[1]", "float (*)(int channel)", [3]],
  ])(
    "an array of function pointers keeps its dimensions: %s",
    (expr, typeName, dimensions) => {
      expect(typed(expr)).toMatchObject({
        typeName,
        dimensions,
        functionPointer: true,
      });
    },
  );
});

describe("OperandTyper.typeOf: values the typer once left untyped (#1498)", () => {
  it("types a safe-division call's result as a bool", () => {
    const t = typeOf(
      "mut u16 q;\n" + inMain("u16 a <- 1;\nbool r <- safe_div(q, a, a, 0);"),
    );
    expect(t).toMatchObject({ typeName: "bool", category: "boolean" });
  });

  it("types a safe-modulo call's result as a bool", () => {
    const t = typeOf(
      "mut u16 q;\n" + inMain("u16 a <- 1;\nbool r <- safe_mod(q, a, a, 0);"),
    );
    expect(t).toMatchObject({ typeName: "bool", category: "boolean" });
  });

  it("leaves a call of another name no header declares untyped", () => {
    expect(typeOf(inMain("u32 r <- mystery(1);"))).toBeNull();
  });

  it("types a whole register instance as its register type", () => {
    const source = [
      "register Uart {",
      "    DR: rw u32 @ 0x00,",
      "}",
      "Uart UART0(0x40001000);",
      "void send(Uart u) {",
      "    u32 r <- u.DR;",
      "}",
      inMain("Uart r <- UART0;"),
    ].join("\n");
    expect(typeOf(source)).toMatchObject({ typeName: "Uart" });
  });

  it("types an ISR as a function pointer", () => {
    const t = typeOf(
      "void tick() { }\nISR h <- tick;\n" + inMain("ISR r <- h;"),
    );
    expect(t).toMatchObject({ typeName: "ISR", functionPointer: true });
  });

  it("types a declaration of a C function-pointer typedef, and its call", () => {
    const table = header(
      "typedef float (*getter_t)(void);\nextern getter_t g_get;",
    );
    const through = (expr: string) =>
      typeOf(
        `f32 through(getter_t g) {\n    f32 r <- ${expr};\n    return r;\n}`,
        "r",
        table,
      );
    expect(
      typeOf("void f(getter_t g) {\n    getter_t r <- g;\n}", "r", table),
    ).toMatchObject({ typeName: "getter_t", functionPointer: true });
    expect(through("g()")).toMatchObject({
      typeName: "f32",
      hasSideEffect: true,
    });
  });
});
