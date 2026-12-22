import { describe, expect, it } from "vitest";
import ParameterDeclarator from "../ParameterDeclarator";

/**
 * #1498 review: a declarator of one pointer to an array, `(*rows)[4]`, is the
 * parameter `rows[][4]`. The sizes of its rows are read word by word
 * (SonarCloud S8786), and any other nested declarator has none.
 */
const rowsOf = (directText: string) =>
  ParameterDeclarator.extras(false, directText, []).arrayDimensions;

describe("ParameterDeclarator on a pointer to an array", () => {
  it.each([
    ["a named pointer", "(*rows)[4]", ["", 4]],
    ["an unnamed one, of two sizes", "(*)[2][8]", ["", 2, 8]],
    ["a qualified one, spaced", "( * const rows ) [2] [8]", ["", 2, 8]],
    ["one of two qualifiers", "(*const volatile rows)[0x10]", ["", 16]],
    ["a size a macro names", "(*rows)[ROW_SIZE]", ["", "ROW_SIZE"]],
  ] as const)("reads the rows of %s: %s", (_case, text, sizes) => {
    expect(rowsOf(text)).toEqual(sizes);
  });

  it.each([
    ["a pointer to a pointer", "(**rows)[4]"],
    ["a pointer to a function", "(*make)(void)"],
    ["two names", "(*rows cols)[4]"],
    ["a qualifier after the name", "(*rows const)[4]"],
    ["no sizes", "(*rows)"],
    ["something after the sizes", "(*rows)[4] tail"],
    ["no `*`", "(rows)[4]"],
  ])("reads no rows of %s: %s", (_case, text) => {
    expect(rowsOf(text)).toBeUndefined();
  });

  it("marks a pointer to a function as one, with no rows", () => {
    expect(ParameterDeclarator.extras(false, "(*make)(void)", [])).toEqual({
      isNestedDeclarator: true,
      isFunctionPointer: true,
    });
  });
});
