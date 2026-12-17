import { describe, expect, it } from "vitest";

import CPointerParameter from "../CPointerParameter";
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
});

describe("CPointerParameter typedef chain (#2602)", () => {
  it("follows each typedef, and says which one was const", () => {
    expect(CPointerParameter.spellings("Alias", typedefs())).toEqual([
      { text: "Alias", typedefConst: false },
      { text: "TaskHandle", typedefConst: false },
      { text: "struct Task *", typedefConst: false },
    ]);
    expect(CPointerParameter.spellings("text_t", typedefs())).toEqual([
      { text: "text_t", typedefConst: false },
      { text: "char*", typedefConst: true },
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
      { text: "Alias", typedefConst: false },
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

  it("drops const and volatile, and spaces them out", () => {
    expect(CPointerParameter.unqualified("const  volatile uint8_t")).toBe(
      "uint8_t",
    );
  });
});
