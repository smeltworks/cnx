import { describe, expect, it } from "vitest";

import CallReach from "../CallReach";

/** A declaration of a C function, by its parameters' types */
const declared = (types: readonly string[] | null, isVariadic = false) => ({
  ...(types === null
    ? {}
    : {
        parameters: types.map((type, index) => ({ name: `p${index}`, type })),
      }),
  isVariadic,
});

// #2780: what a header's declarations of one C name are, in either run
describe("CallReach.cOverloads", () => {
  it("reads the prototype in a C run, preferred to a declaration of none", () => {
    const none = declared(null);
    const prototype = declared(["int"]);
    expect(CallReach.cOverloads([none, prototype], false)).toEqual([prototype]);
    expect(CallReach.cOverloads([none], false)).toEqual([none]);
    expect(CallReach.cOverloads([], false)).toEqual([]);
  });

  it("reads each distinct parameter list in a C++ run, names aside", () => {
    const widget = declared(["Widget*"]);
    const dev = declared(["Dev*"]);
    const again = { parameters: [{ name: "renamed", type: "Widget*" }] };
    expect(CallReach.cOverloads([widget, dev, again], true)).toEqual([
      widget,
      dev,
    ]);
  });

  it("tells a variadic list from a fixed one, and () from (void) not", () => {
    const fixed = declared(["int"]);
    const variadic = declared(["int"], true);
    const empty = declared(null);
    const voidList = declared([]);
    expect(CallReach.cOverloads([fixed, variadic], true)).toEqual([
      fixed,
      variadic,
    ]);
    expect(CallReach.cOverloads([empty, voidList], true)).toEqual([empty]);
  });
});

