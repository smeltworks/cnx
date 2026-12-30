import { describe, expect, it } from "vitest";

import CallParameter from "../CallParameter";
import TTypeUtils from "../TTypeUtils";
import ESourceLanguage from "../types/ESourceLanguage";
import SymbolTable from "../../PARSE/3-Declare/SymbolTable";
import TestCTypeContext from "../__testUtils__/testCTypeContext";
import TestSymbolUtils from "../../PARSE/3-Declare/cnx/__tests__/testSymbolUtils";
import TestSourceSpan from "../../types/__testUtils__/testSourceSpan";
import type IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import type ICppFunctionSymbol from "../../types/symbols/cpp/ICppFunctionSymbol";
import type ICParameterInfo from "../../types/symbols/c/ICParameterInfo";

/** A C function `name` taking the one parameter `parameter`, as written */
const cFunction = (
  table: SymbolTable,
  name: string,
  parameterList: string,
  ...parameters: ICParameterInfo[]
): void => {
  table.addCSymbol({
    name,
    kind: "function",
    sourceLanguage: ESourceLanguage.C,
    sourceFile: "c.h",
    span: TestSourceSpan.at(1),
    visibility: "public",
    type: "uint32_t",
    parameters,
    parameterList,
  });
};

/** The names a run declares: `table`'s, and no header integer typedef */
const namesIn = (table: SymbolTable) => ({
  symbolTable: table,
  program: { headerIntegerType: () => null },
});

/** The place an argument for the one parameter of `name` lands in */
const destinationOf = (name: string, table: SymbolTable, cppMode: boolean) => {
  const parameter = CallParameter.ofOne(name, 0, table, 1, cppMode);
  return parameter && CallParameter.destination(parameter, namesIn(table));
};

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
    expect(destinationOf("names", table, false)).toEqual({
      baseType: "const char*",
      dimensions: [2],
    });
    // `[]` is a size nothing writes
    expect(destinationOf("bytes", table, false)).toEqual({
      baseType: "uint8_t",
      dimensions: [""],
    });
    expect(destinationOf("rows", table, false)).toBeUndefined();
    expect(destinationOf("count", table, false)).toEqual({
      baseType: "uint32_t",
      dimensions: [],
    });
    // ADR-045: the `char*` C passes it as, which takes a string
    expect(destinationOf("label", table, false)).toEqual({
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
    expect(destinationOf("third", table, false)).toEqual({
      baseType: "u8",
      dimensions: [4],
    });
  });
});

// #1609: `begin(5U)` fits neither `begin(uint8_t)` nor `begin(int)` exactly,
// which C++ calls ambiguous, where the `int` that `5` is names the second
describe("CallParameter.takesPlainLiteral", () => {
  const takes = (types: readonly string[], cppMode: boolean): boolean => {
    const table = new SymbolTable();
    for (const type of types) {
      cFunction(table, "begin", `${type} v`, {
        name: "v",
        type,
        isConst: false,
        isArray: false,
      });
    }
    const base = TestCTypeContext.of(table);
    return CallParameter.takesPlainLiteral(
      "begin",
      0,
      {
        ...base,
        symbolTable: table,
        program: { ...base.program, cppMode: () => cppMode },
      },
      1,
    );
  };

  it.each([
    [["uint8_t", "int"], true],
    [["int", "uint8_t"], true],
    [["uint8_t", "uint16_t", "int"], true],
    // Each fits the suffixed literal exactly, or nothing fits either
    [["uint8_t", "int", "unsigned int"], false],
    [["uint8_t", "uint16_t"], false],
    // One function is no overload set
    [["uint8_t"], false],
    [["int"], false],
  ])("%j: %s", (types, plain) => {
    expect(takes(types, true)).toBe(plain);
  });

  it("is false in C, which overloads nothing", () => {
    expect(takes(["uint8_t", "int"], false)).toBe(false);
  });
});

// #2768: C++ picks the parameter of an overload set from the argument, so
// the argument is evaluated on its own (ADR-024)
describe("CallParameter.reachesOverloadSet", () => {
  const reaches = (
    parameterLists: ReadonlyArray<readonly string[]>,
    argumentCount: number,
    cppMode: boolean,
    index = 0,
  ): boolean => {
    const table = new SymbolTable();
    for (const types of parameterLists) {
      cFunction(
        table,
        "begin",
        types.map((type, at) => `${type} v${at}`).join(", "),
        ...types.map((type, at) => ({
          name: `v${at}`,
          type,
          isConst: false,
          isArray: false,
        })),
      );
    }
    return CallParameter.reachesOverloadSet(
      "begin",
      index,
      table,
      argumentCount,
      cppMode,
    );
  };

  it.each([
    [[["uint8_t"], ["int"]], 1, true],
    [[["uint8_t"], ["uint16_t"], ["int"]], 1, true],
    // One function is no overload set
    [[["uint8_t"]], 1, false],
    // The call's argument count reaches one of the two
    [[["uint8_t"], ["uint8_t", "int"]], 1, false],
    [[["uint8_t"], ["uint8_t", "int"]], 2, false],
    // and none
    [[["uint8_t"], ["int"]], 3, false],
  ])("%j called with %i: %s", (parameterLists, argumentCount, reached) => {
    expect(reaches(parameterLists, argumentCount, true)).toBe(reached);
  });

  it("is false in C, which overloads nothing", () => {
    expect(reaches([["uint8_t"], ["int"]], 1, false)).toBe(false);
  });

  it("is false of a name nothing declares", () => {
    expect(
      CallParameter.reachesOverloadSet("begin", 0, new SymbolTable(), 1, true),
    ).toBe(false);
  });

  // #2768 review: C++ picks between these two by the second argument, so
  // the first has a parameter type to take
  it.each([
    [0, false],
    [1, true],
  ])(
    "of two functions that differ in the second parameter, argument %i: %s",
    (index, reached) => {
      const lists = [
        ["uint16_t", "uint8_t"],
        ["uint16_t", "uint16_t"],
      ];
      expect(reaches(lists, 2, true, index)).toBe(reached);
    },
  );

  it("is true of an argument only some of the functions declare a parameter for", () => {
    // `begin(uint8_t, int)` beside a variadic `begin(uint8_t, ...)`
    const byte = {
      name: "v0",
      type: "uint8_t",
      isConst: false,
      isArray: false,
    };
    const table = new SymbolTable();
    cFunction(table, "begin", "uint8_t v0, int v1", byte, {
      ...byte,
      name: "v1",
      type: "int",
    });
    table.addCSymbol({
      name: "begin",
      kind: "function",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "c.h",
      span: TestSourceSpan.at(2),
      visibility: "public",
      type: "uint32_t",
      parameters: [byte],
      parameterList: "uint8_t v0, ...",
      isVariadic: true,
    });
    expect(CallParameter.reachesOverloadSet("begin", 0, table, 2, true)).toBe(
      false,
    );
    expect(CallParameter.reachesOverloadSet("begin", 1, table, 2, true)).toBe(
      true,
    );
  });
});

