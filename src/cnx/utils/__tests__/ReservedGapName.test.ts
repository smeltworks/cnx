// cspell:ignore Reservedx
import { describe, expect, it } from "vitest";
import ReservedGapName from "../ReservedGapName";

describe("ReservedGapName", () => {
  it("reads a gap's word as spelled, with or without a number, in any case", () => {
    expect(ReservedGapName.wordOf("Reserved")).toBe("Reserved");
    expect(ReservedGapName.wordOf("Reserved12")).toBe("Reserved");
    expect(ReservedGapName.wordOf("RESERVED3")).toBe("RESERVED");
    expect(ReservedGapName.wordOf("reserved")).toBe("reserved");
  });

  it("finds no gap in a name that only starts or ends with the word", () => {
    expect(ReservedGapName.wordOf("ReservedBits")).toBeNull();
    expect(ReservedGapName.wordOf("Reservedx")).toBeNull();
    expect(ReservedGapName.wordOf("Reserved1a")).toBeNull();
    expect(ReservedGapName.wordOf("NotReserved")).toBeNull();
    expect(ReservedGapName.wordOf("Pad")).toBeNull();
  });
});