// #2768 review: a C++ function declared more than once is one function
describe("CallReach.headerOverloads", () => {
  const value = (type: string, more: object = {}) => ({
    name: "value",
    type,
    isConst: false,
    isArray: false,
    ...more,
  });
  const taking = (...parameters: ReturnType<typeof value>[]) => ({
    parameters,
  });

  it("reads a prototype and its definition as one function", () => {
    const prototype = taking(value("uint16_t"));
    const definition = taking({ ...value("uint16_t"), name: "word" });
    expect(
      CallReach.headerOverloads([], [prototype, definition], true),
    ).toEqual([prototype]);
    // CONTROL: another parameter type declares an overload
    const other = taking(value("uint8_t"));
    expect(CallReach.headerOverloads([], [prototype, other], true)).toEqual([
      prototype,
      other,
    ]);
  });

  it("leaves a by-value parameter's own const out of the function's type", () => {
    const plain = taking(value("int"));
    const constCopy = taking(value("int", { isConst: true }));
    expect(CallReach.headerOverloads([], [plain, constCopy], true)).toEqual([
      plain,
    ]);
  });

  it.each([
    ["a pointer's object", value("char*"), value("char*", { isConst: true })],
    [
      "a reference's object",
      value("uint8_t", { isReference: true }),
      value("uint8_t", { isReference: true, isConst: true }),
    ],
    [
      "an array's element",
      value("int", { isArray: true }),
      value("int", { isArray: true, isConst: true }),
    ],
    [
      "a nested declarator's object",
      value("int", { isNestedDeclarator: true }),
      value("int", { isNestedDeclarator: true, isConst: true }),
    ],
    [
      "a typedef's pointer",
      value("bytes_t", { spelledPointer: {} }),
      value("bytes_t", { spelledPointer: {}, isConst: true }),
    ],
    [
      "a typedef's array",
      value("row_t", { arrayTypedef: {} }),
      value("row_t", { arrayTypedef: {}, isConst: true }),
    ],
  ])("tells the const of %s apart", (_case, writable, readOnly) => {
    const declarations = [taking(writable), taking(readOnly)];
    expect(CallReach.headerOverloads([], declarations, true)).toEqual(
      declarations,
    );
  });

  // #2768 review: C++17 [dcl.fct]p5 leaves these out of the function's type
  it.each([
    [
      "a by-value parameter's own volatile",
      value("uint16_t"),
      value("uint16_t", { isVolatile: true }),
    ],
    [
      "an array parameter's bound",
      value("uint8_t", { isArray: true, arrayDimensions: [4] }),
      value("uint8_t", { isArray: true, arrayDimensions: [8] }),
    ],
    [
      "an array parameter with no bound",
      value("uint8_t", { isArray: true, arrayDimensions: [""] }),
      value("uint8_t", { isArray: true, arrayDimensions: [8] }),
    ],
    [
      "the first bound of an array of arrays",
      value("uint8_t", { isArray: true, arrayDimensions: [2, 3] }),
      value("uint8_t", { isArray: true, arrayDimensions: [4, 3] }),
    ],
    [
      "an array and the pointer to its element it is passed as",
      value("uint8_t", { isArray: true, arrayDimensions: [4], isConst: true }),
      value("uint8_t*", { isConst: true }),
    ],
    [
      "an array of arrays and the pointer to an array it is passed as",
      value("uint8_t", { isArray: true, arrayDimensions: [2, 3] }),
      value("uint8_t", {
        isArray: true,
        isNestedDeclarator: true,
        arrayDimensions: ["", 3],
      }),
    ],
  ])("reads one function where %s differs", (_case, first, again) => {
    const declarations = [taking(first), taking(again)];
    expect(CallReach.headerOverloads([], declarations, true)).toEqual([
      declarations[0],
    ]);
  });

  // CONTROL: each of these is part of the type, and declares an overload
  it.each([
    [
      "a pointer's object's volatile",
      value("uint16_t*"),
      value("uint16_t*", { isVolatile: true }),
    ],
    [
      "a reference's object's volatile",
      value("uint16_t", { isReference: true }),
      value("uint16_t", { isReference: true, isVolatile: true }),
    ],
    [
      "an array's element's volatile",
      value("uint8_t", { isArray: true, arrayDimensions: [4] }),
      value("uint8_t", {
        isArray: true,
        arrayDimensions: [4],
        isVolatile: true,
      }),
    ],
    [
      "an array's element and a pointer to another type",
      value("uint8_t", { isArray: true, arrayDimensions: [4] }),
      value("uint16_t*"),
    ],
    [
      "an array a typedef names and one written out",
      value("row_t", { isArray: true, arrayDimensions: [4], arrayTypedef: {} }),
      value("row_t", { isArray: true, arrayDimensions: [8], arrayTypedef: {} }),
    ],
    [
      "the second bound of an array of arrays",
      value("uint8_t", { isArray: true, arrayDimensions: [2, 3] }),
      value("uint8_t", { isArray: true, arrayDimensions: [2, 4] }),
    ],
    [
      "the bound of an array a pointer points to",
      value("uint8_t", {
        isArray: true,
        isNestedDeclarator: true,
        arrayDimensions: ["", 4],
      }),
      value("uint8_t", {
        isArray: true,
        isNestedDeclarator: true,
        arrayDimensions: ["", 8],
      }),
    ],
  ])("tells %s apart", (_case, first, other) => {
    const declarations = [taking(first), taking(other)];
    expect(CallReach.headerOverloads([], declarations, true)).toEqual(
      declarations,
    );
  });

  it("tells a `T&&` from a `T&`", () => {
    const object = taking(value("uint8_t", { isReference: true }));
    const temporary = taking(
      value("uint8_t", { isReference: true, isRvalueReference: true }),
    );
    expect(CallReach.headerOverloads([], [object, temporary], true)).toEqual([
      object,
      temporary,
    ]);
  });

  it("tells a const member function from the other", () => {
    const reads = { parameters: [], isConstMember: true };
    const writes = { parameters: [] };
    expect(CallReach.headerOverloads([], [reads, writes], true)).toEqual([
      reads,
      writes,
    ]);
  });

  it("gives the function a default argument any declaration of it gives", () => {
    const definition = taking(value("int"), value("int"));
    const later = taking(value("int"), value("int", { hasDefault: true }));
    const [merged] = CallReach.headerOverloads([], [definition, later], true);
    expect(merged.parameters).toEqual(later.parameters);
    expect(CallReach.takes(merged.parameters, false, 1)).toBe(true);
    // CONTROLS: the first declaration is the function where it already says
    // so, and where no declaration gives a default
    expect(CallReach.headerOverloads([], [later, definition], true)[0]).toBe(
      later,
    );
    expect(
      CallReach.headerOverloads([], [definition, definition], true)[0],
    ).toBe(definition);
  });

  it("reads one function from a C declaration and a C++ one, in a C++ run", () => {
    const readAsC = taking(value("uint16_t"));
    const readAsCpp = taking(value("uint16_t"));
    expect(CallReach.headerOverloads([readAsC], [readAsCpp], true)).toEqual([
      readAsC,
    ]);
  });

  it("reads a C run's C declarations as their one prototype", () => {
    const byte = taking(value("uint8_t"));
    const word = taking(value("uint16_t"));
    const cpp = taking(value("int"));
    expect(CallReach.headerOverloads([byte, word], [cpp, cpp], false)).toEqual([
      byte,
      cpp,
    ]);
  });
});

