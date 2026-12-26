import { describe, expect, it } from "vitest";

import CPointerParameter from "../CPointerParameter";
import TypedefParamParser from "../TypedefParamParser";
import TestCTypeContext from "../__testUtils__/testCTypeContext";
import SymbolTable from "../../PARSE/3-Declare/SymbolTable";
import ESourceLanguage from "../types/ESourceLanguage";
import TestSourceSpan from "../../types/__testUtils__/testSourceSpan";

/** Typedefs: a pointer, one naming it, a const one, a value, and a cycle */
const typedefs = (): SymbolTable => {
  const table = new SymbolTable();
  for (const [name, type, isConst] of [
    ["TaskHandle", "struct Task *", false],
    ["Alias", "TaskHandle", false],
    ["text_t", "char*", true],
    ["count_t", "uint32_t", false],
    ["loop_a", "loop_b", false],
    ["loop_b", "loop_a", false],
  ] as const) {
    table.addCSymbol({
      name,
      kind: "type",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "c.h",
      span: TestSourceSpan.at(1),
      visibility: "public",
      type,
      ...(isConst ? { isConst: true } : {}),
    });
  }
  return table;
};

const param = (type: string, isConst = false) => ({
  name: "p",
  type,
  isConst,
  isArray: false,
});

describe("CPointerParameter.lostQualifier", () => {
  const array = (type: string, more: object = {}) => ({
    ...param(type),
    isArray: true,
    arrayDimensions: [8],
    ...more,
  });
  const context = TestCTypeContext.of(typedefs());

  it.each([
    [
      "const, where the callee may write",
      "const uint8_t*",
      array("uint8_t"),
      "const",
    ],
    ["a typedef's const", "text_t", array("char"), "const"],
    ["volatile", "volatile uint8_t*", array("uint8_t"), "volatile"],
    [
      "none that the callee keeps",
      "const uint8_t*",
      array("uint8_t", { isConst: true }),
      null,
    ],
    [
      "none that the callee adds",
      "uint8_t*",
      array("uint8_t", { isConst: true }),
      null,
    ],
    [
      "none that the callee keeps volatile",
      "volatile uint8_t*",
      array("uint8_t", { isVolatile: true }),
      null,
    ],
    [
      "the const of the pointers in an array",
      "uint8_t* const*",
      array("uint8_t*"),
      "const",
    ],
    [
      "none of pointers an array keeps const",
      "uint8_t* const*",
      array("uint8_t*", { constPointerElement: true }),
      null,
    ],
    [
      "none between types cnx does not compare",
      "const uint8_t**",
      array("uint8_t"),
      null,
    ],
  ])("loses %s: %s", (_what, value, parameter, expected) => {
    expect(CPointerParameter.lostQualifier(value, parameter, context)).toBe(
      expected,
    );
  });
});

