import { describe, expect, it } from "vitest";
import HoldingWidth from "../HoldingWidth";

describe("HoldingWidth.of", () => {
  it.each([
    [1, 8],
    [4, 8],
    [8, 8],
    [9, 16],
    [12, 16],
    [16, 16],
    [24, 32],
    [32, 32],
    [33, 64],
    [64, 64],
  ])("holds %i bits in the %i-bit integer", (bits, width) => {
    expect(HoldingWidth.of(bits)).toBe(width);
  });

  it("is null past 64 bits, which no integer holds", () => {
    expect(HoldingWidth.of(65)).toBeNull();
  });
});