// E0982: how many arguments a function takes, and whether a call can pass that
// #2768 review: the parameter an argument has to take, where every function
// the call reaches declares the same one for it
describe("CallReach.agreedAt", () => {
  const value = (type: string, more: object = {}) => ({
    name: "value",
    type,
    isConst: false,
    isArray: false,
    ...more,
  });

  it("is the one function's parameter", () => {
    const only = value("uint16_t");
    expect(CallReach.agreedAt([[only]], 0)).toBe(only);
    expect(CallReach.agreedAt([[only]], 1)).toBeUndefined();
    expect(CallReach.agreedAt([], 0)).toBeUndefined();
  });

  it("is the parameter two functions share, names and own const aside", () => {
    const first = value("uint16_t");
    const reached = [
      [first, value("uint8_t")],
      [{ ...value("uint16_t", { isConst: true }), name: "reg" }, value("int")],
    ];
    expect(CallReach.agreedAt(reached, 0)).toBe(first);
    // CONTROL: the second parameter differs, and the argument picks it
    expect(CallReach.agreedAt(reached, 1)).toBeUndefined();
  });

  it("is none where one of the functions declares no parameter there", () => {
    const first = value("uint8_t");
    expect(
      CallReach.agreedAt([[first, value("int")], [first]], 1),
    ).toBeUndefined();
    expect(
      CallReach.agreedAt([[first], [first, value("int")]], 1),
    ).toBeUndefined();
  });

  it("is the array parameter two functions write with one bound", () => {
    const array = (bound: number) =>
      value("uint16_t", { isArray: true, arrayDimensions: [bound] });
    const first = array(2);
    expect(
      CallReach.agreedAt(
        [
          [first, value("uint16_t")],
          [{ ...array(2), name: "other" }, value("uint8_t")],
        ],
        0,
      ),
    ).toBe(first);
  });

  it.each([
    [
      "another bound",
      value("uint16_t", { isArray: true, arrayDimensions: [2] }),
    ],
    ["no bound", value("uint16_t", { isArray: true, arrayDimensions: [""] })],
    ["a pointer", value("uint16_t*")],
  ])(
    "is none where one function takes an array of four and the other %s",
    (_name, other) => {
      // One type to C++, which picks by the second argument: no one shape
      // is the one the array has to have
      const four = value("uint16_t", { isArray: true, arrayDimensions: [4] });
      const reached = [
        [four, value("uint16_t")],
        [other, value("uint8_t")],
      ];
      expect(CallReach.agreedAt(reached, 0)).toBeUndefined();
      expect(CallReach.agreedAt([...reached].reverse(), 0)).toBeUndefined();
    },
  );

  it("compares a cnx parameter, whose type is no spelling, as it stands", () => {
    const cnxType = { kind: "primitive", primitive: "u8" };
    const first = { name: "value", type: cnxType, isConst: true };
    expect(
      CallReach.agreedAt([[first], [{ ...first, name: "other" }]], 0),
    ).toBe(first);
    expect(
      CallReach.agreedAt([[first], [{ ...first, isConst: false }]], 0),
    ).toBeUndefined();
  });
});

describe("CallReach.range", () => {
  const required = { name: "a", type: "int" };
  const optional = { name: "b", type: "int", hasDefault: true };

  it.each([
    ["a function of none", [], false, { least: 0, most: 0 }],
    ["one parameter", [required], false, { least: 1, most: 1 }],
    [
      "a default argument, which a call may leave out",
      [required, optional],
      false,
      { least: 1, most: 2 },
    ],
    [
      "a variadic function, which takes any more",
      [required],
      true,
      { least: 1, most: null },
    ],
  ])("%s", (_name, parameters, isVariadic, range) => {
    expect(CallReach.range(parameters, isVariadic)).toEqual(range);
  });

  it.each([
    [0, false],
    [1, true],
    [2, true],
    [3, false],
  ])("a call of %i arguments to `f(a, b = 1)`: %s", (count, takes) => {
    expect(CallReach.takes([required, optional], false, count)).toBe(takes);
  });
});

describe("CallReach.overlap", () => {
  it.each([
    [{ least: 1, most: 1 }, { least: 1, most: 1 }, true],
    [{ least: 1, most: 1 }, { least: 2, most: 2 }, false],
    [{ least: 1, most: 3 }, { least: 3, most: 5 }, true],
    [{ least: 2, most: null }, { least: 1, most: 1 }, false],
    [{ least: 2, most: null }, { least: 5, most: 5 }, true],
    [{ least: 2, most: null }, { least: 7, most: null }, true],
  ])("%o and %o: %s", (one, other, overlaps) => {
    expect(CallReach.overlap(one, other)).toBe(overlaps);
    expect(CallReach.overlap(other, one)).toBe(overlaps);
  });
});
