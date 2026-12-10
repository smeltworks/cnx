import type IKnownBits from "../types/IKnownBits";
import invariant from "../../../utils/invariant";
import WholeBitmapOperation from "../../../utils/WholeBitmapOperation";
import type TWholeBitmapBinaryOperator from "../../../utils/types/TWholeBitmapBinaryOperator";
import type TWholeBitmapUnaryOperator from "../../../utils/types/TWholeBitmapUnaryOperator";

/**
 * ADR-034 (#2583): which bits of a value are known at compile time, folded
 * through every whole-bitmap operation (`WholeBitmapOperation`) at a
 * bitmap's width, unsigned. Each operation is computed at the width,
 * wrapping, so its result fits it. A bit is known when it is the same for
 * every run-time value the operands' known bits allow. The fold is sound, not
 * complete: a shift amount or a divisor known only at run time leaves the
 * result unknown. A field typed by an enum whose every bit is known holds a
 * value fixed at compile time, which E0428 judges; any other field is
 * clamped at run time.
 */
/**
 * The narrowest width C computes a whole-bitmap operation in, which the
 * exact fold computes in (`WholeBitmapOperation.computedBits`)
 */
const COMPUTED_WIDTH = WholeBitmapOperation.NARROWEST_COMPUTED_BITS;
/** The operators whose result a wider computed type would change */
const WIDTH_DEPENDENT: ReadonlySet<TWholeBitmapBinaryOperator> = new Set([
  "/",
  "%",
  ">>",
]);

class KnownBits {
  /** A value none of whose bits are known; `fits` as `IKnownBits` says */
  static unknown(fits: boolean): IKnownBits {
    return { known: 0n, value: 0n, fits, exact: null };
  }

  /** Every bit set at `width` */
  static full(width: number): bigint {
    return (1n << BigInt(width)) - 1n;
  }

  /** A constant: every bit known, as C stores it in `width` unsigned bits */
  static constant(constant: number, width: number): IKnownBits {
    const exact = BigInt(constant);
    return {
      known: KnownBits.full(width),
      value: BigInt.asUintN(width, exact),
      fits: exact >= 0n && exact <= KnownBits.full(width),
      exact,
    };
  }

  /** A whole-bitmap prefix operation's result: `~` flips each known bit */
  static unary(
    operator: TWholeBitmapUnaryOperator,
    operand: IKnownBits,
  ): IKnownBits {
    switch (operator) {
      case "~":
        return KnownBits.bits(operand.known, ~operand.value);
      default:
        return KnownBits.unhandled(operator);
    }
  }

  /** A whole-bitmap binary operation's result, at `width` */
  static combine(
    operator: TWholeBitmapBinaryOperator,
    left: IKnownBits,
    right: IKnownBits,
    width: number,
  ): IKnownBits {
    const exact = KnownBits.exactOf(operator, left, right, width);
    if (exact !== null) return exact;
    switch (operator) {
      case "|":
        return KnownBits.or(left, right);
      case "&":
        return KnownBits.and(left, right);
      case "^":
        return KnownBits.bits(
          left.known & right.known,
          left.value ^ right.value,
        );
      case "+":
        return KnownBits.add(left, right, 0n, width);
      case "-":
        return KnownBits.add(left, KnownBits.flip(right, width), 1n, width);
      case "*":
        return KnownBits.multiply(left, right, width);
      case "<<":
        return KnownBits.shift(left, right, width, "<<");
      case ">>":
        return KnownBits.shift(left, right, width, ">>");
      case "/":
        return KnownBits.divide(left, right, width);
      case "%":
        return KnownBits.remainder(left, right, width);
      default:
        return KnownBits.unhandled(operator);
    }
  }

