import { describe, expect, it } from "vitest";
import TruthBit from "../TruthBit";

describe("TruthBit", () => {
  it("is C's truth of a value: 0 for zero, 1 for anything else", () => {
    expect(TruthBit.of(0)).toBe(0);
    expect(TruthBit.of(1)).toBe(1);
    expect(TruthBit.of(2)).toBe(1);
    expect(TruthBit.of(-1)).toBe(1);
    expect(TruthBit.of(0x80000000)).toBe(1);
  });
});
