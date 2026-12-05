import { describe, expect, it } from "vitest";
import BitRangeText from "../BitRangeText";

describe("BitRangeText", () => {
  it("names a one-bit field by its bit", () => {
    expect(BitRangeText.of({ offset: 0, width: 1 })).toBe("bit 0");
    expect(BitRangeText.of({ offset: 7, width: 1 })).toBe("bit 7");
  });

  it("names a wider field by its first and last bit, inclusive", () => {
    expect(BitRangeText.of({ offset: 1, width: 3 })).toBe("bits 1-3");
    expect(BitRangeText.of({ offset: 6, width: 2 })).toBe("bits 6-7");
    expect(BitRangeText.of({ offset: 0, width: 32 })).toBe("bits 0-31");
  });
});