  /**
   * The result of an operation on two values known exactly, as C computes
   * it: in `uint32_t` (`WholeBitmapOperation.computedBits`), a constant
   * operand at its own value, then reduced to the width. Below the width,
   * `+`, `-`, `*`, the bitwise operators and `<<` give the same bits in any
   * wider type, so the fold computes them in 32 bits; `/`, `%` and `>>` of
   * an operand outside 32 bits, which C computes in `uint64_t`, are left
   * unknown. Null too when an operand is not known exactly -- a value with
   * every bit of the width known that may not fit it has unknown bits
   * above -- for a shift by the width or more, which #2678 decides, and for
   * a division by 0.
   */
  private static exactOf(
    operator: TWholeBitmapBinaryOperator,
    left: IKnownBits,
    right: IKnownBits,
    width: number,
  ): IKnownBits | null {
    const full = KnownBits.full(width);
    const exactly = (operand: IKnownBits): bigint | null => {
      if (operand.exact !== null) return operand.exact;
      return operand.known === full && operand.fits ? operand.value : null;
    };
    const leftValue = exactly(left);
    const rightValue = exactly(right);
    if (leftValue === null || rightValue === null) return null;
    const l = BigInt.asUintN(COMPUTED_WIDTH, leftValue);
    const r = BigInt.asUintN(COMPUTED_WIDTH, rightValue);
    const wider =
      WIDTH_DEPENDENT.has(operator) &&
      (l !== leftValue || (operator !== ">>" && r !== rightValue));
    const unknown =
      operator === "<<" || operator === ">>"
        ? r >= BigInt(width)
        : (operator === "/" || operator === "%") && r === 0n;
    if (wider || unknown) return null;
    const computed = KnownBits.computed(operator, l, r);
    return KnownBits.bits(full, BigInt.asUintN(COMPUTED_WIDTH, computed));
  }

