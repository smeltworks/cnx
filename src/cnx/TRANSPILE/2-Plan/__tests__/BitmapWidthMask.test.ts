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
  const BOTH = [true, true];
  const BYTE = {
    cType: "uint8_t",
    widthMask: null,
    computedType: "uint32_t",
    saturatesAt: null,
    converted: BOTH,
  };

  it("keeps each operand one operand, whatever its precedence", () => {
    expect(BitmapWidthMask.operation(BYTE, "u", "&", "x | 0x10", C)).toBe(
      "(uint8_t)((uint32_t)u & (uint32_t)(x | 0x10))",
    );
    expect(BitmapWidthMask.operation(BYTE, "a - 1", "*", "b", C)).toBe(
      "(uint8_t)((uint32_t)(a - 1) * (uint32_t)b)",
    );
  });

  // `0xFFFF * 0xFFFF` in `int` overflows: undefined behavior
  it("converts every value operand to the computed type", () => {
    const half = {
      cType: "uint16_t",
      widthMask: null,
      computedType: "uint32_t",
      saturatesAt: null,
      converted: BOTH,
    };
    expect(BitmapWidthMask.operation(half, "h", "*", "h2", C)).toBe(
      "(uint16_t)((uint32_t)h * (uint32_t)h2)",
    );
    expect(BitmapWidthMask.operation(half, "h", "*", "h2", CPP)).toBe(
      "static_cast<uint16_t>(static_cast<uint32_t>(h) * static_cast<uint32_t>(h2))",
    );
    expect(BitmapWidthMask.complement(BYTE, "b", C)).toBe(
      "(uint8_t)((uint32_t)b ^ (uint32_t)0xFFU)",
    );
  });

  // A `bitmap32` of two `u16` operands was `(uint32_t)(a * b)`, in `int`
  it("computes a 32-bit backing type in uint32_t too", () => {
    const word = {
      cType: "uint32_t",
      widthMask: null,
      computedType: "uint32_t",
      saturatesAt: null,
      converted: BOTH,
    };
    expect(BitmapWidthMask.operation(word, "a", "*", "b", C)).toBe(
      "(uint32_t)((uint32_t)a * (uint32_t)b)",
    );
  });

  // A narrower computed type would change `/`, `%` and `>>` of `big`
  it("computes in the planned type, which an operand may widen", () => {
    const wide = {
      cType: "uint8_t",
      widthMask: null,
      computedType: "uint64_t",
      saturatesAt: null,
      converted: BOTH,
    };
    expect(BitmapWidthMask.operation(wide, "p", "/", "big", C)).toBe(
      "(uint8_t)((uint64_t)p / (uint64_t)big)",
    );
  });

  // 2.1 converts neither a shift's count nor an operand of unknown width,
  // such as a C macro or a float
  it("leaves an operand 2.1 does not convert as it is, one operand", () => {
    const shift = { ...BYTE, converted: [true, false] };
    expect(BitmapWidthMask.operation(shift, "p", "<<", "n + 1", C)).toBe(
      "(uint8_t)((uint32_t)p << (n + 1))",
    );
    expect(BitmapWidthMask.operation(shift, "p", ">>", "n", C)).toBe(
      "(uint8_t)((uint32_t)p >> n)",
    );
    const floatFirst = { ...BYTE, converted: [false, true] };
    expect(BitmapWidthMask.operation(floatFirst, "k", "*", "p", C)).toBe(
      "(uint8_t)(k * (uint32_t)p)",
    );
    expect(
      BitmapWidthMask.complement({ ...BYTE, converted: [false] }, "M", C),
    ).toBe("(uint8_t)(M ^ (uint32_t)0xFFU)");
  });

  // `a * b * MACRO`: the second link's left is the first link's result, a
  // value of the backing type, so it is converted though `a` is not
  it("converts a later link's left operand, and reads its right operand's flag", () => {
    const chain = { ...BYTE, converted: [false, true, false] };
    expect(BitmapWidthMask.operation(chain, "a", "*", "b", C, 0)).toBe(
      "(uint8_t)(a * (uint32_t)b)",
    );
    expect(
      BitmapWidthMask.operation(
        chain,
        "(uint8_t)(a * (uint32_t)b)",
        "*",
        "M",
        C,
        1,
      ),
    ).toBe("(uint8_t)((uint32_t)(uint8_t)(a * (uint32_t)b) * M)");
  });

  it("masks a bitmap24 to its width after the operation", () => {
    const tri = {
      cType: "uint32_t",
      widthMask: "0xFFFFFFU",
      computedType: "uint32_t",
      saturatesAt: null,
      converted: BOTH,
    };
    expect(BitmapWidthMask.operation(tri, "w", "+", "1", C)).toBe(
      "((uint32_t)((uint32_t)w + (uint32_t)1) & 0xFFFFFFU)",
    );
    expect(BitmapWidthMask.complement(tri, "w", C)).toBe(
      "((uint32_t)((uint32_t)w ^ (uint32_t)0xFFFFFFU) & 0xFFFFFFU)",
    );
  });
});
