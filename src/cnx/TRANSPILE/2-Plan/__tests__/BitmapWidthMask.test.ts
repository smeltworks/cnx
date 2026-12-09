import { describe, expect, it } from "vitest";

import BitmapWidthMask from "../BitmapWidthMask";

/** ADR-034: whole-bitmap arithmetic at the bitmap's width */
describe("BitmapWidthMask", () => {
  it("masks a bitmap narrower than its backing type to its width", () => {
    expect(BitmapWidthMask.of(24, "uint32_t")).toBe("0xFFFFFFU");
  });

  it("needs no mask where the width fills the backing type", () => {
    expect(BitmapWidthMask.of(8, "uint8_t")).toBeNull();
    expect(BitmapWidthMask.of(16, "uint16_t")).toBeNull();
    expect(BitmapWidthMask.of(32, "uint32_t")).toBeNull();
  });

  it("writes the mask after the value, and nothing without one", () => {
    expect(BitmapWidthMask.apply("0xFFFFFFU", "(uint32_t)(b + 1U)")).toBe(
      "(uint32_t)(b + 1U) & 0xFFFFFFU",
    );
    expect(BitmapWidthMask.apply(null, "(uint8_t)(c + 1U)")).toBe(
      "(uint8_t)(c + 1U)",
    );
  });
});