describe("CPointerParameter (#1977)", () => {
  it("reads what a one-pointer parameter points to, without qualifiers", () => {
    expect(CPointerParameter.pointee("const uint8_t*")).toBe("uint8_t");
    expect(CPointerParameter.pointee("volatile const R *")).toBe("R");
    expect(CPointerParameter.pointee("void*")).toBe("void");
  });

  it("asks nothing of a value or a pointer to a pointer", () => {
    expect(CPointerParameter.pointee("uint32_t")).toBeNull();
    expect(CPointerParameter.pointee("Dev**")).toBeNull();
    expect(CPointerParameter.pointee(undefined)).toBeNull();
  });

  // #1609: `typedef struct { ... } *Registers;`. A member's `*`, `const` or
  // `(` was read as the pointer's own.
  it.each([
    "int x;",
    "volatile int x;",
    "const int x; int y;",
    "const char *name;",
    "void (*start)(void);",
  ])("reads a pointer to a struct with no name, of { %s }", (members) => {
    const unnamed = `struct { ${members} }`;
    const registers = param(`${unnamed}*`);
    expect(CPointerParameter.pointee(registers.type)).toBe(unnamed);
    expect(CPointerParameter.pointsToConst(registers)).toBe(false);
    expect(CPointerParameter.storesThroughLast(registers)).toBe(true);
    expect(CPointerParameter.writesThrough(registers)).toBe(true);
    // C has no `const` spelling of what it points to but its own text
    expect(CPointerParameter.constSpelled(registers)).toBeNull();
    expect(CPointerParameter.writesThrough(param(`const ${unnamed}*`))).toBe(
      false,
    );
    expect(
      CPointerParameter.writesThrough({
        ...param(unnamed),
        isArray: true,
      }),
    ).toBe(true);
  });

  it("knows a parameter that points to const, however the const is recorded", () => {
    expect(CPointerParameter.pointsToConst(param("const uint8_t*"))).toBe(true);
    expect(CPointerParameter.pointsToConst(param("uint8_t*", true))).toBe(true);
    expect(CPointerParameter.pointsToConst(param("uint8_t*"))).toBe(false);
  });

  it("reads a parameter as the pointer its typedef names (#2541)", () => {
    // `const bytes_t`: a const pointer to bytes that are not const
    const throughTypedef = {
      ...param("bytes_t", true),
      spelledPointer: { type: "uint8_t*", isConst: false },
    };
    expect(CPointerParameter.asRead(throughTypedef)).toEqual({
      type: "uint8_t*",
      isConst: false,
    });
    expect(CPointerParameter.spelledAsRead(throughTypedef)).toBe("uint8_t*");
    expect(CPointerParameter.pointeeOf(throughTypedef)).toBe("uint8_t");
    expect(CPointerParameter.pointsToConst(throughTypedef)).toBe(false);
    expect(CPointerParameter.writesThrough(throughTypedef)).toBe(true);
    // A parameter that spells its type is read as it is written
    expect(CPointerParameter.asRead(param("uint8_t*", true))).toEqual({
      type: "uint8_t*",
      isConst: true,
    });
    expect(CPointerParameter.spelledAsRead(param("uint8_t*", true))).toBe(
      "const uint8_t*",
    );
  });

  it("spells a parameter as its header writes it, and as C reads it", () => {
    const throughTypedef = {
      ...param("bytes_t", true),
      spelledPointer: { type: "uint8_t*", isConst: false },
    };
    // Written, the typedef keeps the `const` 1.3 kept apart; read, it is the
    // pointer the typedef names
    expect(CPointerParameter.spelledWithConst(throughTypedef)).toBe(
      "const bytes_t",
    );
    expect(CPointerParameter.spelledAsRead(throughTypedef)).toBe("uint8_t*");
    expect(
      CPointerParameter.spelledWithConst({
        type: " Widget * ",
        isConst: false,
      }),
    ).toBe("Widget *");
  });

  it("reaches no object through a pointer to a function (#2541)", () => {
    // `char* (*make)(void)`: `type` is what `make` returns
    const make = { ...param("char*"), isFunctionPointer: true };
    expect(CPointerParameter.pointeeOf(make)).toBeNull();
    expect(CPointerParameter.writesThrough(make)).toBe(false);
    expect(CPointerParameter.storesThroughLast(make)).toBe(false);
    expect(CPointerParameter.pointsToConst(make)).toBe(true);
    // `char** (*list)(void)`: both `*`s are the return's, so no pointer is
    // stored through `list`
    const list = { ...param("char**"), isFunctionPointer: true };
    expect(CPointerParameter.storesThroughLast(list)).toBe(false);
    // Its return is still the type 2.2 and a C landing read
    expect(CPointerParameter.asRead(make)).toEqual({
      type: "char*",
      isConst: false,
    });
  });

  it("writes through a pointer to a pointer as C reads it (#2541)", () => {
    // `const Point* const*`: neither the pointer nor the Point
    expect(CPointerParameter.writesThrough(param("Point* const*", true))).toBe(
      false,
    );
    // `PointRef*`, a pointer to a typedef of `Point*`: a new `Point*`
    const out = {
      ...param("PointRef*"),
      spelledPointer: { type: "Point**", isConst: false },
    };
    expect(CPointerParameter.writesThrough(out)).toBe(true);
    // `char** (*list)(void)`: no object
    const list = { ...param("char**"), isFunctionPointer: true };
    expect(CPointerParameter.writesThrough(list)).toBe(false);
  });

  it("spells no pointer for a C++ reference, which binds what it names", () => {
    // `Handler *&`: the reference, not a pointer to a pointer (Devin, #2746)
    const reseats = { ...param("Handler*"), isReference: true };
    expect(CPointerParameter.constSpelled(reseats)).toBeNull();
  });

  it("spells a pointer to a pointer nothing is written through (#2745)", () => {
    expect(CPointerParameter.constSpelled(param("Device**"))).toBe(
      "const Device* const*",
    );
    expect(CPointerParameter.constSpelled(param("char**", true))).toBe(
      "const char* const*",
    );
    expect(CPointerParameter.constSpelled(param("uint8_t***"))).toBe(
      "const uint8_t* const* const*",
    );
    expect(CPointerParameter.constSpelled(param("uint8_t*"))).toBe(
      "const uint8_t*",
    );
    expect(CPointerParameter.constSpelled(param("struct Point*"))).toBe(
      "const struct Point*",
    );
    // `volatile uint8_t** buffers`: what it points to stays volatile
    const buffers = { ...param("uint8_t**"), isVolatile: true };
    expect(CPointerParameter.constSpelled(buffers)).toBe(
      "const volatile uint8_t* const*",
    );
    const buffer = { ...param("uint8_t*"), isVolatile: true };
    expect(CPointerParameter.constSpelled(buffer)).toBe(
      "const volatile uint8_t*",
    );
    // A typedef that spells it: `typedef volatile uint8_t* volatile_bytes_t`
    const throughTypedef = {
      ...param("volatile_bytes_t"),
      spelledPointer: { type: "volatile uint8_t*", isConst: false },
    };
    expect(CPointerParameter.constSpelled(throughTypedef)).toBe(
      "const volatile uint8_t*",
    );
    expect(CPointerParameter.constSpelled(param("uint8_t"))).toBeNull();
    const list = { ...param("char**"), isFunctionPointer: true };
    expect(CPointerParameter.constSpelled(list)).toBeNull();
  });

  it("writes through a C++ reference that is not const (#2062)", () => {
    const ref = (type: string, referencesConst: boolean) => ({
      ...param(type),
      isReference: true,
      ...(referencesConst && { referencesConst: true as const }),
    });
    expect(CPointerParameter.writesThrough(ref("int32_t", false))).toBe(true);
    expect(CPointerParameter.writesThrough(ref("int32_t", true))).toBe(false);
    expect(CPointerParameter.writesThrough(param("int32_t"))).toBe(false);
    // Devin (#2746): a reference to a pointer writes the pointer, whatever it
    // points to, unless the pointer is const
    expect(CPointerParameter.writesThrough(ref("Handler*", false))).toBe(true);
    expect(CPointerParameter.writesThrough(ref("Handler*", true))).toBe(false);
    expect(
      CPointerParameter.writesThrough({
        ...ref("uint8_t*", false),
        isConst: true,
      }),
    ).toBe(true);
  });

  it.each([
    ["Dev**", false, true],
    ["const char**", true, true],
    ["Dev* const*", false, false],
    ["Dev***", false, true],
  ])(
    "writes through the last level of a pointer to a pointer: %s",
    (type, isConst, writes) => {
      expect(CPointerParameter.writesThrough(param(type, isConst))).toBe(
        writes,
      );
    },
  );

  // #1498 review: C reads `T x[2]` as `T *x`, so the callee writes each
  // element unless the element is const. A pointer element's leading `const`
  // is what it points to, and its own is the lowering's `constPointerElement`
  it.each([
    ["const char *names[2]", "char*", true, false, true],
    ["char *const names[2]", "char*", false, true, false],
    ["const char *const names[2]", "char*", true, true, false],
    ["uint8_t data[8]", "uint8_t", false, false, true],
    ["const uint8_t data[8]", "uint8_t", true, false, false],
    ["TaskHandle tasks[2]", "TaskHandle", false, false, true],
    ["const TaskHandle tasks[2]", "TaskHandle", true, false, false],
  ])(
    "writes the elements of an array parameter: %s",
    (_declared, type, isConst, constPointerElement, writes) => {
      const array = {
        ...param(type, isConst),
        isArray: true,
        ...(constPointerElement && { constPointerElement: true }),
      };
      expect(CPointerParameter.writesThrough(array)).toBe(writes);
      // E0900 names an array as an array, never as the pointer it holds
      expect(CPointerParameter.constSpelled(array)).toBeNull();
    },
  );

  // #2205: what an element holds keeps a pointer's pointee `const`, and
  // leaves out any other element's own, which the read-only spelling adds
  it.each([
    ["const char *const names[2]", "char*", true, "const char*"],
    ["const char *names[2]", "char*", true, "const char*"],
    ["char *const names[2]", "char*", false, "char*"],
    ["const uint8_t data[8]", "uint8_t", true, "uint8_t"],
    ["const TaskHandle tasks[2]", "TaskHandle", true, "TaskHandle"],
  ])(
    "reads the values an array parameter's elements hold: %s",
    (_declared, type, isConst, held) => {
      expect(CPointerParameter.elementValueType(param(type, isConst))).toBe(
        held,
      );
    },
  );
});

