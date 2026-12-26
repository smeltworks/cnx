import { describe, expect, it } from "vitest";

import CPointerParameter from "../CPointerParameter";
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

  it.each([
    ["HandlerPointer", true],
    ["Handler*", true],
    ["uint8_t (*)(int32_t)", true],
    ["HandlerPointer*", false],
    ["Handler", false],
    ["TaskHandle", false],
  ])("reads %s as a pointer to a function: %s", (type, pointer) => {
    expect(CPointerParameter.isFunctionPointer(type, functions())).toBe(
      pointer,
    );
  });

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
