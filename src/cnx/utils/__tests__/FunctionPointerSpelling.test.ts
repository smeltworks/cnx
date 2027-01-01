import { describe, expect, it } from "vitest";
import FunctionPointerSpelling from "../FunctionPointerSpelling";
import ESourceLanguage from "../types/ESourceLanguage";
import TestSourceSpan from "../../types/__testUtils__/testSourceSpan";

describe("FunctionPointerSpelling.of", () => {
  it.each([
    ["int32_t (*)(int32_t)", "int32_t", "(int32_t)"],
    // #2543: a `*` before the declarator is the result's
    ["char* (*)(void)", "char*", "(void)"],
    ["void (* )(void)", "void", "(void)"],
    ["const char* (*)(const char*, int)", "const char*", "(const char*, int)"],
    ["_Atomic(int) (*)(void)", "_Atomic(int)", "(void)"],
    [
      "struct { void (*cb)(int); } (*)(void)",
      "struct { void (*cb)(int); }",
      "(void)",
    ],
    ["void (*)(void (*)(int), int)", "void", "(void (*)(int), int)"],
    // The list beside the innermost `(*)` is the pointer's own; what stands
    // around it is what the function it points to returns
    ["void (*(*)(int a, int b))(char)", "void (*)(char)", "(int a, int b)"],
    ["int (*(*)(int))[3]", "int (*)[3]", "(int)"],
    [
      "char* (*(*(*)(int a))(int b))(long)",
      "char* (*(*)(int b))(long)",
      "(int a)",
    ],
    // A bracket in a literal is none of the type's
    ["int (*)(int a['('], int b)", "int", "(int a['('], int b)"],
    ["int (*(*)(int a[')']))(long)", "int (*)(long)", "(int a[')'])"],
    [
      'struct { int a["]"[0]]; } (*)(int)',
      'struct { int a["]"[0]]; }',
      "(int)",
    ],
  ])("reads %s", (type, result, parameters) => {
    expect(FunctionPointerSpelling.of(type)).toEqual({ result, parameters });
  });

  it.each([
    ["a type with no declarator", "int32_t"],
    ["an array of function pointers", "int (*[4])(int)"],
    ["a pointer to a function pointer", "int (**)(int)"],
    ["a declarator with no parameter list", "int (*)"],
    ["a declarator that never closes", "int (*"],
    ["no result", "(*)(int)"],
    ["a parenthesized type with no pointer", "_Atomic(int)"],
    ["text after the parameter list", "int (*)(int) tail"],
    ["a function that takes a function pointer", "void (int (*)(int), int)"],
    ["a struct whose member is one", "struct { void (*cb)(int); }"],
    ["a pointer to an array of function pointers", "void (*(*)[3])(int)"],
    ["a nested pointer with no result", "(*(*)(int))(char)"],
    ["a nested declarator with no suffix", "void (*(*)(int))"],
  ])("reads none in %s", (_shape, type) => {
    expect(FunctionPointerSpelling.of(type)).toBeNull();
  });
});

// #2774: a function type's text, as its typedef records it
describe("FunctionPointerSpelling.ofFunctionType", () => {
  it.each([
    ["uint8_t (int32_t, const char*)", "uint8_t", "(int32_t, const char*)"],
    ["char* (void)", "char*", "(void)"],
    ["void (uint8_t (*)(int32_t), int)", "void", "(uint8_t (*)(int32_t), int)"],
    ["void (int a['('], int b)", "void", "(int a['('], int b)"],
  ])("reads %s", (type, result, parameters) => {
    expect(FunctionPointerSpelling.ofFunctionType(type)).toEqual({
      result,
      parameters,
    });
  });

  it.each([
    ["a type with no parameter list", "uint8_t"],
    ["no result", "(int)"],
    ["a list that never opens", "int)"],
  ])("reads none in %s", (_shape, type) => {
    expect(FunctionPointerSpelling.ofFunctionType(type)).toBeNull();
  });
});

