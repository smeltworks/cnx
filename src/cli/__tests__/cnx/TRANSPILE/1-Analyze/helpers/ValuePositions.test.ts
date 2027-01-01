/**
 * #1754: 2.1 decides once the type each value site lands a value in -- its
 * destination -- and stores it on the site, for 2.1's checks and 2.2's
 * spelling to read alike.
 */
import { describe, expect, it } from "vitest";
import ValuePositions from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import StatementNodes from "../../../../../../cnx/utils/StatementNodes";
import testAnalysisContextFor from "../testAnalysisContextFor";
import headerFlagsTable from "../headerFlagsTable";
import SymbolTable from "../../../../../../cnx/PARSE/3-Declare/SymbolTable";
import ESourceLanguage from "../../../../../../cnx/utils/types/ESourceLanguage";
import TestSourceSpan from "../../../../../../cnx/types/__testUtils__/testSourceSpan";
import testOperandType from "../../../../../../cnx/types/__testUtils__/testOperandType";
import type IOperandType from "../../../../../../cnx/types/IOperandType";

/** Each distinct site the walk recorded: its kind, and its destination's type */
const destinations = (
  source: string,
  helpers?: Record<string, string>,
): Array<{ kind: string; destination: string | null }> => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
    helpers,
  });
  const { sites } = ValuePositions.of(syntax, context);
  return [...new Set(sites.values())].map((at) => ({
    kind: at.site.kind,
    destination: at.destination?.typeName ?? null,
  }));
};

describe("ValuePositions -- each site's destination type", () => {
  // #2160 review: ADR-044's clamp decides from the type a target writes. With
  // no step, that is the root of the chain walk -- the variable's own type,
  // its overflow behavior with it -- for `x`, `this.x` and `global.x`
  it("records a bare, a global. and a this. target's own type, with its behavior, as an assignment's destination", () => {
    const { syntax, context } = testAnalysisContextFor(
      [
        "wrap u8 w <- 0;",
        "clamp u8 c <- 0;",
        "scope S {",
        "    wrap u8 m <- 0;",
        "    public void f() {",
        "        this.m <- 1;",
        "    }",
        "}",
        "void f() {",
        "    w <- 1;",
        "    global.c <- 1;",
        "}",
      ].join("\n"),
      { cppMode: false },
    );
    const { sites } = ValuePositions.of(syntax, context);
    const written = syntax.members
      .flatMap((entry) => StatementNodes.assignments(entry.declaration))
      .map((site) => ValuePositions.assignedTo(sites, site));

    expect(written.map((t) => [t?.typeName, t?.overflow])).toEqual([
      ["u8", "wrap"],
      ["u8", "wrap"],
      ["u8", "clamp"],
    ]);
  });

  // #1754 review: an assignment's destination is read through one accessor,
  // which refuses a value the walk never reached rather than reading it as
  // "no destination"
  it("reads an assignment's destination off its value's site, and refuses an assignment the walk never placed", () => {
    const { syntax, context } = testAnalysisContextFor(
      "void f(mut u16 n) {\n    n <- 1;\n}\n",
      { cppMode: false },
    );
    const { sites } = ValuePositions.of(syntax, context);
    const [site] = syntax.members.flatMap((entry) =>
      StatementNodes.assignments(entry.declaration),
    );
    expect(ValuePositions.assignedTo(sites, site)?.typeName).toBe("u16");
    expect(() => ValuePositions.assignedTo(new Map(), site)).toThrow(
      "2.1's value walk gave this value a site",
    );
  });

  it("records the declared type as an initializer's destination", () => {
    expect(destinations("void t() {\n    u16 x <- 5;\n}\n")).toContainEqual({
      kind: "declaration",
      destination: "u16",
    });
  });

  it("records the parameter's type for an argument to a function declared in an included file", () => {
    expect(
      destinations("void t() {\n    take(7);\n}\n", {
        "lib.cnx": "void take(u16 v) {\n}\n",
      }),
    ).toContainEqual({ kind: "argument", destination: "u16" });
  });

  it("records the return type for a return", () => {
    expect(destinations("u8 t() {\n    return 1;\n}\n")).toContainEqual({
      kind: "return",
      destination: "u8",
    });
  });

  it("records the target's type for an assignment's value", () => {
    expect(
      destinations("void t(mut u32 n) {\n    n <- 5;\n}\n"),
    ).toContainEqual({ kind: "assignment", destination: "u32" });
  });

  it("records the field's type for a field of a struct declared in an included file", () => {
    expect(
      destinations("void t() {\n    Point p <- {x: 1, y: 2};\n}\n", {
        "geo.cnx": "struct Point {\n    i16 x;\n    i16 y;\n}\n",
      }),
    ).toContainEqual({ kind: "field", destination: "i16" });
  });

  // #1754 review: whether an initializer builds a header's struct is decided
  // once, on each of its fields' sites, for the checks that judge a header
  // field by the header's rules
  it("records on each field's site whether its initializer builds a header's struct", () => {
    const { syntax, context } = testAnalysisContextFor(
      [
        "struct Local {",
        "    u8 whole;",
        "}",
        "void t() {",
        "    HeaderFlags h <- { whole: 200, part: 5 };",
        "    Local l <- { whole: 200 };",
        "}",
      ].join("\n"),
      { symbolTable: headerFlagsTable(), cppMode: false },
    );
    const { sites } = ValuePositions.of(syntax, context);
    const fields = [...new Set(sites.values())].flatMap((at) =>
      at.site.kind === "field"
        ? [
            [
              at.site.field,
              at.site.buildsHeaderStruct,
              at.destination?.typeName,
            ],
          ]
        : [],
    );
    expect(fields).toEqual([
      ["whole", true, "u8"],
      ["part", true, "u8"],
      ["whole", false, "u8"],
    ]);
  });

  // #1754 review: the struct an initializer builds is named from the element
  // its position settled, not from the position's text. A whole array
  // settles no element, and a scalar names no header struct, so neither
  // types its fields. The single `Cfg` beside them is the control.
  it("names the struct an initializer builds from the element its position settled", () => {
    const { syntax, context } = testAnalysisContextFor(
      [
        "struct Cfg {",
        "    u8 word;",
        "}",
        "struct Batch {",
        "    Cfg[2] items;",
        "    Cfg one;",
        "}",
        "void t() {",
        "    Batch b <- { items: { word: 1 }, one: { word: 2 } };",
        "    u32 x <- { x: 3 };",
        "}",
      ].join("\n"),
      { cppMode: false },
    );
    const { sites } = ValuePositions.of(syntax, context);
    const fields = [...new Set(sites.values())].flatMap((at) =>
      at.site.kind === "field"
        ? [
            [
              at.site.field,
              at.site.buildsHeaderStruct,
              at.destination?.typeName ?? null,
            ],
          ]
        : [],
    );
    expect(fields).toEqual([
      ["items", false, "Cfg"],
      ["word", false, null],
      ["one", false, "Cfg"],
      ["word", false, "u8"],
      ["x", false, null],
    ]);
  });

  it("records no destination for a comparison operand", () => {
    const found = destinations(
      "void t(u8 a, u8 b) {\n    bool c <- a < b;\n}\n",
    );
    expect(found).toContainEqual({ kind: "comparison", destination: null });
    // The control: the comparison's own site has one
    expect(found).toContainEqual({ kind: "declaration", destination: "bool" });
  });
});

