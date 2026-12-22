import { describe, expect, it } from "vitest";

import CompilationTokens from "../CompilationTokens";
import CompilationTypeNames from "../CompilationTypeNames";

/** Whether `name` may name a type in a compilation of `code`, read as C++ */
function mayName(code: string, name: string): boolean {
  const tokens = CompilationTokens.of(code, "unit.cpp", false);
  return CompilationTypeNames.of(tokens).mayName(name);
}

describe("CompilationTypeNames.mayName", () => {
  it.each([
    ["a typedef declares", "typedef int Lamp;"],
    ["a typedef declares after another declarator", "typedef int Pin, Lamp;"],
    [
      "a typedef declares in parentheses, as a pointer to a function's",
      "typedef void (*Lamp)(int pin);",
    ],
    [
      "a typedef declares past the braces of the type it names",
      "typedef struct { int level; } Lamp;",
    ],
    ["a class's key gives", "class Lamp;"],
    [
      "a structure's key gives past an attribute",
      "struct __attribute__((packed)) Lamp { int level; };",
    ],
    ["a union's key gives", "union Lamp;"],
    ["an enumeration's key gives", "enum Lamp { on };"],
    ["a scoped enumeration's key gives", "enum class Lamp : int { on };"],
    ["an alias declares", "using Lamp = int;"],
    ["a concept declares", "template <class T> concept Lamp = true;"],
    [
      "a template's head gives a parameter a concept constrains",
      "template <std::integral Lamp> void run();",
    ],
    [
      "a template's head gives past a default whose template arguments hold a comma",
      "template <class T = Pins<1, 2>, std::integral Lamp> void run();",
    ],
  ])("is true for the name %s", (_what, code) => {
    expect(mayName(code, "Lamp")).toBe(true);
  });

  it.each([
    ["that starts with `__`", "__builtin_va_list"],
    ["with `__` past its start", "Vendor__Lamp"],
    ["that starts with `_` and a capital letter", "_Float16"],
  ])(
    "is true for a name the implementation reserves, one %s",
    (_what, name) => {
      expect(mayName("", name)).toBe(true);
    },
  );

  it("is true for any name where a module is imported, whose names the tokens do not have", () => {
    expect(mayName("import vendor; void blink(int pin);", "blink")).toBe(true);
  });

  it.each([
    ["a function's", "void blink(int pin);"],
    [
      "a member's, in the braces of a type a typedef names",
      "typedef struct { int blink; } Board;",
    ],
    ["a declaration's past a typedef's `;`", "typedef int Lamp; int blink;"],
    [
      "a declaration's past an explicit instantiation, whose `template` opens no head",
      "template struct Lamp<int>; void blink(int pin);",
    ],
  ])("is false for a name that is only %s", (_what, code) => {
    expect(mayName(code, "blink")).toBe(false);
  });

  it("is false for a name that starts with `_` and a small letter, which names no type of the implementation's", () => {
    expect(mayName("void _blink(int pin);", "_blink")).toBe(false);
  });
});
