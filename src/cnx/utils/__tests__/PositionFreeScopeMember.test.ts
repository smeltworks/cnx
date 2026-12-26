/**
 * #1643 review: a scope member is left to its position-free C name only when
 * its symbol is a type or a register -- no symbol, a variable or a function is
 * not one.
 */

import PositionFreeScopeMember from "../PositionFreeScopeMember";
import type TSymbol from "../../types/symbols/TSymbol";

const member = (kind: string): TSymbol => ({ kind }) as unknown as TSymbol;

describe("PositionFreeScopeMember.is", () => {
  it.each(["struct", "enum", "bitmap", "register"])(
    "a %s has no position to bind by",
    (kind) => {
      expect(PositionFreeScopeMember.is(member(kind))).toBe(true);
    },
  );

  it.each(["variable", "function"])(
    "a %s is the binder's, by position",
    (kind) => {
      expect(PositionFreeScopeMember.is(member(kind))).toBe(false);
    },
  );

  it("fails closed on a name that is no member the file sees", () => {
    expect(PositionFreeScopeMember.is(undefined)).toBe(false);
  });
});
