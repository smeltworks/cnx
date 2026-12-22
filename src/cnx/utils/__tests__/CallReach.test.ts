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
