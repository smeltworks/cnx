import { describe, it, expect } from "vitest";
import ArrayTypedefShape from "../ArrayTypedefShape";

/** `typedef struct { ... } grid_t[2][3];` */
const grid = { name: "grid_t", dimensions: [2, 3] };

describe("ArrayTypedefShape", () => {
  it.each([
    ["the typedef itself", [2, 3], grid, [], []],
    ["an array of it", [4, 2, 3], grid, [4], []],
    ["a row of it", [3], grid, [], [2]],
    ["an element of it", [], grid, [], [2, 3]],
    ["no typedef", [4, 5], undefined, [4, 5], []],
  ])("divides the sizes of %s", (_what, sizes, typedef, before, taken) => {
    expect(ArrayTypedefShape.writtenBefore(sizes, typedef)).toEqual(before);
    expect(ArrayTypedefShape.taken(sizes, typedef)).toEqual(taken);
  });
});