// #1609: one type by any of its names. `size_t` and the headers' own integer
// types stay apart from the cnx number of their width (#1978)
describe("CPointerParameter.pointsToA (#1609)", () => {
  it.each([
    ["the type itself", "uint32_t", "uint32_t", true],
    ["a typedef of the type", "uint32_t", "count_t", true],
    ["a typedef of another type", "uint8_t", "count_t", false],
    ["a number the target sizes", "uint64_t", "size_t", false],
    ["a type of the same width", "uint64_t", "unsigned long", false],
    ["a typedef of a pointer", "uint32_t", "TaskHandle", false],
    ["a name no header declares", "uint32_t", "mystery_t", false],
  ])("says whether %s is pointed to", (_what, cType, pointee, pointsTo) => {
    expect(CPointerParameter.pointsToA(cType, pointee, typedefs())).toBe(
      pointsTo,
    );
  });
});

describe("CPointerParameter typedef chain (#2602)", () => {
  it("follows each typedef, and says which one was const", () => {
    expect(CPointerParameter.spellings("Alias", typedefs())).toEqual([
      {
        text: "Alias",
        typedefConst: false,
        namingTypedefConst: false,
        isFunctionType: false,
      },
      {
        text: "TaskHandle",
        typedefConst: false,
        namingTypedefConst: false,
        isFunctionType: false,
      },
      {
        text: "struct Task *",
        typedefConst: false,
        namingTypedefConst: false,
        isFunctionType: false,
      },
    ]);
    expect(CPointerParameter.spellings("text_t", typedefs())).toEqual([
      {
        text: "text_t",
        typedefConst: false,
        namingTypedefConst: false,
        isFunctionType: false,
      },
      {
        text: "char*",
        typedefConst: true,
        namingTypedefConst: true,
        isFunctionType: false,
      },
    ]);
  });

  it("follows a C++ header's typedef as a C one (Devin, #2746)", () => {
    const table = typedefs();
    table.addCppSymbol({
      name: "HandleAlias",
      unqualifiedName: "HandleAlias",
      kind: "type",
      sourceLanguage: ESourceLanguage.Cpp,
      sourceFile: "cpp.hpp",
      span: TestSourceSpan.at(1),
      visibility: "public",
      type: "Alias",
    });
    expect(
      CPointerParameter.spellings("HandleAlias", table).map((s) => s.text),
    ).toEqual(["HandleAlias", "Alias", "TaskHandle", "struct Task *"]);
    expect(CPointerParameter.isPointer("HandleAlias", table)).toBe(true);
  });

  it("ends at a typedef it has seen, and at no symbol table", () => {
    expect(
      CPointerParameter.spellings("loop_a", typedefs()).map((s) => s.text),
    ).toEqual(["loop_a", "loop_b", "loop_a"]);
    expect(CPointerParameter.spellings("Alias", null)).toEqual([
      {
        text: "Alias",
        typedefConst: false,
        namingTypedefConst: false,
        isFunctionType: false,
      },
    ]);
  });

  it.each([
    ["char*", true],
    ["char **", true],
    ["Alias", true],
    ["const text_t", true],
    ["count_t", false],
    ["uint8_t", false],
    ["loop_a", false],
  ])("reads %s as a pointer: %s", (type, pointer) => {
    expect(CPointerParameter.isPointer(type, typedefs())).toBe(pointer);
  });
});

