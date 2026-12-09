import type IKnownBits from "../types/IKnownBits";
import invariant from "../../../utils/invariant";
import type TBitwiseBinaryOperator from "../../../utils/types/TBitwiseBinaryOperator";
import type TBitwiseUnaryOperator from "../../../utils/types/TBitwiseUnaryOperator";

/**
 * ADR-034 (#2583): which bits of a value are known at compile time, folded
 * through each operator `WholeBitmapOperation` calls bitwise, at a bitmap's
 * width, unsigned. A field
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

  /** A bitwise prefix operator's result: `~` flips each known bit */
  static unary(
    operator: TBitwiseUnaryOperator,
    operand: IKnownBits,
  ): IKnownBits {
    switch (operator) {
      case "~":
        return { known: operand.known, value: ~operand.value & operand.known };
      default:
        return KnownBits.unhandled(operator);
    }
  }

  /**
   * A bitwise operator's result: a bit is known where both operands' are,
   * and also where one operand alone fixes it -- a known 1 under `|`, a
   * known 0 under `&`
   */
  static combine(
    operator: TBitwiseBinaryOperator,
    left: IKnownBits,
    right: IKnownBits,
  ): IKnownBits {
    const both = left.known & right.known;
    switch (operator) {
      case "|": {
        const known = both | left.value | right.value;
        return { known, value: (left.value | right.value) & known };
      }
      case "&": {
        const leftZeros = left.known & ~left.value;
        const rightZeros = right.known & ~right.value;
        const known = both | leftZeros | rightZeros;
        return { known, value: left.value & right.value & known };
      }
      case "^":
        return { known: both, value: (left.value ^ right.value) & both };
      default:
        return KnownBits.unhandled(operator);
    }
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

  /**
   * An operator `WholeBitmapOperation` calls bitwise is a compile error here
   * until this fold follows it
   */
  private static unhandled(operator: never): never {
    invariant(
      false,
      `KnownBits folds every bitwise operator: ${JSON.stringify(operator)}`,
    );
  }
}

export default KnownBits;
