import { describe, expect, it } from "vitest";

import HeaderFileKeys from "../HeaderFileKeys";

describe("HeaderFileKeys.without", () => {
  // Review of #2745: a generated header is one file however the unit's
  // compile spells it, as every other header here is (`keyOf`)
  const real = new Map([
    ["/build/link/gen.h", "/build/real/gen.h"],
    ["/build/real/gen.h", "/build/real/gen.h"],
  ]);

  it("drops a header cnx generated under any spelling of it", () => {
    const content = new Map([
      ["/build/link/gen.h", "int generated;"],
      ["/build/real/hand.h", "int hand;"],
    ]);

    expect([
      ...HeaderFileKeys.without(content, ["/build/real/gen.h"], real).keys(),
    ]).toEqual(["/build/real/hand.h"]);
  });

  // NEGATIVE CONTROL: a header nobody generated stays
  it("keeps every header cnx did not generate", () => {
    const content = new Map([["/build/real/hand.h", "int hand;"]]);

    expect([...HeaderFileKeys.without(content, [], real).keys()]).toEqual([
      "/build/real/hand.h",
    ]);
  });
});
