import { describe, expect, it } from "vitest";

import KnownBits from "../KnownBits";
import type IKnownBits from "../../types/IKnownBits";
import type TWholeBitmapBinaryOperator from "../../../../utils/types/TWholeBitmapBinaryOperator";
import type IComputedOperation from "../../../../types/IComputedOperation";

/**
 * An operation 2.1 computes in `uint32_t`, both operands converted, one of
 * them wider than the bitmap or signed: computed and reduced to the width
 */
const IN_32: IComputedOperation = {
  bits: 32,
  converted: [true, true],
  complete: true,
  operandsFit: [false],
  shiftWidths: [],
};
/** One whose operands fit the bitmap's width: its `+ - *` saturate there */
const AT_WIDTH: IComputedOperation = { ...IN_32, operandsFit: [true] };
const combine = (
  operator: TWholeBitmapBinaryOperator,
  left: IKnownBits,
  right: IKnownBits,
  width: number,
  computed: IComputedOperation = IN_32,
  link = 0,
): IKnownBits =>
  KnownBits.combine(operator, left, right, width, computed, link);

/**
 * ADR-034 (#2583): the bits of a value written to a whole bitmap known at
 * compile time, folded through every whole-bitmap operation at the
 * bitmap's width, unsigned.
 */
describe("KnownBits", () => {
  const byte = (value: number) => KnownBits.constant(BigInt(value), 8);
  /** A run-time value with these bits known, which fits the width or not */
  const partly = (known: number, value: number, fits = true): IKnownBits => ({
    known: BigInt(known),
    value: BigInt(value & known),
    fits,
    exact: null,
  });
  const shape = (bits: IKnownBits) => ({
    known: bits.known,
    value: bits.value,
  });

  it("knows every bit of a constant, as C stores it unsigned at the width", () => {
    expect(shape(byte(0x03))).toEqual({ known: 0xffn, value: 0x03n });
    expect(shape(byte(-4))).toEqual({ known: 0xffn, value: 0xfcn });
    expect(shape(KnownBits.constant(-1n, 24))).toEqual({
      known: 0xffffffn,
      value: 0xffffffn,
    });
    expect(byte(0x03).fits).toBe(true);
    expect(byte(-4).fits).toBe(false);
    expect(byte(0x100).fits).toBe(false);
  });

  it("flips the known bits under `~`, at the width, and leaves unknown ones unknown", () => {
    expect(shape(KnownBits.unary("~", byte(0xfe)))).toEqual(shape(byte(0x01)));
    expect(shape(KnownBits.unary("~", KnownBits.unknown(false)))).toEqual(
      shape(KnownBits.unknown(false)),
    );
  });

  it("knows a bit a known 1 sets under `|`, and one a known 0 clears under `&`", () => {
    expect(
      shape(combine("|", KnownBits.unknown(false), byte(0x03), 8)),
    ).toEqual({ known: 0x03n, value: 0x03n });
    expect(
      shape(combine("&", KnownBits.unknown(false), byte(0xfc), 8)),
    ).toEqual({ known: 0x03n, value: 0x00n });
  });

  it("knows a bit under `^` only where both operands know it", () => {
    expect(
      shape(combine("^", KnownBits.unknown(false), byte(0x03), 8)).known,
    ).toBe(0n);
    expect(shape(combine("^", byte(0x0f), byte(0x03), 8))).toEqual(
      shape(byte(0x0c)),
    );
  });

  it("knows the vacated low bits of `<<` by a constant as 0", () => {
    const result = combine("<<", partly(0, 0), byte(2), 8);
    expect(shape(result)).toEqual({ known: 0x03n, value: 0n });
    expect(combine("<<", partly(0, 0), partly(0, 0), 8).known).toBe(0n);
  });

  it("knows the low 0 bits of a product, from both operands", () => {
    const result = combine("*", partly(0x01, 0), byte(4), 8);
    expect(shape(result)).toEqual({ known: 0x07n, value: 0n });
  });

  it("knows a sum's low bits up to the first unknown carry", () => {
    const result = combine("+", partly(0x03, 0x03), byte(1), 8);
    expect(shape(result)).toEqual({ known: 0x03n, value: 0n });
    const borrow = combine("-", partly(0x03, 0x00), byte(1), 8);
    expect(shape(borrow)).toEqual({ known: 0x03n, value: 0x03n });
  });

  it("knows the vacated high bits of `>>`, `/` and `%` only of a value that fits", () => {
    expect(shape(combine(">>", partly(0, 0), byte(6), 8))).toEqual({
      known: 0xfcn,
      value: 0n,
    });
    expect(combine(">>", partly(0, 0, false), byte(6), 8).known).toBe(0n);
    expect(shape(combine("/", partly(0, 0), byte(64), 8))).toEqual({
      known: 0xfcn,
      value: 0n,
    });
    // A power of two divides as `>>` shifts: the left's bits 2 and 3, known
    // set, are the quotient's bits 0 and 1, and its top two bits are 0
    expect(shape(combine("/", partly(0x0c, 0x0c), byte(4), 8))).toEqual({
      known: 0xc3n,
      value: 0x03n,
    });
    expect(shape(combine("/", partly(0x0c, 0x0c), byte(4), 8))).toEqual(
      shape(combine(">>", partly(0x0c, 0x0c), byte(2), 8)),
    );
    // NEGATIVE CONTROL: any other divisor moves no bit, so only the high
    // bits its quotient cannot reach are known
    expect(shape(combine("/", partly(0x0c, 0x0c), byte(5), 8))).toEqual({
      known: 0xc0n,
      value: 0n,
    });
    // and a left that may pass the width has no bit the fold can move
    expect(combine("/", partly(0x0c, 0x0c, false), byte(4), 8).known).toBe(0n);
    expect(shape(combine("%", partly(0x01, 0x01), byte(4), 8))).toEqual({
      known: 0xfdn,
      value: 0x01n,
    });
    expect(combine("%", partly(0, 0), byte(3), 8).known).toBe(0n);
  });

  // C does not define a shift by the width or more (#2678)
  it("knows nothing of a shift by the width or more, even of a constant", () => {
    for (const operator of ["<<", ">>"] as const) {
      for (const amount of [8, 9]) {
        expect(shape(combine(operator, byte(0x81), byte(amount), 8))).toEqual({
          known: 0n,
          value: 0n,
        });
        expect(
          combine(operator, partly(0xff, 0, true), byte(amount), 8).known,
        ).toBe(0n);
      }
    }
    expect(shape(combine("<<", byte(0x81), byte(7), 8))).toEqual({
      known: 0xffn,
      value: 0x80n,
    });
  });

  // Every operand a constant: the value is judged at compile time
  it("knows every bit of an operation on constants, computed at the width", () => {
    const exact = (
      operator: TWholeBitmapBinaryOperator,
      l: number,
      r: number,
    ) => shape(combine(operator, byte(l), byte(r), 8)).value;
    expect(exact("*", 0x7f, 4)).toBe(0xfcn);
    expect(exact("/", 0xfe, 3)).toBe(0x54n);
    expect(exact("%", 0xfe, 3)).toBe(0x02n);
    expect(exact("-", 0x01, 0x02)).toBe(0xffn);
    expect(exact("+", 0xff, 0x101)).toBe(0x00n);
    expect(combine("/", byte(4), byte(0), 8).known).toBe(0n);
    expect(combine("*", partly(0xff, 0x7f, false), byte(4), 8).known).toBe(
      0x03n,
    );
  });

  // Each value operand is converted to the type 2.1 decided, so the result
  // is that type's, reduced to the width
  it("computes an operation on exact values in the type 2.1 decided for it", () => {
    const in64: IComputedOperation = { ...IN_32, bits: 64 };
    const wide = KnownBits.constant(0x1_0000_0004n, 8);
    const above = KnownBits.constant(0x1_0000_0000n, 8);
    expect(shape(combine("/", wide, above, 8, in64))).toEqual(shape(byte(1)));
    expect(shape(combine("%", byte(0xff), above, 8, in64))).toEqual(
      shape(byte(0xff)),
    );
    // in `uint32_t` the divisor is 0, so nothing is known
    expect(combine("/", wide, above, 8).known).toBe(0n);
    // a negative operand is converted as C converts it: -1 is 0xFFFFFFFF
    const negative = KnownBits.constant(-1n, 8);
    expect(shape(combine("%", byte(0x05), negative, 8))).toEqual(
      shape(byte(0x05)),
    );
    expect(shape(combine("/", byte(0xff), negative, 8))).toEqual(
      shape(byte(0)),
    );
    // a shift's count is no value operand, so it is never converted: a
    // negative one is unknown
    expect(combine(">>", byte(0xf0), byte(4), 8).known).toBe(0xffn);
    expect(combine("<<", byte(0x01), negative, 8).known).toBe(0n);
    // nor cut to 32 bits: 0x100000001 is no shift by 1
    const pastWord = KnownBits.constant(0x1_0000_0001n, 8);
    expect(combine("<<", byte(0x01), pastWord, 8).known).toBe(0n);
  });

  // E0873 judges the amount against the shifted value's own width, so the
  // fold follows every shift below it: a u16 shifted at a bitmap8
  it("follows a shift below the left operand's own width, not the bitmap's", () => {
    const fromU16: IComputedOperation = { ...IN_32, shiftWidths: [16] };
    const register = KnownBits.constant(0xab00n, 8);
    expect(shape(combine(">>", register, byte(8), 8, fromU16))).toEqual({
      known: 0xffn,
      value: 0xabn,
    });
    expect(shape(combine(">>", register, byte(12), 8, fromU16))).toEqual({
      known: 0xffn,
      value: 0x0an,
    });
    expect(combine(">>", register, byte(16), 8, fromU16).known).toBe(0n);
    // only the link the width is recorded for: a later link's left is the
    // bitmap's
    expect(combine(">>", register, byte(8), 8, fromU16, 1).known).toBe(0n);
    // bit by bit, an amount past the bitmap's width moves every bit out
    expect(shape(combine("<<", partly(0, 0), byte(9), 8, fromU16))).toEqual({
      known: 0xffn,
      value: 0n,
    });
    expect(shape(combine(">>", partly(0, 0), byte(9), 8, fromU16))).toEqual({
      known: 0xffn,
      value: 0n,
    });
    expect(combine(">>", partly(0, 0, false), byte(9), 8, fromU16).known).toBe(
      0n,
    );
    expect(combine("<<", partly(0, 0), byte(16), 8, fromU16).known).toBe(0n);
  });

  // An operand 2.1 does not convert is a float, whose type the fold does not
  // know: an operation with one is folded on exact values only, and nothing
  // is known of a `/`, `%` or `>>`
  it("folds an operation 2.1 converts an operand of not on exact values only", () => {
    const partial: IComputedOperation = {
      bits: 32,
      converted: [true, false],
      complete: false,
      operandsFit: [false],
      shiftWidths: [],
    };
    for (const [operator, expected] of [
      ["|", 0x43n],
      ["&", 0x00n],
      ["^", 0x43n],
      ["+", 0x43n],
      ["-", 0xc3n],
      ["*", 0xc0n],
    ] as const) {
      expect(
        shape(combine(operator, byte(0x03), byte(0x40), 8, partial)),
        operator,
      ).toEqual({ known: 0xffn, value: expected });
    }
    expect(shape(combine("<<", byte(0x03), byte(0x03), 8, partial))).toEqual({
      known: 0xffn,
      value: 0x18n,
    });
    for (const operator of ["/", "%", ">>"] as const) {
      expect(combine(operator, byte(0x40), byte(0x02), 8, partial)).toEqual(
        KnownBits.unknown(true),
      );
    }
    expect(combine("*", byte(0x04), partly(0, 0), 8, partial)).toEqual(
      KnownBits.unknown(true),
    );
    for (const operator of ["|", "<<", "+"] as const) {
      expect(
        combine(operator, partly(0x03, 0x03), byte(0x02), 8, partial),
        operator,
      ).toEqual(KnownBits.unknown(true));
    }
  });

  // A divisor C divides by as 0: known exactly and 0 in the computed type.
  // An operation's result is reduced to the width, a constant is not
  it("finds a divisor that is 0 once reduced to the width", () => {
    expect(KnownBits.isZeroDivisor(byte(0), 8, IN_32)).toBe(true);
    expect(KnownBits.isZeroDivisor(byte(0x100), 8, IN_32)).toBe(false);
    const reduced = combine("+", byte(0x100), byte(0), 8);
    expect(KnownBits.isZeroDivisor(reduced, 8, IN_32)).toBe(true);
    expect(KnownBits.isZeroDivisor(partly(0xfe, 0), 8, IN_32)).toBe(false);
    expect(KnownBits.isZeroDivisor(partly(0xff, 0, false), 8, IN_32)).toBe(
      false,
    );
  });

  // ADR-044: operands that fit the width saturate there, so a result that
  // may leave the width is its sum or all ones, and the fold claims no bit
  it("knows nothing of a `+`, `-` or `*` that may saturate", () => {
    const high = partly(0xf0, 0xf0);
    expect(shape(combine("+", high, byte(0x10), 8, AT_WIDTH)).known).toBe(0n);
    expect(shape(combine("*", high, byte(2), 8, AT_WIDTH)).known).toBe(0n);
    const low = partly(0xf0, 0x00);
    expect(shape(combine("-", low, byte(0x10), 8, AT_WIDTH)).known).toBe(0n);
    // Computed and reduced, the same operations keep their low bits
    expect(shape(combine("+", high, byte(0x10), 8))).toEqual({
      known: 0xe0n,
      value: 0x00n,
    });
  });

  // Saturated, a sum or a product is all ones and a difference is 0, so a
  // bit the result in range shares with that limit is known either way
  it("keeps the bits a result that may saturate shares with its limit", () => {
    // 0x?C - 4 is 0x?8 with two low 0 bits, and 0 when it saturates
    expect(
      shape(combine("-", partly(0x03, 0x00), byte(0x04), 8, AT_WIDTH)),
    ).toEqual({ known: 0x03n, value: 0x00n });
    // 0x?F + 0x10 is 0x?F, and 0xFF when it saturates
    expect(
      shape(combine("+", partly(0x0f, 0x0f), byte(0x10), 8, AT_WIDTH)),
    ).toEqual({ known: 0x0fn, value: 0x0fn });
    // 0x?C + 4 has two low 0 bits in range, and two low 1 bits saturated
    expect(
      shape(combine("+", partly(0x03, 0x00), byte(0x04), 8, AT_WIDTH)).known,
    ).toBe(0n);
  });

  // A `+`, `-` or `*` is judged on the numbers written: C's unsigned sum of
  // the converted operands is the same value wherever the result fits
  it("computes a sum with a negative constant as the numbers written", () => {
    const minusThree = KnownBits.constant(-3n, 8);
    expect(KnownBits.overflowOf("+", byte(5), minusThree, 8, IN_32)).toBeNull();
    expect(shape(combine("+", byte(5), minusThree, 8)).value).toBe(2n);
    expect(KnownBits.overflowOf("+", byte(1), minusThree, 8, IN_32)).toBe(-2n);
    expect(KnownBits.overflowOf("*", byte(2), minusThree, 8, IN_32)).toBe(-6n);
  });

  it("knows the bits of a `+`, `-` or `*` that cannot leave the width", () => {
    // 0x?5 + 1 is at most 0xF6, and 0x?5 - 4 at least 0x01
    expect(
      shape(combine("+", partly(0x0f, 0x05), byte(0x01), 8, AT_WIDTH)),
    ).toEqual({ known: 0x0fn, value: 0x06n });
    expect(
      shape(combine("-", partly(0x0f, 0x05), byte(0x04), 8, AT_WIDTH)),
    ).toEqual({ known: 0x0fn, value: 0x01n });
    // 0x0? * 4 is at most 0x3C: its two low bits are 0
    expect(
      shape(combine("*", partly(0xf0, 0x00), byte(4), 8, AT_WIDTH)),
    ).toEqual({ known: 0x03n, value: 0x00n });
  });

  it("gives an exact result that leaves the width its nearest value", () => {
    expect(shape(combine("+", byte(0xff), byte(1), 8, AT_WIDTH)).value).toBe(
      0xffn,
    );
    expect(shape(combine("-", byte(1), byte(2), 8, AT_WIDTH)).value).toBe(0n);
    expect(shape(combine("*", byte(0x80), byte(2), 8, AT_WIDTH)).value).toBe(
      0xffn,
    );
    // `<<` drops the bits it moves out, as a `u8`'s does
    expect(shape(combine("<<", byte(0x81), byte(1), 8, AT_WIDTH)).value).toBe(
      0x02n,
    );
    // Computed and reduced, the carry out of the width is dropped
    expect(shape(combine("+", byte(0xff), byte(1), 8)).value).toBe(0n);
  });

  it("keeps bits a later operator leaves alone: `(x | 0x03) & 0xFF`", () => {
    const fixed = combine("|", KnownBits.unknown(false), byte(0x03), 8);
    const kept = combine("&", fixed, byte(0xff), 8);
    expect(KnownBits.fieldOf(kept, 0, 2)).toBe(3);
    expect(KnownBits.fieldOf(kept, 2, 6)).toBeNull();
  });

  it("reads a field's bits only when every one is known", () => {
    expect(KnownBits.fieldOf(partly(0x01, 0x01), 0, 2)).toBeNull();
    expect(KnownBits.fieldOf(byte(0x0c), 2, 2)).toBe(3);
  });

  // JavaScript's own bitwise operators are signed 32-bit; a bitmap32 field
  // at bit 31 is read as its unsigned bits
  it("reads a field at bit 31 of a 32-bit value unsigned", () => {
    const top = KnownBits.constant(0x80000000n, 32);
    expect(KnownBits.fieldOf(top, 30, 2)).toBe(2);
    expect(KnownBits.fieldOf(KnownBits.unary("~", top), 30, 2)).toBe(1);
  });

  /**
   * Soundness by brute force at 8 bits: for every concrete value each
   * abstract operand allows, the operation as C computes it in `int`, then
   * reduced to 8 bits as each whole-bitmap operation is, has every bit the
   * fold claims, and fits. A value that does not fit may be any `int` with
   * those low bits, negative or wider.
   */
  describe("is sound against every value C can compute", () => {
    const masks = [0x00, 0xff, 0x0f, 0xf0, 0x03, 0xfc, 0x01, 0x80, 0x55, 0xc3];
    const operands: IKnownBits[] = [];
    for (const known of masks) {
      for (const value of [0x00, 0xff, 0xa5, 0x5a, 0x0c]) {
        operands.push(partly(known, value, true), partly(known, value, false));
      }
    }
    const constants = [0, 1, 2, 3, 4, 6, 7, 8, 9, 64, 255, 256, 0x101];
    /** Each value the bits allow: in 0..255, or also one width below and above */
    const concrete = (bits: IKnownBits): number[] => {
      const known = Number(bits.known);
      const value = Number(bits.value);
      const all: number[] = [];
      const [low, high] = bits.fits ? [0, 255] : [-512, 767];
      for (let x = low; x <= high; x++) {
        if ((x & known) === value) all.push(x);
      }
      return all;
    };
    /** At most 16 of them, spread across the list */
    const sample = (values: number[]): number[] =>
      values.filter((_, index) => index % Math.ceil(values.length / 16) === 0);
    const inC: Record<
      TWholeBitmapBinaryOperator,
      (l: number, r: number) => number | null
    > = {
      "|": (l, r) => l | r,
      "&": (l, r) => l & r,
      "^": (l, r) => l ^ r,
      "+": (l, r) => l + r,
      "-": (l, r) => l - r,
      "*": (l, r) => l * r,
      "<<": (l, r) => (r < 23 ? l * 2 ** r : null),
      ">>": (l, r) => (r < 31 ? l >> r : null),
      "/": (l, r) => (r === 0 ? null : Math.trunc(l / r)),
      "%": (l, r) => (r === 0 ? null : l % r),
    };
    /** A result reduced to 8 bits, as an operation computed and reduced is */
    const reduced = (result: number): number => result & 0xff;
    const check = (
      operator: TWholeBitmapBinaryOperator,
      left: IKnownBits,
      right: IKnownBits,
      computed: IComputedOperation = IN_32,
      stored: (result: number) => number = reduced,
    ) => {
      const claim = combine(operator, left, right, 8, computed);
      const known = Number(claim.known);
      const value = Number(claim.value);
      const rights =
        right.exact === null ? sample(concrete(right)) : [Number(right.exact)];
      for (const l of concrete(left)) {
        for (const r of rights) {
          const result = inC[operator](l, r);
          if (result === null) continue;
          const sound = (stored(result) & known) === value && claim.fits;
          if (!sound) {
            expect.fail(`${l} ${operator} ${r} = ${result} breaks the claim`);
          }
        }
      }
    };

    for (const operator of Object.keys(inC) as TWholeBitmapBinaryOperator[]) {
      it(`under \`${operator}\``, () => {
        for (const left of operands) {
          for (const constant of constants)
            check(operator, left, byte(constant));
          if (operator === "<<" || operator === ">>") continue;
          for (const right of operands.slice(0, 12))
            check(operator, left, right);
        }
      });
    }

    /**
     * ADR-044: with operands that fit the width, a `+`, `-` or `*` gives
     * the value of the width nearest its exact result, and every other
     * operator's result is reduced as before
     */
    describe("of operands that fit the width, whose `+ - *` saturate", () => {
      const fitting = operands.filter((operand) => operand.fits);
      const nearest = (result: number): number =>
        Math.min(Math.max(result, 0), 0xff);
      for (const operator of Object.keys(inC) as TWholeBitmapBinaryOperator[]) {
        const stored =
          operator === "+" || operator === "-" || operator === "*"
            ? nearest
            : reduced;
        it(`under \`${operator}\``, () => {
          for (const left of fitting) {
            for (const constant of constants.filter((each) => each <= 0xff)) {
              check(operator, left, byte(constant), AT_WIDTH, stored);
            }
            if (operator === "<<" || operator === ">>") continue;
            for (const right of fitting.slice(0, 12)) {
              check(operator, left, right, AT_WIDTH, stored);
            }
          }
        });
      }
    });

    it("under `~`", () => {
      for (const operand of operands) {
        const claim = KnownBits.unary("~", operand);
        expect(claim.fits).toBe(true);
        for (const x of concrete(operand)) {
          expect(~x & 0xff & Number(claim.known)).toBe(Number(claim.value));
        }
      }
    });
  });
});
