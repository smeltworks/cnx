import { describe, expect, it } from "vitest";

import CallReach from "../CallReach";

/** A declaration of a C function, by its parameters' types */
const declared = (types: readonly string[] | null, isVariadic = false) => ({
  ...(types === null
    ? {}
    : {
        parameters: types.map((type, index) => ({ name: `p${index}`, type })),
      }),
  isVariadic,
});

// #2780: what a header's declarations of one C name are, in either run
describe("CallReach.cOverloads", () => {
  it("reads the prototype in a C run, preferred to a declaration of none", () => {
    const none = declared(null);
    const prototype = declared(["int"]);
    expect(CallReach.cOverloads([none, prototype], false)).toEqual([prototype]);
    expect(CallReach.cOverloads([none], false)).toEqual([none]);
    expect(CallReach.cOverloads([], false)).toEqual([]);
  });

  it("reads each distinct parameter list in a C++ run, names aside", () => {
    const widget = declared(["Widget*"]);
    const dev = declared(["Dev*"]);
    const again = { parameters: [{ name: "renamed", type: "Widget*" }] };
    expect(CallReach.cOverloads([widget, dev, again], true)).toEqual([
      widget,
      dev,
    ]);
  });

  it("tells a variadic list from a fixed one, and () from (void) not", () => {
    const fixed = declared(["int"]);
    const variadic = declared(["int"], true);
    const empty = declared(null);
    const voidList = declared([]);
    expect(CallReach.cOverloads([fixed, variadic], true)).toEqual([
      fixed,
      variadic,
    ]);
    expect(CallReach.cOverloads([empty, voidList], true)).toEqual([empty]);
  });
});

// E0982: how many arguments a function takes, and whether a call can pass that
describe("CallReach.range", () => {
  const required = { name: "a", type: "int" };
  const optional = { name: "b", type: "int", hasDefault: true };

  it.each([
    ["a function of none", [], false, { least: 0, most: 0 }],
    ["one parameter", [required], false, { least: 1, most: 1 }],
    [
      "a default argument, which a call may leave out",
      [required, optional],
      false,
      { least: 1, most: 2 },
    ],
    [
      "a variadic function, which takes any more",
      [required],
      true,
      { least: 1, most: null },
    ],
  ])("%s", (_name, parameters, isVariadic, range) => {
    expect(CallReach.range(parameters, isVariadic)).toEqual(range);
  });

  it.each([
    [0, false],
    [1, true],
    [2, true],
    [3, false],
  ])("a call of %i arguments to `f(a, b = 1)`: %s", (count, takes) => {
    expect(CallReach.takes([required, optional], false, count)).toBe(takes);
  });
});

describe("CallReach.overlap", () => {
  it.each([
    [{ least: 1, most: 1 }, { least: 1, most: 1 }, true],
    [{ least: 1, most: 1 }, { least: 2, most: 2 }, false],
    [{ least: 1, most: 3 }, { least: 3, most: 5 }, true],
    [{ least: 2, most: null }, { least: 1, most: 1 }, false],
    [{ least: 2, most: null }, { least: 5, most: 5 }, true],
    [{ least: 2, most: null }, { least: 7, most: null }, true],
  ])("%o and %o: %s", (one, other, overlaps) => {
    expect(CallReach.overlap(one, other)).toBe(overlaps);
    expect(CallReach.overlap(other, one)).toBe(overlaps);
  });
});
