import { describe, expect, it } from "vitest";
import FunctionPointerSpelling from "../FunctionPointerSpelling";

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

describe("FunctionPointerSpelling.isDeclarator", () => {
  it.each([
    ["a named declarator", "(*make)(void)", true],
    ["an unnamed one", "(*)(int)", true],
    ["a name with a digit and an underscore", "(*on_read2)(int, char*)", true],
    ["a pointer to an array", "(*rows)[4]", false],
    ["a function", "f(void)", false],
    ["a pointer to a function pointer", "(**make)(void)", false],
    ["a type before it", "int (*make)(void)", false],
    ["an array", "data[4]", false],
  ])("reads %s", (_shape, declarator, expected) => {
    expect(FunctionPointerSpelling.isDeclarator(declarator)).toBe(expected);
  });
});