// #1498 review: a typedef of a pointer to a function and a pointer to the C
// function type it points to are one type, as `depthOf` already counted it
describe("CPointerParameter function pointers (#1498 review)", () => {
  const functions = (): SymbolTable => {
    const table = typedefs();
    for (const [name, type, isFunctionType] of [
      ["Handler", "uint8_t (int32_t)", true],
      ["Other", "uint16_t (int32_t)", true],
      ["HandlerPointer", "uint8_t (*)(int32_t)", false],
      // #2774: one `const` apart, as a header records them
      ["Same", "uint8_t (int32_t, const char*)", true],
      ["Writable", "uint8_t (int32_t, char*)", true],
      ["Callback", "uint8_t (*)(int32_t,const char*)", false],
      ["NamedCallback", "uint8_t (*)(int32_t code,const char*text)", false],
      ["Maker", "char* (void)", true],
      ["MakerPointer", "char* (*)(void)", false],
    ] as const) {
      table.addCSymbol({
        name,
        kind: "type",
        sourceLanguage: ESourceLanguage.C,
        sourceFile: "c.h",
        span: TestSourceSpan.at(1),
        visibility: "public",
        type,
        ...(isFunctionType ? { isFunctionType: true } : {}),
      });
    }
    return table;
  };

  it.each([
    ["a pointer to the function type", "Handler**", "HandlerPointer", true],
    ["the typedef's own pointer", "HandlerPointer*", "HandlerPointer", true],
    ["the same depth", "Handler*", "HandlerPointer", false],
    ["another function type", "Other**", "HandlerPointer", false],
  ])(
    "takes a HandlerPointer's address for %s: %s",
    (_case, paramType, argType, takes) => {
      const symbols = functions();
      expect(
        CPointerParameter.takesAddressOf(
          paramType,
          argType,
          CPointerParameter.depthOf(argType, symbols),
          TestCTypeContext.of(symbols),
        ),
      ).toBe(takes);
    },
  );

  // #1498: the function type a place of a pointer to a function takes. 1.3
  // keeps a typedef's leading `const` apart from its type, and it is the
  // result's: `typedef const char* (*ConstMakerPointer)(void)`
  it.each([
    ["written inline", "uint8_t (*)(int32_t)", "uint8_t", "(int32_t)"],
    ["a typedef of one", "HandlerPointer", "uint8_t", "(int32_t)"],
    ["a pointer to a function type", "Handler*", "uint8_t", "(int32_t)"],
    ["a const typedef of one", "ConstMakerPointer", "const char*", "(void)"],
    ["a pointer to one", "HandlerPointer*", null, null],
    ["no pointer", "uint32_t", null, null],
  ])(
    "reads the function a pointer to a function points to, %s: %s",
    (_case, type, result, parameters) => {
      const symbols = functions();
      symbols.addCSymbol({
        name: "ConstMakerPointer",
        kind: "type",
        sourceLanguage: ESourceLanguage.C,
        sourceFile: "c.h",
        span: TestSourceSpan.at(1),
        visibility: "public",
        type: "char* (*)(void)",
        isConst: true,
      });
      expect(CPointerParameter.functionPointedTo(type, symbols)).toEqual(
        result === null ? null : { result, parameters },
      );
    },
  );

  // #2774: a parameter's qualifiers are part of a function's type, its name
  // is not, and no `*` a function type holds is a pointer of its own
  it.each([
    ["its own function type", "Same**", "Callback", true],
    ["a function type one const apart", "Writable**", "Callback", false],
    ["a pointer with named parameters", "Same**", "NamedCallback", true],
    ["a function type returning a pointer", "Maker**", "MakerPointer", true],
    ["the same depth", "Same*", "Callback", false],
  ])(
    "takes a callback's address for %s: %s",
    (_case, paramType, argType, takes) => {
      const symbols = functions();
      expect(
        CPointerParameter.takesAddressOf(
          paramType,
          argType,
          CPointerParameter.depthOf(argType, symbols),
          TestCTypeContext.of(symbols),
        ),
      ).toBe(takes);
    },
  );

  it.each([
    ["Same**", 2],
    ["Callback", 1],
    ["Maker**", 2],
    ["MakerPointer", 1],
    ["uint8_t (*)(int32_t, char**)", 1],
  ])("counts %s %d pointers deep", (type, depth) => {
    expect(CPointerParameter.depthOf(type, functions())).toBe(depth);
  });

  it.each([
    ["HandlerPointer", "Handler", true],
    ["TaskHandle", "struct Task", true],
    ["HandlerPointer", "Other", false],
    ["Handler", "Handler", false],
    ["count_t", "uint32_t", false],
  ])("reads %s as pointing to %s: %s", (pointerType, pointee, points) => {
    const symbols = functions();
    expect(
      CPointerParameter.takesAddressOf(
        pointerType,
        pointee,
        CPointerParameter.depthOf(pointee, symbols),
        TestCTypeContext.of(symbols),
      ),
    ).toBe(points);
  });

  // #2774, #2777: whether a pointer value, or its address, is a parameter's
  // type; "unknown" where the run cannot say, which is never an error
  it.each([
    ["its address, the same function type", "Same**", "Callback", 1, "match"],
    ["itself, the same function type", "Same*", "Callback", 1, "match"],
    [
      "a function type one const apart",
      "Writable**",
      "Callback",
      1,
      "mismatch",
    ],
    ["another result", "Other**", "HandlerPointer", 1, "mismatch"],
    ["two pointers deeper", "Handler***", "HandlerPointer", 1, "mismatch"],
    [
      "a pointer to no function",
      "TaskHandle*",
      "HandlerPointer",
      1,
      "mismatch",
    ],
    ["a type no header declares", "Mystery**", "HandlerPointer", 1, "unknown"],
    ["a void pointer, an object pointer", "void*", "TaskHandle", 1, "match"],
    [
      "a void pointer, a function pointer",
      "void*",
      "HandlerPointer",
      1,
      "unknown",
    ],
    ["a pointer to a void pointer", "void**", "count_t", 1, "mismatch"],
  ] as const)(
    "matches %s: %s for %s",
    (_case, paramType, argType, depth, match) => {
      expect(
        CPointerParameter.argumentMatch(
          paramType,
          argType,
          depth,
          TestCTypeContext.of(functions()),
        ),
      ).toBe(match);
    },
  );

  // C adjusts a parameter of a function type to a pointer to the function
  it.each([
    ["HandlerPointer", true, true],
    ["Handler*", true, true],
    ["uint8_t (*)(int32_t)", true, true],
    ["HandlerPointer*", false, false],
    ["Handler", false, true],
    ["TaskHandle", false, false],
  ])(
    "reads %s as a pointer to a function: %s, and its parameter as taking one: %s",
    (type, pointer, taken) => {
      expect(CPointerParameter.isFunctionPointer(type, functions())).toBe(
        pointer,
      );
      expect(CPointerParameter.takesFunction(type, functions())).toBe(taken);
    },
  );

  it.each([
    ["Other**", "Other*"],
    ["TaskHandle*", "TaskHandle"],
    ["TaskHandle", "struct Task"],
    ["HandlerPointer", "uint8_t (int32_t)"],
    ["count_t", "count_t"],
  ])("reads %s as pointing to %s", (type, pointee) => {
    expect(CPointerParameter.pointeeText(type, functions())).toBe(pointee);
  });
});

