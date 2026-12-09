import type IKnownBits from "../types/IKnownBits";

/** The bitwise operators whose result's known bits follow from their operands' */
type TKnownBitsOperator = "|" | "&" | "^";

/**
 * ADR-034 (#2583): which bits of a value are known at compile time, folded
 * through `|`, `&`, `^` and `~` at a bitmap's width, unsigned. A field
 * typed by an enum whose every bit is known holds a value fixed at compile
 * time, which E0428 judges; any other field's value depends on the bitmap
 * at run time, and is clamped. One fold decides both a value written whole
 * and a compound's result, so a chain of operators is judged as one
 * operator is.
 */
class KnownBits {
  /** A value none of whose bits are known: a value known only at run time */
  static readonly UNKNOWN: IKnownBits = { known: 0n, value: 0n };

  /** Every bit set at `width` */
  static full(width: number): bigint {
    return (1n << BigInt(width)) - 1n;
  }

  /** A constant: every bit known, as C stores it in `width` unsigned bits */
  static constant(constant: number, width: number): IKnownBits {
    return {
      known: KnownBits.full(width),
      value: BigInt.asUintN(width, BigInt(constant)),
    };
  }

  /** `~`: each known bit flipped, the unknown ones still unknown */
  static complement(operand: IKnownBits): IKnownBits {
    return { known: operand.known, value: ~operand.value & operand.known };
  }

  /**
   * A bitwise operator's result: a bit is known where both operands' are,
   * and also where one operand alone fixes it -- a known 1 under `|`, a
   * known 0 under `&`
   */
  static combine(
    operator: TKnownBitsOperator,
    left: IKnownBits,
    right: IKnownBits,
  ): IKnownBits {
    const both = left.known & right.known;
    let known = both;
    let value: bigint;
    if (operator === "|") {
      known = both | left.value | right.value;
      value = left.value | right.value;
    } else if (operator === "&") {
      const leftZeros = left.known & ~left.value;
      const rightZeros = right.known & ~right.value;
      known = both | leftZeros | rightZeros;
      value = left.value & right.value;
    } else {
      value = left.value ^ right.value;
    }
    return { known, value: value & known };
  }

  /**
   * A field's own bits, at `offset` for `width` bits, when every one of them
   * is known; null when any is not
   */
  static fieldOf(
    bits: IKnownBits,
    offset: number,
    width: number,
  ): number | null {
    const mask = KnownBits.full(width);
    const shift = BigInt(offset);
    if (((bits.known >> shift) & mask) !== mask) return null;
    return Number((bits.value >> shift) & mask);
  }

  /** The operator a binary level folds by, or null for one it does not */
  static operatorOf(operator: string): TKnownBitsOperator | null {
    return operator === "|" || operator === "&" || operator === "^"
      ? operator
      : null;
  }
}

export default KnownBits;
