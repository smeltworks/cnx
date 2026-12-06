// cspell:ignore Reservedx
import { describe, expect, it } from "vitest";
import ReservedGapName from "../ReservedGapName";

describe("ReservedGapName", () => {
  it("finds a gap in Reserved, with or without a number", () => {
    expect(ReservedGapName.isGap("Reserved")).toBe(true);
    expect(ReservedGapName.isGap("Reserved12")).toBe(true);
  });

  it("finds no gap in another case of the word", () => {
    expect(ReservedGapName.isGap("RESERVED")).toBe(false);
    expect(ReservedGapName.isGap("RESERVED3")).toBe(false);
    expect(ReservedGapName.isGap("reserved")).toBe(false);
  });

  it("finds no gap in a name that only starts or ends with the word", () => {
    expect(ReservedGapName.isGap("ReservedBits")).toBe(false);
    expect(ReservedGapName.isGap("Reservedx")).toBe(false);
    expect(ReservedGapName.isGap("Reserved1a")).toBe(false);
    expect(ReservedGapName.isGap("NotReserved")).toBe(false);
    expect(ReservedGapName.isGap("Pad")).toBe(false);
  });

  it("numbers gaps from 1, skipping every name already taken", () => {
    expect(ReservedGapName.unusedNumberedNames(new Set<string>(), 2)).toEqual([
      "Reserved1",
      "Reserved2",
    ]);
    expect(
      ReservedGapName.unusedNumberedNames(
        new Set(["Reserved", "Reserved1", "Reserved3"]),
        3,
      ),
    ).toEqual(["Reserved2", "Reserved4", "Reserved5"]);
  });
});
