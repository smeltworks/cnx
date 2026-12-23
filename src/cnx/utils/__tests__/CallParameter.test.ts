import { describe, expect, it } from "vitest";

import CallParameter from "../CallParameter";
import TTypeUtils from "../TTypeUtils";
import ESourceLanguage from "../types/ESourceLanguage";
import SymbolTable from "../../PARSE/3-Declare/SymbolTable";
import TestSymbolUtils from "../../PARSE/3-Declare/cnx/__tests__/testSymbolUtils";
import TestSourceSpan from "../../types/__testUtils__/testSourceSpan";
import type IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import type ICParameterInfo from "../../types/symbols/c/ICParameterInfo";

/** A C function `name` taking the one parameter `parameter`, as written */
const cFunction = (
  table: SymbolTable,
  name: string,
  parameterList: string,
  parameter: ICParameterInfo,
): void => {
  table.addCSymbol({
    name,
    kind: "function",
    sourceLanguage: ESourceLanguage.C,
    sourceFile: "c.h",
    span: TestSourceSpan.at(1),
    visibility: "public",
    type: "uint32_t",
    parameters: [parameter],
    parameterList,
  });
};

/** The names a run declares: `table`'s, and no header integer typedef */
const namesIn = (table: SymbolTable) => ({
  symbolTable: table,
  program: { headerIntegerType: () => null },
});

// #2205 (ADR-035): an array parameter is the place a whole array lands in, of
// its sizes; its element is the values it holds, a pointer's pointee `const`
// kept
describe("CallParameter.destination", () => {
  it("reads a C array parameter's sizes and the values its elements hold", () => {
    const table = new SymbolTable();
    cFunction(table, "names", "const char *const n[2]", {
      name: "n",
      type: "char*",
      isConst: true,
      isArray: true,
      arrayDimensions: [2],
      constPointerElement: true,
    });
    cFunction(table, "bytes", "const uint8_t b[]", {
      name: "b",
      type: "uint8_t",
      isConst: true,
      isArray: true,
      arrayDimensions: [""],
    });
    // `uint8_t (**rows)[4]`, a declarator 1.2 reads no size of
    cFunction(table, "rows", "uint8_t (**r)[4]", {
      name: "r",
      type: "uint8_t*",
      isConst: false,
      isArray: true,
      isNestedDeclarator: true,
    });
    cFunction(table, "count", "uint32_t c", {
      name: "c",
      type: "uint32_t",
      isConst: false,
      isArray: false,
    });
    // `const char label[16]`: C reads text through a `char` array
    cFunction(table, "label", "const char l[16]", {
      name: "l",
      type: "char",
      isConst: true,
      isArray: true,
      arrayDimensions: [16],
    });
    expect(
      CallParameter.destination("names", 0, namesIn(table), 1, false),
    ).toEqual({
      baseType: "const char*",
      dimensions: [2],
    });
    // `[]` is a size nothing writes
    expect(
      CallParameter.destination("bytes", 0, namesIn(table), 1, false),
    ).toEqual({
      baseType: "uint8_t",
      dimensions: [""],
    });
    expect(
      CallParameter.destination("rows", 0, namesIn(table), 1, false),
    ).toBeUndefined();
    expect(
      CallParameter.destination("count", 0, namesIn(table), 1, false),
    ).toEqual({
      baseType: "uint32_t",
      dimensions: [],
    });
    // ADR-045: the `char*` C passes it as, which takes a string
    expect(
      CallParameter.destination("label", 0, namesIn(table), 1, false),
    ).toEqual({
      baseType: "char*",
      dimensions: [],
    });
    // 2.2's signature carries the sizes, which say it is that `char*`
    expect(CallParameter.declared("label", 0, table, 1, false)).toEqual({
      name: "l",
      baseType: "char",
      isConst: true,
      isArray: true,
      arrayDimensions: [16],
    });
  });

  it("reads a cnx array parameter's element by its cnx type", () => {
    const table = new SymbolTable();
    table.addTSymbol({
      ...TestSymbolUtils.base({
        kind: "function",
        name: "third",
        scopePath: "",
        sourceFile: "t.cnx",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cnx,
        visibility: "public",
      }),
      returnType: TTypeUtils.createPrimitive("u8"),
      returnOverflowBehavior: "clamp",
      returnOverflowBounds: null,
      parameters: [
        {
          name: "buf",
          emittedName: null,
          nameMoves: [],
          type: TTypeUtils.createPrimitive("u8"),
          isConst: true,
          overflowBehavior: "clamp",
          overflowBounds: null,
          isArray: true,
          arrayDimensions: [4],
        },
      ],
      visibility: "public",
    } as IFunctionSymbol);
    expect(
      CallParameter.destination("third", 0, namesIn(table), 1, false),
    ).toEqual({
      baseType: "u8",
      dimensions: [4],
    });
  });
});

