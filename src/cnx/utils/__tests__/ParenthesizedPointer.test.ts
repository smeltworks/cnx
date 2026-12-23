import { describe, expect, it } from "vitest";

import ParenthesizedPointer from "../ParenthesizedPointer";

describe("ParenthesizedPointer.isOne", () => {
  it.each([
    ["a named pointer", "*rows", true],
    ["an unnamed one", "*", true],
    ["a pointer and its qualifiers", "* const volatile rows", true],
    ["a GCC restrict", "*__restrict__ rows", true],
    ["an unnamed const pointer", "*const", true],
    ["a pointer to a pointer", "**pp", false],
    ["a word that is no qualifier", "*int rows", false],
    ["a nested declarator", "*(*f)(int)", false],
    ["a name that is no identifier", "*2rows", false],
    ["no pointer", "rows", false],
    ["nothing", "", false],
  ])("reads %s: %s", (_shape, inner, expected) => {
    expect(ParenthesizedPointer.isOne(inner)).toBe(expected);
  });
});