// #2786: a C function's type, its parameter list as its header writes it
describe("FunctionPointerSpelling.ofCFunction", () => {
  const cFunction = (type: string, parameterList: string | null) =>
    ({
      name: "f",
      kind: "function",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "c.h",
      span: TestSourceSpan.at(1),
      visibility: "public",
      type,
      parameterList,
    }) as const;

  it.each([
    ["int32_t", "int32_t values[2], ...", "(int32_t values[2], ...)"],
    ["void", "void", "(void)"],
    ["uint16_t", "", "()"],
  ])("reads a %s function of (%s)", (type, list, parameters) => {
    expect(FunctionPointerSpelling.ofCFunction(cFunction(type, list))).toEqual({
      result: type,
      parameters,
    });
  });

  it("spells the qualifiers its header writes before the result", () => {
    expect(
      FunctionPointerSpelling.ofCFunction({
        ...cFunction("char*", "void"),
        qualifiedType: "const char*",
      }),
    ).toEqual({ result: "const char*", parameters: "(void)" });
  });

  it("reads none of a function whose list its header's parser could not read", () => {
    expect(
      FunctionPointerSpelling.ofCFunction(cFunction("uint32_t", null)),
    ).toBeNull();
  });
});

describe("FunctionPointerSpelling.declaratorParameters", () => {
  it.each([
    ["a named declarator", "(*make)(void)", "(void)"],
    ["an unnamed one", "(*)(int)", "(int)"],
    [
      "a name with a digit and an underscore",
      "(*on_read2)(int, char*)",
      "(int, char*)",
    ],
    // #1498: as 1.2 spells it, its words apart
    ["a list with names", "(*h)(uint32_t code)", "(uint32_t code)"],
    ["a qualified pointer", "(*const make)(void)", "(void)"],
    ["an unnamed qualified pointer", "(*const)(int)", "(int)"],
    ["a word that is no qualifier", "(*int make)(void)", null],
    ["a nested declarator", "(*(*make)(int))(char)", null],
    ["a pointer to an array", "(*rows)[4]", null],
    ["a function", "f(void)", null],
    ["a pointer to a function pointer", "(**make)(void)", null],
    ["a type before it", "int (*make)(void)", null],
    ["an array", "data[4]", null],
  ])("reads %s", (_shape, declarator, expected) => {
    expect(FunctionPointerSpelling.declaratorParameters(declarator)).toBe(
      expected,
    );
  });
});

describe("FunctionPointerSpelling.pointerTo", () => {
  it.each([
    ["char*", "(void)", "char* (*)(void)"],
    ["_Atomic(int)", "(void)", "_Atomic(int) (*)(void)"],
    ["void (*)(char)", "(int a)", "void (*(*)(int a))(char)"],
    ["int (*)[3]", "(int a)", "int (*(*)(int a))[3]"],
    [
      "char* (*(*)(int b))(long)",
      "(int a)",
      "char* (*(*(*)(int a))(int b))(long)",
    ],
    [
      "struct { void (*cb)(int); }",
      "(void)",
      "struct { void (*cb)(int); } (*)(void)",
    ],
  ])(
    "spells a pointer to a function of (%s, %s)",
    (result, parameters, type) => {
      expect(FunctionPointerSpelling.pointerTo({ result, parameters })).toBe(
        type,
      );
      // `of` reads back what it was spelled from
      expect(FunctionPointerSpelling.of(type)).toEqual({ result, parameters });
    },
  );
});

// ADR-029: a function cnx writes is declared in the type its place returns
describe("FunctionPointerSpelling.declared", () => {
  it.each([
    ["uint32_t", "tick(void)", "uint32_t tick(void)"],
    ["const char*", "label(int code)", "const char* label(int code)"],
    ["void (*)(char)", "tick(void)", "void (*tick(void))(char)"],
    ["int (*)[3]", "rows(int a)", "int (*rows(int a))[3]"],
  ])(
    "writes a declarator of type %s where its name stands",
    (type, declarator, declared) => {
      expect(FunctionPointerSpelling.declared(type, declarator)).toBe(declared);
    },
  );
});