/** Facts a test must never need: the position is projected from its type */
const neverAsked = (): never => {
  throw new Error("the position read the syntax although a type was settled");
};

// #1754 review: a position's type facts are projected from the one type its
// site settled, so the two cannot disagree. The spelling is the author's
// wherever it writes each settled size, and the element's where a C array
// typedef hides them.
describe("ValuePositions.projectedFromSettled", () => {
  it("keeps the written spelling where it writes each settled size", () => {
    expect(
      ValuePositions.projectedFromSettled("Byte", testOperandType("u8", [])),
    ).toEqual({ typeText: "Byte", isArray: false, dimensions: [] });
    expect(
      ValuePositions.projectedFromSettled(
        "Byte[2][2]",
        testOperandType("u8", [2, 2]),
      ),
    ).toEqual({ typeText: "Byte[2][2]", isArray: true, dimensions: [2, 2] });
  });

  it("spells the settled element where a C array typedef hides its sizes", () => {
    expect(
      ValuePositions.projectedFromSettled("Buf", testOperandType("u8", [4])),
    ).toEqual({ typeText: "u8", isArray: true, dimensions: [4] });
    expect(
      ValuePositions.projectedFromSettled(
        "Buf[2]",
        testOperandType("u8", [2, 4]),
      ),
    ).toEqual({ typeText: "u8", isArray: true, dimensions: [2, 4] });
  });

  it("spells the settled element where nothing is written", () => {
    expect(
      ValuePositions.projectedFromSettled(null, testOperandType("u8", [4])),
    ).toEqual({ typeText: "u8", isArray: true, dimensions: [4] });
  });
});

describe("ValuePositions.settledShape", () => {
  it("takes a whole array, with its sizes, where the settled type has them", () => {
    expect(ValuePositions.settledShape(testOperandType("u8", [2, 4]))).toEqual({
      isArray: true,
      dimensions: [2, 4],
    });
  });

  it("takes no whole array where the settled type has no sizes", () => {
    expect(ValuePositions.settledShape(testOperandType("u8", []))).toEqual({
      isArray: false,
      dimensions: [],
    });
  });
});

