import { describe, it, expect } from "vitest";
import accessGenerators from "../AccessExprGenerator";
import TranspileState from "../../../../../TranspileState";

describe("AccessExprGenerator", () => {
  // #1668 review: the generators take the capacity the typer gives the
  // measured value -- a string's, or null for anything else -- rather than a
  // type info a caller assembled for them
  describe("generateCapacityProperty", () => {
    it.each([
      [64, "64"],
      [255, "255"],
    ])("returns a string's capacity %i", (capacity, code) => {
      const result = accessGenerators.generateCapacityProperty(capacity);
      expect(result.code).toBe(code);
      expect(result.effects).toHaveLength(0);
    });

    it("throws for a value with no capacity", () => {
      expect(() => accessGenerators.generateCapacityProperty(null)).toThrow(
        "E0887 rejects this in pass 2.1",
      );
    });
  });

  describe("generateSizeProperty", () => {
    it.each([
      [64, "65"],
      [127, "128"],
    ])(
      "returns a string's capacity %i plus its terminator",
      (capacity, code) => {
        const result = accessGenerators.generateSizeProperty(capacity);
        expect(result.code).toBe(code);
        expect(result.effects).toHaveLength(0);
      },
    );

    it("throws for a value with no capacity", () => {
      expect(() => accessGenerators.generateSizeProperty(null)).toThrow(
        "E0887 rejects this in pass 2.1",
      );
    });
  });

  describe("generateBitmapFieldAccess", () => {
    // #2241: the mask is BitUtils.maskHex, the write side's, at every width.
    // It was computed in 32-bit JavaScript, so a 32-bit field read `& 0x0`
    // and a 31-bit one `& 0x-80000001`
    it.each([
      ["status", 0, 1, "((status >> 0) & 0x1U)"],
      ["flags", 7, 1, "((flags >> 7) & 0x1U)"],
      ["reg", 2, 2, "((reg >> 2) & 0x3U)"],
      ["arr[i].field", 0, 3, "((arr[i].field >> 0) & 0x7U)"],
      ["control", 4, 4, "((control >> 4) & 0xFU)"],
      ["data", 8, 8, "((data >> 8) & 0xFFU)"],
      ["word", 0, 16, "((word >> 0) & 0xFFFFU)"],
      ["near", 1, 31, "((near >> 1) & 0x7FFFFFFFU)"],
      ["whole", 0, 32, "((whole >> 0) & 0xFFFFFFFFU)"],
    ])(
      "reads %s at offset %i, width %i, as %s",
      (result, offset, width, code) => {
        const output = accessGenerators.generateBitmapFieldAccess(
          result,
          { offset, width },
          null,
          new TranspileState(),
        );
        expect(output.code).toBe(code);
        expect(output.effects).toHaveLength(0);
      },
    );
  });
});
