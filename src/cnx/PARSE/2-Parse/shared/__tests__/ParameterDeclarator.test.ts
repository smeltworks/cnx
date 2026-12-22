import { describe, expect, it } from "vitest";
import ParameterDeclarator from "../ParameterDeclarator";

/**
 * #1498 review: a declarator of one pointer to an array, `(*rows)[4]`, is the
 * parameter `rows[][4]`: an unsized dimension, then the sizes of its rows
 * (`ArrayDimensionText.ofPointerToArray` reads those). Any other nested
 * declarator has no sizes.
 */
describe("ParameterDeclarator on a nested declarator", () => {
  it.each([
    ["a pointer to rows of one size", "(*rows)[4]", ["", 4]],
    ["a pointer to rows of two sizes", "(*)[2][8]", ["", 2, 8]],
  ] as const)("reads %s as an array: %s", (_case, text, sizes) => {
    expect(ParameterDeclarator.extras(false, text, [])).toEqual({
      isNestedDeclarator: true,
      arrayDimensions: sizes,
    });
  });

  it("reads no sizes of a pointer to a pointer to an array", () => {
    expect(ParameterDeclarator.extras(false, "(**rows)[4]", [])).toEqual({
      isNestedDeclarator: true,
    });
  });

  it("marks a pointer to a function as one, with no rows", () => {
    expect(ParameterDeclarator.extras(false, "(*make)(void)", [])).toEqual({
      isNestedDeclarator: true,
      isFunctionPointer: true,
    });
  });
});
