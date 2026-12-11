import { describe, it, expect } from "vitest";
import RegisterLayout from "../RegisterLayout";
import type IRegisterMemberSymbol from "../../types/symbols/IRegisterMemberSymbol";
import type ITargetWidths from "../../types/ITargetWidths";

const WIDTHS: ITargetWidths = {
  pointerBits: 32,
  intBits: 32,
  doubleBits: 64,
  shortEnums: false,
};

/** A member whose type is the bitmap named `name` */
function memberOf(name: string): IRegisterMemberSymbol {
  return { type: { kind: "struct", name } } as unknown as IRegisterMemberSymbol;
}

describe("RegisterLayout.bytesOf: a bitmap member", () => {
  it.each([
    [8, 1n],
    [16, 2n],
    [24, 4n],
    [32, 4n],
  ])("covers its backing integer's bytes: %i bits take %i", (bits, bytes) => {
    const widths = new Map([["Flags", bits]]);
    expect(RegisterLayout.bytesOf(memberOf("Flags"), WIDTHS, widths)).toBe(
      bytes,
    );
  });

  it("keeps its own width past 64 bits, which no integer holds", () => {
    const widths = new Map([["Flags", 72]]);
    expect(RegisterLayout.bytesOf(memberOf("Flags"), WIDTHS, widths)).toBe(9n);
  });
});
