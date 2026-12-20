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