  private static computed(
    operator: TWholeBitmapBinaryOperator,
    left: bigint,
    right: bigint,
  ): bigint {
    switch (operator) {
      case "|":
        return left | right;
      case "&":
        return left & right;
      case "^":
        return left ^ right;
      case "+":
        return left + right;
      case "-":
        return left - right;
      case "*":
        return left * right;
      case "<<":
        return left << right;
      case ">>":
        return left >> right;
      case "/":
        return left / right;
      case "%":
        return left % right;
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
   * An operation's result's known bits, its other bits 0 in `value`. The
   * result is reduced to the width, so it fits it.
   */
  private static bits(known: bigint, value: bigint): IKnownBits {
    return { known, value: value & known, fits: true, exact: null };
  }

  /** `|`: a known 1 in either operand is known */
  private static or(left: IKnownBits, right: IKnownBits): IKnownBits {
    const known = (left.known & right.known) | left.value | right.value;
    return KnownBits.bits(known, left.value | right.value);
  }

  /** `&`: a known 0 in either operand is known */
  private static and(left: IKnownBits, right: IKnownBits): IKnownBits {
    const leftZeros = left.known & ~left.value;
    const rightZeros = right.known & ~right.value;
    const known = (left.known & right.known) | leftZeros | rightZeros;
    return KnownBits.bits(known, left.value & right.value);
  }

  /** Each known bit flipped at `width`, for `a - b` as `a + ~b + 1` */
  private static flip(operand: IKnownBits, width: number): IKnownBits {
    const known = operand.known & KnownBits.full(width);
    return KnownBits.bits(known, ~operand.value);
  }

  /**
   * A sum, bit by bit from bit 0: a bit is known while both operands' bits
   * and the carry into it are. The carry out is known where both operands'
   * bits are known and equal, or where all three are known.
   */
  private static add(
    left: IKnownBits,
    right: IKnownBits,
    carryIn: bigint,
    width: number,
  ): IKnownBits {
    let known = 0n;
    let value = 0n;
    let carry: bigint | null = carryIn;
    for (let bit = 0n; bit < BigInt(width); bit++) {
      const both = ((left.known & right.known) >> bit) & 1n;
      const l = (left.value >> bit) & 1n;
      const r = (right.value >> bit) & 1n;
      if (both === 1n && carry !== null) {
        known |= 1n << bit;
        value |= (l ^ r ^ carry) << bit;
        carry = (l & r) | (l & carry) | (r & carry);
      } else {
        carry = both === 1n && l === r ? l : null;
      }
    }
    return KnownBits.bits(known, value);
  }

  /** The number of known 0 bits at the bottom, at most `width` */
  private static trailingZeros(operand: IKnownBits, width: number): number {
    let count = 0;
    const zeros = operand.known & ~operand.value;
    while (count < width && ((zeros >> BigInt(count)) & 1n) === 1n) count++;
    return count;
  }

  /** `*`: a product has at least as many low 0 bits as its operands together */
  private static multiply(
    left: IKnownBits,
    right: IKnownBits,
    width: number,
  ): IKnownBits {
    const zeros =
      KnownBits.trailingZeros(left, width) +
      KnownBits.trailingZeros(right, width);
    return KnownBits.bits(KnownBits.full(Math.min(zeros, width)), 0n);
  }

  /** A shift amount or divisor the source writes as a constant, if any */
  private static amountOf(operand: IKnownBits): bigint | null {
    return operand.exact !== null && operand.exact >= 0n ? operand.exact : null;
  }

  /**
   * A constant shift amount below the width. Whether a shift by the width or
   * more is an error is #2678's to decide, so until then nothing is known of
   * it: null.
   */
  private static shiftAmountOf(
    right: IKnownBits,
    width: number,
  ): bigint | null {
    const amount = KnownBits.amountOf(right);
    return amount === null || amount >= BigInt(width) ? null : amount;
  }

  /**
   * A constant, non-zero divisor of a left that fits the width; null
   * otherwise, since only such a left has a largest value the fold knows.
   */
  private static divisorOf(left: IKnownBits, right: IKnownBits): bigint | null {
    const divisor = KnownBits.amountOf(right);
    return !left.fits || divisor === null || divisor === 0n ? null : divisor;
  }

  /**
   * `<<` or `>>` by a constant. A shift by the width or more is left
   * unknown until #2678 decides whether it is an error.
   *
   * - `<<`: the vacated low bits are 0, the rest move up.
   * - `>>`: the bits that move down keep what was known of them. The vacated
   *   high bits are 0 only when the left fits the width; a left of a wider
   *   type brings its own higher bits down into them.
   */
  private static shift(
    left: IKnownBits,
    right: IKnownBits,
    width: number,
    operator: "<<" | ">>",
  ): IKnownBits {
    const amount = KnownBits.shiftAmountOf(right, width);
    if (amount === null) return KnownBits.unknown(true);
    const full = KnownBits.full(width);
    if (operator === "<<") {
      const vacated = (1n << amount) - 1n;
      const known = ((left.known << amount) | vacated) & full;
      return KnownBits.bits(known, left.value << amount);
    }
    const moved = (left.known >> amount) & (full >> amount);
    const vacated = left.fits ? full & ~(full >> amount) : 0n;
    return KnownBits.bits(moved | vacated, left.value >> amount);
  }

  /**
   * `/` by a constant: the quotient is at most the left's largest value
   * divided by it, so the bits above that are 0. Only a left that fits the
   * width has a largest value the fold knows.
   */
  private static divide(
    left: IKnownBits,
    right: IKnownBits,
    width: number,
  ): IKnownBits {
    const divisor = KnownBits.divisorOf(left, right);
    if (divisor === null) return KnownBits.unknown(true);
    const full = KnownBits.full(width);
    const largest = (left.value | (~left.known & full)) / divisor;
    const used = (1n << BigInt(largest.toString(2).length)) - 1n;
    return KnownBits.bits(full & ~used, 0n);
  }

  /** `%` by a constant power of two: the bits of the left below it */
  private static remainder(
    left: IKnownBits,
    right: IKnownBits,
    width: number,
  ): IKnownBits {
    const divisor = KnownBits.divisorOf(left, right);
    if (divisor === null) return KnownBits.unknown(true);
    if ((divisor & (divisor - 1n)) !== 0n) return KnownBits.unknown(true);
    const below = KnownBits.bits(KnownBits.full(width), divisor - 1n);
    return KnownBits.and(left, below);
  }

  /**
   * An operator `WholeBitmapOperation` calls a whole-bitmap operation is a
   * compile error here until this fold follows it
   */
  private static unhandled(operator: never): never {
    invariant(
      false,
      `KnownBits folds every whole-bitmap operator: ${JSON.stringify(operator)}`,
    );
  }
}

export default KnownBits;