describe("ValuePositions.projected", () => {
  // A caller that does not know whether its type is settled: one whose type
  // is settled calls `projectedFromSettled`, and a fallback does not compile
  it("reads a settled type's facts from that type, never from the syntax", () => {
    expect(
      ValuePositions.projected<IOperandType | null>(
        "Buf",
        testOperandType("u8", [4]),
        neverAsked,
      ),
    ).toEqual({ typeText: "u8", isArray: true, dimensions: [4] });
  });

  it("keeps the written facts where 2.1 settles no type", () => {
    expect(
      ValuePositions.projected("string<8>[3]", null, () => ({
        isArray: true,
        dimensions: [3],
      })),
    ).toEqual({ typeText: "string<8>[3]", isArray: true, dimensions: [3] });
  });
});

describe("ValuePositions -- a C header's array typedef", () => {
  // #1754 review (thread 360): `bytes_t` names `uint8_t[3]`, which its
  // spelling does not show. A declaration's, a field's and a parameter's
  // position each take a whole array of three, as a `u8[3]`'s does.
  it("takes a whole array at a declaration, a field and a parameter, as its u8[3] twin does", () => {
    const table = new SymbolTable();
    table.addCSymbol({
      name: "bytes_t",
      kind: "type",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "bytes.h",
      span: TestSourceSpan.at(1),
      visibility: "public",
      type: "uint8_t",
      arrayDimensions: [3],
    });
    const { syntax, context } = testAnalysisContextFor(
      [
        "struct Packet {",
        "    bytes_t data;",
        "}",
        "void take(bytes_t values) {",
        "}",
        "void t() {",
        "    bytes_t local <- [1, 2, 3];",
        "    Packet p <- { data: [1, 2, 3] };",
        "    take([1, 2, 3]);",
        "    u8[3] twin <- [1, 2, 3];",
        "}",
      ].join("\n"),
      { symbolTable: table, cppMode: false },
    );
    const { positions, sites } = ValuePositions.of(syntax, context);
    const lists = [...positions].flatMap(([value, at]) =>
      value.kind === "arrayInitializer" && at.listDepth === 0
        ? [
            [
              sites.get(value)?.site.kind,
              at.typeText,
              at.isArray,
              at.dimensions,
            ],
          ]
        : [],
    );
    expect(lists).toEqual([
      ["declaration", "u8", true, [3]],
      ["field", "u8", true, [3]],
      ["argument", "u8", true, [3]],
      ["declaration", "u8[3]", true, [3]],
    ]);
  });
});

describe("ValuePositions.landingOf (#1498)", () => {
  // A list's element lands in one element of the place it fills, so each
  // list it stands in drops one dimension, outermost first
  const grid = testOperandType("u8", [2, 3]);
  const at = (listDepth: number) => ({
    typeText: "u8",
    isArray: true,
    dimensions: [2, 3],
    isDeclaration: true,
    listDepth,
    supplied: false,
  });

  it("is the whole place outside any list", () => {
    expect(ValuePositions.landingOf(grid, at(0)).dimensions).toEqual([2, 3]);
  });

  it("is a row inside one list", () => {
    expect(ValuePositions.landingOf(grid, at(1)).dimensions).toEqual([3]);
  });

  it("is one element inside two lists", () => {
    expect(ValuePositions.landingOf(grid, at(2)).dimensions).toEqual([]);
  });
});

describe("ValuePositions -- a C function's parameter that points to a function (#1498)", () => {
  // `int32_t (*transform)(int32_t)` records `int32_t`, what its function
  // returns, as its type: the place takes a function, never an int32_t. The
  // plain `int32_t value` beside it is the control.
  it("takes a function at the pointer, and its own type at a plain parameter", () => {
    const table = new SymbolTable();
    table.addCSymbol({
      name: "apply",
      kind: "function",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "apply.h",
      span: TestSourceSpan.at(1),
      visibility: "public",
      type: "int32_t",
      parameters: [
        {
          name: "transform",
          type: "int32_t",
          isConst: false,
          isArray: false,
          isNestedDeclarator: true,
          isFunctionPointer: true,
          functionParameters: "(int32_t)",
        },
        { name: "value", type: "int32_t", isConst: false, isArray: false },
      ],
      parameterList: "int32_t (*transform)(int32_t), int32_t value",
    });
    const { syntax, context } = testAnalysisContextFor(
      ["void t(i32 count) {", "    i32 r <- apply(count, 3);", "}"].join("\n"),
      { symbolTable: table, cppMode: false },
    );
    const { positions, sites } = ValuePositions.of(syntax, context);
    const parameters = [...sites].flatMap(([value, at]) =>
      at.site.kind === "argument"
        ? [
            [
              value.written,
              ValuePositions.at(positions, value).typeText,
              at.destination?.typeName,
              at.destination?.functionPointer ?? false,
            ],
          ]
        : [],
    );
    expect(parameters).toEqual([
      ["count", "function pointer", "int32_t (*)(int32_t)", true],
      ["3", "int32_t", "i32", false],
    ]);
  });
});
