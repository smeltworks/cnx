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

  const C = { cppMode: false };
  const CPP = { cppMode: true };
  const BYTE = { cType: "uint8_t", widthMask: null };

  it("keeps each operand one operand, whatever its precedence", () => {
    expect(BitmapWidthMask.operation(BYTE, "u", "&", "x | 0x10", C)).toBe(
      "(uint8_t)((uint32_t)u & (x | 0x10))",
    );
    expect(BitmapWidthMask.operation(BYTE, "a - 1", "*", "b", C)).toBe(
      "(uint8_t)((uint32_t)(a - 1) * b)",
    );
  });

  // `0xFFFFU * 0xFFFFU` in `int` overflows: undefined behavior
  it("computes a backing type narrower than 32 bits in uint32_t", () => {
    const half = { cType: "uint16_t", widthMask: null };
    expect(BitmapWidthMask.operation(half, "h", "*", "h2", C)).toBe(
      "(uint16_t)((uint32_t)h * h2)",
    );
    expect(BitmapWidthMask.operation(half, "h", "*", "h2", CPP)).toBe(
      "static_cast<uint16_t>(static_cast<uint32_t>(h) * h2)",
    );
    expect(BitmapWidthMask.complement(BYTE, "b", C)).toBe(
      "(uint8_t)~(uint32_t)b",
    );
  });

  it("computes a 32-bit backing type as it is, masked to the width", () => {
    const wide = { cType: "uint32_t", widthMask: "0xFFFFFFU" };
    expect(BitmapWidthMask.operation(wide, "w", "+", "1", C)).toBe(
      "((uint32_t)(w + 1) & 0xFFFFFFU)",
    );
    expect(BitmapWidthMask.complement(wide, "w", C)).toBe(
      "((uint32_t)~w & 0xFFFFFFU)",
    );
  });
});