// #2768 review: a C++ function declared and then defined is one function,
// whose parameter is the argument's
describe("CallParameter of a C++ function declared twice", () => {
  const declared = (
    type: string,
    isDeclaration: boolean,
  ): ICppFunctionSymbol => ({
    name: "begin",
    unqualifiedName: "begin",
    kind: "function",
    sourceLanguage: ESourceLanguage.Cpp,
    sourceFile: "bus.hpp",
    span: TestSourceSpan.at(1),
    visibility: "public",
    type: "int",
    parameters: [{ name: "value", type, isConst: false, isArray: false }],
    isDeclaration,
  });
  const tableOf = (...symbols: ICppFunctionSymbol[]): SymbolTable => {
    const table = new SymbolTable();
    table.addCppSymbols(symbols);
    return table;
  };

  it("is no overload set, and gives the call its parameter", () => {
    const table = tableOf(
      declared("uint16_t", true),
      declared("uint16_t", false),
    );
    expect(CallParameter.reachesOverloadSet("begin", 0, table, 1, true)).toBe(
      false,
    );
    expect(CallParameter.ofOne("begin", 0, table, 1, true)?.type).toBe(
      "uint16_t",
    );
  });

  // #2768 review: C++ picks between `at(uint16_t)` and `at(uint16_t) const`
  // by the object, so the argument takes the parameter both declare
  it("gives a const and a non-const member's shared parameter", () => {
    const table = tableOf(
      { ...declared("uint16_t", false), isConstMember: true },
      declared("uint16_t", false),
    );
    expect(CallParameter.reachesOverloadSet("begin", 0, table, 1, true)).toBe(
      false,
    );
    expect(CallParameter.ofOne("begin", 0, table, 1, true)?.type).toBe(
      "uint16_t",
    );
  });

  // #2768 review: a by-value parameter's `volatile` is its own copy's, and
  // an array parameter's first bound is not part of its pointer
  it.each([
    ["a by-value volatile", { isVolatile: true }, {}],
    [
      "an array's bound",
      { type: "uint8_t", isArray: true, arrayDimensions: [4] },
      { type: "uint8_t", isArray: true, arrayDimensions: [8] },
    ],
  ])("is one function redeclared with %s", (_, first, again) => {
    const withFacts = (facts: object): ICppFunctionSymbol => {
      const symbol = declared("uint16_t", true);
      return {
        ...symbol,
        parameters: [{ ...symbol.parameters?.[0], ...facts }],
      } as ICppFunctionSymbol;
    };
    const table = tableOf(withFacts(first), withFacts(again));
    expect(CallParameter.reachesOverloadSet("begin", 0, table, 1, true)).toBe(
      false,
    );
    expect(CallParameter.ofOne("begin", 0, table, 1, true)).toBeDefined();
  });

  it("reads a member function that records no parameters as taking none", () => {
    const reads = (isConstMember: boolean): ICppFunctionSymbol => ({
      name: "Bus::read",
      unqualifiedName: "read",
      kind: "function",
      sourceLanguage: ESourceLanguage.Cpp,
      sourceFile: "bus.hpp",
      span: TestSourceSpan.at(1),
      visibility: "public",
      type: "int",
      isConstMember,
    });
    const once = tableOf(reads(false), reads(false));
    expect(
      CallParameter.reachesOverloadSet("Bus::read", 0, once, 0, true),
    ).toBe(false);
    // CONTROL: `read() const` and `read()` are two functions, which declare
    // no parameter to agree on
    const both = tableOf(reads(true), reads(false));
    expect(
      CallParameter.reachesOverloadSet("Bus::read", 0, both, 0, true),
    ).toBe(true);
  });

  it("CONTROL: two parameter lists are an overload set, with no one parameter", () => {
    const table = tableOf(
      declared("uint8_t", true),
      declared("uint16_t", true),
    );
    expect(CallParameter.reachesOverloadSet("begin", 0, table, 1, true)).toBe(
      true,
    );
    expect(CallParameter.ofOne("begin", 0, table, 1, true)).toBeUndefined();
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
    expect(destinationOf("pick", pick(), false)).toEqual({
      baseType: "Widget*",
      dimensions: [],
    });
  });

  it("reads an overload set in a C++ run, whose parameter C++ picks", () => {
    expect(destinationOf("pick", pick(), true)).toBeUndefined();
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
    expect(destinationOf("once", table, true)).toEqual({
      baseType: "Dev*",
      dimensions: [],
    });
  });
});
