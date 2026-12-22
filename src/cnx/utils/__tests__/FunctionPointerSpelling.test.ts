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

  it("reads none of a function whose declarator nests (#2294)", () => {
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
  it("spells a pointer to a function of a type", () => {
    expect(
      FunctionPointerSpelling.pointerTo({
        result: "char*",
        parameters: "(void)",
      }),
    ).toBe("char* (*)(void)");
  });
});