/**
 * A C parameter: whether it takes a whole array, and the bytes C may access
 * through a `char` array that is the `char*` C passes (#1498 review)
 */
const PARAMETERS: ReadonlyArray<
  readonly [
    string,
    string,
    boolean,
    ReadonlyArray<number | string> | undefined,
    boolean,
    number | null,
  ]
> = [
  ["an array of numbers", "uint8_t", true, [8], true, null],
  ["an array of C strings", "char*", true, [2], true, null],
  ["a `char` array, the `char*` C passes", "char", true, [16], false, 16],
  ["an unsized `char` array", "char", true, [""], false, null],
  ["a `char` array a macro sizes", "char", true, ["NAME_LEN"], false, null],
  ["`char` rows, a pointer to rows", "char", true, [2, 16], true, null],
  ["no array", "uint8_t", false, undefined, false, null],
];

describe("CallParameter.takesWholeArray", () => {
  const names = namesIn(new SymbolTable());

  it.each(
    PARAMETERS.map((row) => [row[0], row[1], row[2], row[3], row[4]] as const),
  )("%s", (_case, type, isArray, arrayDimensions, takes) => {
    expect(
      CallParameter.takesWholeArray({ type, isArray, arrayDimensions }, names),
    ).toBe(takes);
  });

  it("takes a cnx array parameter whole, whatever its element", () => {
    expect(
      CallParameter.takesWholeArray(
        { type: TTypeUtils.createPrimitive("u8"), isArray: true },
        names,
      ),
    ).toBe(true);
  });
});

describe("CallParameter.charsRead", () => {
  const names = namesIn(new SymbolTable());

  it.each(
    PARAMETERS.map((row) => [row[0], row[1], row[2], row[3], row[5]] as const),
  )("%s", (_case, type, isArray, arrayDimensions, read) => {
    expect(
      CallParameter.charsRead({ type, isArray, arrayDimensions }, names),
    ).toBe(read);
  });
});

// #2780: a C++ run compiles a header cnx reads as C as C++, where each
// distinct parameter list of one name is an overload
describe("CallParameter on a C name declared more than once", () => {
  const pick = (): SymbolTable => {
    const table = new SymbolTable();
    cFunction(table, "pick", "Widget *widget", {
      name: "widget",
      type: "Widget*",
      isConst: false,
      isArray: false,
    });
    cFunction(table, "pick", "Dev *dev", {
      name: "dev",
      type: "Dev*",
      isConst: false,
      isArray: false,
    });
    // The first declaration again, named apart: a redeclaration
    cFunction(table, "pick", "Widget *other", {
      name: "other",
      type: "Widget*",
      isConst: false,
      isArray: false,
    });
    return table;
  };

  it("reads one prototype in a C run", () => {
    expect(
      CallParameter.destination("pick", 0, namesIn(pick()), 1, false),
    ).toEqual({ baseType: "Widget*", dimensions: [] });
  });

  it("reads an overload set in a C++ run, whose parameter C++ picks", () => {
    expect(
      CallParameter.destination("pick", 0, namesIn(pick()), 1, true),
    ).toBeUndefined();
    // 2.2 writes the argument for the first overload's parameter
    expect(CallParameter.declared("pick", 0, pick(), 1, true)).toMatchObject({
      baseType: "Widget*",
    });
  });

  it("reads a redeclaration as the declaration it repeats", () => {
    const table = new SymbolTable();
    for (const name of ["a", "b"]) {
      cFunction(table, "once", `Dev *${name}`, {
        name,
        type: "Dev*",
        isConst: false,
        isArray: false,
      });
    }
    expect(
      CallParameter.destination("once", 0, namesIn(table), 1, true),
    ).toEqual({ baseType: "Dev*", dimensions: [] });
  });
});
