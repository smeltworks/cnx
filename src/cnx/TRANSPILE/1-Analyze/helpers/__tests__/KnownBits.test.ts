import { describe, expect, it } from "vitest";

import KnownBits from "../KnownBits";

/**
 * ADR-034 (#2583): the bits of a value written to a whole bitmap known at
 * compile time, folded at the bitmap's width, unsigned.
 */
describe("KnownBits", () => {
  const byte = (value: number) => KnownBits.constant(value, 8);

  it("knows every bit of a constant, as C stores it unsigned at the width", () => {
    expect(byte(0x03)).toEqual({ known: 0xffn, value: 0x03n });
    expect(byte(-4)).toEqual({ known: 0xffn, value: 0xfcn });
    expect(KnownBits.constant(-1, 24)).toEqual({
      known: 0xffffffn,
      value: 0xffffffn,
    });
  });

  it("flips the known bits under `~`, at the width, and leaves unknown ones unknown", () => {
    expect(KnownBits.complement(byte(0xfe))).toEqual(byte(0x01));
    expect(KnownBits.complement(byte(0x00))).toEqual(byte(0xff));
    expect(KnownBits.complement(KnownBits.UNKNOWN)).toEqual(KnownBits.UNKNOWN);
  });

  it("knows a bit a known 1 sets under `|`, whatever the other operand", () => {
    const result = KnownBits.combine("|", KnownBits.UNKNOWN, byte(0x03));
    expect(result).toEqual({ known: 0x03n, value: 0x03n });
  });

  it("knows a bit a known 0 clears under `&`, whatever the other operand", () => {
    const result = KnownBits.combine("&", KnownBits.UNKNOWN, byte(0xfc));
    expect(result).toEqual({ known: 0x03n, value: 0x00n });
  });

  it("knows a bit under `^` only where both operands know it", () => {
    expect(KnownBits.combine("^", KnownBits.UNKNOWN, byte(0x03))).toEqual(
      KnownBits.UNKNOWN,
    );
    expect(KnownBits.combine("^", byte(0x0f), byte(0x03))).toEqual(byte(0x0c));
  });

  it("keeps bits a later operator leaves alone: `(x | 0x03) & 0xFF`", () => {
    const fixed = KnownBits.combine("|", KnownBits.UNKNOWN, byte(0x03));
    const kept = KnownBits.combine("&", fixed, byte(0xff));
    expect(KnownBits.fieldOf(kept, 0, 2)).toBe(3);
    expect(KnownBits.fieldOf(kept, 2, 6)).toBeNull();
  });

  it("reads a field's bits only when every one is known", () => {
    const partial = { known: 0x01n, value: 0x01n };
    expect(KnownBits.fieldOf(partial, 0, 2)).toBeNull();
    expect(KnownBits.fieldOf(byte(0x0c), 2, 2)).toBe(3);
  });

  // JavaScript's own bitwise operators are signed 32-bit; a bitmap32 field
  // at bit 31 is read as its unsigned bits
  it("reads a field at bit 31 of a 32-bit value unsigned", () => {
    const top = KnownBits.constant(0x80000000, 32);
    expect(KnownBits.fieldOf(top, 30, 2)).toBe(2);
    expect(KnownBits.fieldOf(KnownBits.complement(top), 30, 2)).toBe(1);
  });

  it("folds only the bitwise operators", () => {
    expect(["|", "&", "^", "+", "<<"].map(KnownBits.operatorOf)).toEqual([
      "|",
      "&",
      "^",
      null,
      null,
    ]);
  });
});