/**
 * #895, #1609: how a callback type takes a cnx parameter, as C reads both.
 * 1.4 records it for a wired function: 2.2 writes the function so, and 2.1
 * holds its `mut` to it.
 */
describe("CPointerParameter.taking", () => {
  const headerTypes = (): SymbolTable => {
    const table = new SymbolTable();
    for (const [name, type, extra] of [
      ["count_t", "uint32_t", {}],
      ["const_count_t", "uint32_t", { isConst: true }],
      ["count_ref_t", "uint32_t*", {}],
      ["count_view_t", "uint32_t*", { isConst: true }],
      ["named_view_t", "const_count_t*", {}],
      ["fixed_name_t", "char*", { isConst: true, isConstPointer: true }],
      ["quad_t", "uint8_t", { arrayDimensions: [4] }],
      ["const_quad_t", "uint8_t", { arrayDimensions: [4], isConst: true }],
      ["quads_t", "quad_t", { arrayDimensions: [2] }],
      ["names_t", "char*", { arrayDimensions: [2], isConst: true }],
      [
        "fixed_names_t",
        "char*",
        { arrayDimensions: [2], isConst: true, isConstPointer: true },
      ],
      ["TaskHandle", "Task*", {}],
      ["Handler", "uint8_t (int32_t)", { isFunctionType: true }],
      ["HandlerPointer", "uint8_t (*)(int32_t)", {}],
    ] as const) {
      table.addCSymbol({
        name,
        kind: "type",
        sourceLanguage: ESourceLanguage.C,
        sourceFile: "c.h",
        span: TestSourceSpan.at(1),
        visibility: "public",
        type,
        ...extra,
      });
    }
    return table;
  };

  /** How C takes a parameter it declares `parameter` for a cnx one of `type` */
  const taken = (parameter: string, type: string, isArray = false) => {
    const [part] = TypedefParamParser.parameterTypes(`(${parameter})`);
    return CPointerParameter.taking(part, { type, isArray }, headerTypes());
  };

  it.each([
    ["uint32_t value", "value"],
    ["const uint32_t value", "value"],
    ["count_t value", "value"],
    // No header the run read declares it
    ["ticks_t value", "value"],
    ["uint32_t *value", "pointer"],
    ["constraint_t *value", "pointer"],
    // The const after the `*` is the parameter's own
    ["uint32_t *const value", "pointer"],
    ["const uint32_t *value", "pointer to const"],
    ["const uint32_t*const value", "pointer to const"],
    ["const Point *p __attribute__((unused))", "pointer to const"],
    // ... and so is the one on a pointer's typedef
    ["count_ref_t value", "pointer"],
    ["const count_ref_t value", "pointer"],
    ["count_view_t value", "pointer to const"],
    ["named_view_t value", "pointer to const"],
    ["const_count_t *value", "pointer to const"],
  ])("takes a value as %s: %s", (parameter, by) => {
    expect(taken(parameter, "u32").by).toBe(by);
  });

  // The const is the one of what the pointer points to, the level before its
  // last, where an array is the pointer C adjusts it to
  it.each([
    ["uint8_t data[4]", "pointer"],
    ["const uint8_t data[4]", "pointer to const"],
    ["quad_t data", "pointer"],
    ["const quad_t data", "pointer to const"],
    ["const_quad_t data", "pointer to const"],
    ["quad_t rows[2]", "pointer"],
    ["const quad_t rows[2]", "pointer to const"],
    ["quads_t rows", "pointer"],
    ["int32_t (*rows)[4]", "pointer"],
    ["const uint8_t (*rows)[4]", "pointer to const"],
    ["Dev *const *ports", "pointer to const"],
    ["Dev *const ports[2]", "pointer to const"],
    ["Dev **ports", "pointer"],
    ["Dev *ports[2]", "pointer"],
    ["const char **names", "pointer"],
    ["const char *names[2]", "pointer"],
    ["const char *const *names", "pointer to const"],
    ["names_t names", "pointer"],
    ["fixed_names_t names", "pointer to const"],
    ["fixed_name_t *names", "pointer to const"],
    ["uint8_t one", "value"],
  ])("takes an array as %s: %s", (parameter, by) => {
    expect(taken(parameter, "u8", true).by).toBe(by);
  });

  // A pointer to a function is the value, and points to no object to be const
  it.each([
    ["uint32_t (*source)(void)", "function"],
    ["uint32_t (*)(void)", "function"],
    ["char *(* const make)(int count)", "function"],
    ["Handler handler", "function"],
    ["Handler *handler", "function"],
    ["HandlerPointer handler", "function"],
    ["HandlerPointer *slot", "pointer"],
    ["HandlerPointer const *slot", "pointer to const"],
  ])("takes a function as %s: %s", (parameter, by) => {
    expect(taken(parameter, "tick").by).toBe(by);
  });

  it.each([
    ["TaskHandle task", "value"],
    ["struct Task *task", "value"],
    ["TaskHandle *task", "pointer"],
    ["const TaskHandle *task", "pointer to const"],
  ])(
    "takes a pointer's typedef, whose pointer is the value, as %s: %s",
    (parameter, by) => {
      expect(taken(parameter, "TaskHandle").by).toBe(by);
    },
  );

  it("takes an array of them through a pointer", () => {
    expect(taken("TaskHandle tasks[2]", "TaskHandle", true).by).toBe("pointer");
  });

  it("names the C type it takes, where cnx reads one", () => {
    expect(taken("const count_t value", "u32").type).toBe("count_t");
    expect(taken("uint32_t (*source)(void)", "tick").type).toBeNull();
  });
});
