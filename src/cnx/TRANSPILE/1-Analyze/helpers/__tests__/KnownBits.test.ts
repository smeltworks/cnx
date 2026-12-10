import { describe, expect, it } from "vitest";

import KnownBits from "../KnownBits";
import type IKnownBits from "../../types/IKnownBits";
import type TWholeBitmapBinaryOperator from "../../../../utils/types/TWholeBitmapBinaryOperator";

/**
 * ADR-034 (#2583): the bits of a value written to a whole bitmap known at
 * compile time, folded through every whole-bitmap operation at the
 * bitmap's width, unsigned.
 */
describe("KnownBits", () => {
  const byte = (value: number) => KnownBits.constant(value, 8);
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
    expect(shape(KnownBits.constant(-1, 24))).toEqual({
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
      shape(KnownBits.combine("|", KnownBits.unknown(false), byte(0x03), 8)),
    ).toEqual({ known: 0x03n, value: 0x03n });
    expect(
      shape(KnownBits.combine("&", KnownBits.unknown(false), byte(0xfc), 8)),
    ).toEqual({ known: 0x03n, value: 0x00n });
  });

  it("knows a bit under `^` only where both operands know it", () => {
    expect(
      shape(KnownBits.combine("^", KnownBits.unknown(false), byte(0x03), 8))
        .known,
    ).toBe(0n);
    expect(shape(KnownBits.combine("^", byte(0x0f), byte(0x03), 8))).toEqual(
      shape(byte(0x0c)),
    );
  });

  it("knows the vacated low bits of `<<` by a constant as 0", () => {
    const result = KnownBits.combine("<<", partly(0, 0), byte(2), 8);
    expect(shape(result)).toEqual({ known: 0x03n, value: 0n });
    expect(KnownBits.combine("<<", partly(0, 0), partly(0, 0), 8).known).toBe(
      0n,
    );
  });

  it("knows the low 0 bits of a product, from both operands", () => {
    const result = KnownBits.combine("*", partly(0x01, 0), byte(4), 8);
    expect(shape(result)).toEqual({ known: 0x07n, value: 0n });
  });

  it("knows a sum's low bits up to the first unknown carry", () => {
    const result = KnownBits.combine("+", partly(0x03, 0x03), byte(1), 8);
    expect(shape(result)).toEqual({ known: 0x03n, value: 0n });
    const borrow = KnownBits.combine("-", partly(0x03, 0x00), byte(1), 8);
    expect(shape(borrow)).toEqual({ known: 0x03n, value: 0x03n });
  });

  it("knows the vacated high bits of `>>`, `/` and `%` only of a value that fits", () => {
    expect(shape(KnownBits.combine(">>", partly(0, 0), byte(6), 8))).toEqual({
      known: 0xfcn,
      value: 0n,
    });
    expect(KnownBits.combine(">>", partly(0, 0, false), byte(6), 8).known).toBe(
      0n,
    );
    expect(shape(KnownBits.combine("/", partly(0, 0), byte(64), 8))).toEqual({
      known: 0xfcn,
      value: 0n,
    });
    expect(
      shape(KnownBits.combine("%", partly(0x01, 0x01), byte(4), 8)),
    ).toEqual({ known: 0xfdn, value: 0x01n });
    expect(KnownBits.combine("%", partly(0, 0), byte(3), 8).known).toBe(0n);
  });

  // C does not define a shift by the width or more (#2678)
  it("knows nothing of a shift by the width or more, even of a constant", () => {
    for (const operator of ["<<", ">>"] as const) {
      for (const amount of [8, 9]) {
        expect(
          shape(KnownBits.combine(operator, byte(0x81), byte(amount), 8)),
        ).toEqual({ known: 0n, value: 0n });
        expect(
          KnownBits.combine(operator, partly(0xff, 0, true), byte(amount), 8)
            .known,
        ).toBe(0n);
      }
    }
    expect(shape(KnownBits.combine("<<", byte(0x81), byte(7), 8))).toEqual({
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
    ) => shape(KnownBits.combine(operator, byte(l), byte(r), 8)).value;
    expect(exact("*", 0x7f, 4)).toBe(0xfcn);
    expect(exact("/", 0xfe, 3)).toBe(0x54n);
    expect(exact("%", 0xfe, 3)).toBe(0x02n);
    expect(exact("-", 0x01, 0x02)).toBe(0xffn);
    expect(exact("+", 0xff, 0x101)).toBe(0x00n);
    expect(KnownBits.combine("/", byte(4), byte(0), 8).known).toBe(0n);
    expect(
      KnownBits.combine("*", partly(0xff, 0x7f, false), byte(4), 8).known,
    ).toBe(0x03n);
  });

  // C computes an operand outside 32 bits in `uint64_t`, where these differ
  it("does not fold `/`, `%` or `>>` of an operand outside 32 bits exactly", () => {
    const wide = KnownBits.constant(0x1_0000_0004, 8);
    const negative = KnownBits.constant(-7, 8);
    for (const operator of ["/", "%"] as const) {
      expect(KnownBits.combine(operator, wide, byte(1), 8).known).toBe(0n);
    }
    // `>>` knows only the bits that move down from the width, not bit 7,
    // which comes from above it
    expect(shape(KnownBits.combine(">>", wide, byte(1), 8))).toEqual({
      known: 0x7fn,
      value: 0x02n,
    });
    expect(KnownBits.combine("/", byte(0xff), negative, 8).known).toBe(0n);
    expect(KnownBits.combine("%", byte(0xff), negative, 8).known).toBe(0n);
    // `>>` reads its count, not a value: a count in range is still folded
    expect(KnownBits.combine(">>", byte(0xf0), byte(4), 8).known).toBe(0xffn);
    // the same bits below the width in any wider type
    expect(shape(KnownBits.combine("+", wide, byte(1), 8)).value).toBe(0x05n);
  });

  it("keeps bits a later operator leaves alone: `(x | 0x03) & 0xFF`", () => {
    const fixed = KnownBits.combine(
      "|",
      KnownBits.unknown(false),
      byte(0x03),
      8,
    );
    const kept = KnownBits.combine("&", fixed, byte(0xff), 8);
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
    const top = KnownBits.constant(0x80000000, 32);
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
    const check = (
      operator: TWholeBitmapBinaryOperator,
      left: IKnownBits,
      right: IKnownBits,
    ) => {
      const claim = KnownBits.combine(operator, left, right, 8);
      const known = Number(claim.known);
      const value = Number(claim.value);
      const rights =
        right.exact === null ? sample(concrete(right)) : [Number(right.exact)];
      for (const l of concrete(left)) {
        for (const r of rights) {
          const result = inC[operator](l, r);
          if (result === null) continue;
          const sound = (result & 0xff & known) === value && claim.fits;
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
