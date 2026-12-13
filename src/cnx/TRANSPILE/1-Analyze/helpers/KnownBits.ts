import type IComputedOperation from "../../../types/IComputedOperation";
import type IKnownBits from "../types/IKnownBits";
import invariant from "../../../utils/invariant";
import BinaryOperator from "../../../utils/BinaryOperator";
import type TWholeBitmapBinaryOperator from "../../../utils/types/TWholeBitmapBinaryOperator";
import type TWholeBitmapUnaryOperator from "../../../utils/types/TWholeBitmapUnaryOperator";

/**
 * The operators whose result's low bits depend on the type C computes them
 * in. The low bits of `~ | & ^ + - *` and `<<` are the same in any type, in
 * two's complement (derived).
 */
const TYPE_DEPENDENT: ReadonlySet<TWholeBitmapBinaryOperator> = new Set([
  "/",
  "%",
  ">>",
]);

/**
 * The operators whose result of two values that fit a width can leave it:
 * ADR-044's compile-time overflow. `~ | & ^` keep the bits of what fits, and
 * `/`, `%` and `>>` make a value no larger.
 */
const OVERFLOWING: ReadonlySet<TWholeBitmapBinaryOperator> = new Set([
  "+",
  "-",
  "*",
  "<<",
]);

/**
 * The operators that saturate at a bitmap's width when their operands fit
 * it (ADR-044's default, `IComputedOperation.operandsFit`). A `<<` drops the
 * bits it moves out, as a `u8`'s does.
 */
const SATURATING: ReadonlySet<TWholeBitmapBinaryOperator> = new Set([
  "+",
  "-",
  "*",
]);

/**
 * ADR-034 (#2583): which bits of a value are known at compile time, folded
 * through every whole-bitmap operation (`WholeBitmapOperation`) at a
 * bitmap's width, unsigned. Each operation's result is at the width: a `+`,
 * `-` or `*` of operands that fit it saturates there (ADR-044), and any
 * other is computed and reduced to it. A bit is known when it is the same for
 * every run-time value the operands' known bits allow. The fold is sound, not
 * complete: a shift amount or a divisor known only at run time leaves the
 * result unknown. A field typed by an enum whose every bit is known holds a
 * value fixed at compile time, which E0428 judges; any other field is
 * clamped at run time.
 */

class KnownBits {
  /** A value none of whose bits are known; `fits` as `IKnownBits` says */
  static unknown(fits: boolean): IKnownBits {
    return { known: 0n, value: 0n, fits, exact: null };
  }

  /** Every bit set at `width` */
  static full(width: number): bigint {
    return (1n << BigInt(width)) - 1n;
  }

  /**
   * A constant: every bit known, as C stores it in `width` unsigned bits.
   * A `bigint`, since a literal past 2^53 is a value no `number` holds.
   */
  static constant(exact: bigint, width: number): IKnownBits {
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

  /**
   * A whole-bitmap binary operation's result, at `width`, computed in the
   * type 2.1 decided for it (`IComputedOperation`). An operation 2.1 does
   * not convert an operand of has a float operand, computed in a type the
   * fold does not know: E0925 keeps a float from `| & ^` and `<<`, so it is
   * `+ - *`, folded only on exact values, or `/`, `%` or `>>`, of which
   * nothing is known (derived from the owner's ruling on #2583: what is
   * known at compile time is an error). `link` is the operator's index in
   * its level, whose shift width a shift's amount must stay below.
   */
  static combine(
    operator: TWholeBitmapBinaryOperator,
    left: IKnownBits,
    right: IKnownBits,
    width: number,
    computed: IComputedOperation,
    link = 0,
  ): IKnownBits {
    const incomplete = !computed.complete;
    if (incomplete && TYPE_DEPENDENT.has(operator)) {
      return KnownBits.unknown(true);
    }
    const shiftWidth = computed.shiftWidths[link] ?? width;
    const fits = computed.operandsFit[link] === true;
    const exact = KnownBits.exactOf(
      operator,
      left,
      right,
      width,
      computed,
      shiftWidth,
      fits,
    );
    if (exact !== null) return exact;
    // A float's bits are not an integer's: only an exact integer value, the
    // constant evaluator's, is folded
    if (incomplete) {
      return KnownBits.unknown(true);
    }
    const inRange = KnownBits.transfer(
      operator,
      left,
      right,
      width,
      shiftWidth,
    );
    if (!fits || !KnownBits.maySaturate(operator, left, right, width)) {
      return inRange;
    }
    // An operand that may not fit has bits above the width the transfer
    // function does not follow into the helper's wider parameter
    return left.fits && right.fits
      ? KnownBits.orLimit(operator, inRange, width)
      : KnownBits.unknown(true);
  }

  /** The standard transfer function of each operator, at `width` */
  private static transfer(
    operator: TWholeBitmapBinaryOperator,
    left: IKnownBits,
    right: IKnownBits,
    width: number,
    shiftWidth: number,
  ): IKnownBits {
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
        return KnownBits.shift(left, right, width, shiftWidth, "<<");
      case ">>":
        return KnownBits.shift(left, right, width, shiftWidth, ">>");
      case "/":
        return KnownBits.divide(left, right, width);
      case "%":
        return KnownBits.remainder(left, right, width);
      default:
        return KnownBits.unhandled(operator);
    }
  }

  /**
   * ADR-044 "Compile time first": the result of a whole-bitmap `+`, `-`, `*`
   * or `<<` on two values known exactly, when it is outside 0 to 2^width -
   * 1, which is E0910 (owner ruling on #1618: anything the compiler can
   * catch at compile time is a compile error, and a folded value is checked
   * at the target's width). Null when it fits, when the fold does not know
   * it exactly, and for any other operator. `link` is as `combine` takes it.
   */
  static overflowOf(
    operator: TWholeBitmapBinaryOperator,
    left: IKnownBits,
    right: IKnownBits,
    width: number,
    computed: IComputedOperation,
    link = 0,
  ): bigint | null {
    if (!OVERFLOWING.has(operator)) return null;
    const result = KnownBits.mathematical(
      operator,
      left,
      right,
      width,
      computed,
      computed.shiftWidths[link] ?? width,
    );
    if (result === null) return null;
    return result < 0n || result > KnownBits.full(width) ? result : null;
  }

  /**
   * The result of an operation on two values known exactly, as C computes
   * it (`mathematical`), reduced to the width
   */
  private static exactOf(
    operator: TWholeBitmapBinaryOperator,
    left: IKnownBits,
    right: IKnownBits,
    width: number,
    computed: IComputedOperation,
    shiftWidth: number,
    fits: boolean,
  ): IKnownBits | null {
    const result = KnownBits.mathematical(
      operator,
      left,
      right,
      width,
      computed,
      shiftWidth,
    );
    if (result === null) return null;
    const saturates = fits && SATURATING.has(operator);
    return KnownBits.bits(
      KnownBits.full(width),
      saturates
        ? KnownBits.nearest(result, width)
        : BigInt.asUintN(computed.bits, result),
    );
  }

  /**
   * ADR-044: a `+`, `-` or `*` that may saturate is its result in range or
   * the width's limit, all ones for `+` and `*` and 0 for `-`, so a bit is
   * known where the two agree: `(c & 0xFC) - 4` has two low 0 bits either
   * way, and `(c | 0x03) + 1` has none.
   */
  private static orLimit(
    operator: TWholeBitmapBinaryOperator,
    inRange: IKnownBits,
    width: number,
  ): IKnownBits {
    const full = KnownBits.full(width);
    const limit = operator === "-" ? 0n : full;
    const agreed = inRange.known & ~(inRange.value ^ limit) & full;
    return KnownBits.bits(agreed, limit & agreed);
  }

  /** ADR-044: the value of the width nearest to an exact result */
  private static nearest(result: bigint, width: number): bigint {
    if (result < 0n) return 0n;
    const full = KnownBits.full(width);
    return result > full ? full : result;
  }

  /**
   * ADR-044: whether a `+`, `-` or `*` of two operands that fit the width
   * can leave it for some run-time value their known bits allow, and so
   * saturate: its largest result is past the width's, or its smallest
   * below 0. An unknown bit is 1 in an operand's largest value and 0 in its
   * smallest. An operand that may not fit has no largest value the fold
   * knows.
   */
  private static maySaturate(
    operator: TWholeBitmapBinaryOperator,
    left: IKnownBits,
    right: IKnownBits,
    width: number,
  ): boolean {
    if (!SATURATING.has(operator)) return false;
    if (!left.fits || !right.fits) return true;
    const full = KnownBits.full(width);
    const largest = (operand: IKnownBits): bigint =>
      (operand.value | ~operand.known) & full;
    if (operator === "-") return (left.value & full) < largest(right);
    return operator === "+"
      ? largest(left) + largest(right) > full
      : largest(left) * largest(right) > full;
  }

  /**
   * The result of an operation on two values known exactly, each value
   * operand converted to the computed type and a shift's count as it is,
   * before any reduction: the one exact result the fold and E0910 read.
   * Null when an operand is not known exactly -- a value with every bit of
   * the width known that may not fit it has unknown bits above -- for a
   * shift by its shift width or more or by a negative amount, which #2678
   * decides, and for a division by 0.
   */
  private static mathematical(
    operator: TWholeBitmapBinaryOperator,
    left: IKnownBits,
    right: IKnownBits,
    width: number,
    computed: IComputedOperation,
    shiftWidth: number,
  ): bigint | null {
    const leftValue = KnownBits.exactValue(left, width);
    const rightValue = KnownBits.exactValue(right, width);
    if (leftValue === null || rightValue === null) return null;
    // A `+`, `-` or `*` is judged on the numbers written, as a u8's is:
    // `5 + -3` is 2, and C's unsigned sum of the converted operands is 2
    // too wherever the result fits
    if (SATURATING.has(operator)) {
      return KnownBits.computed(operator, leftValue, rightValue);
    }
    const shift = BinaryOperator.isShift(operator);
    const l = BigInt.asUintN(computed.bits, leftValue);
    const r = shift ? rightValue : BigInt.asUintN(computed.bits, rightValue);
    const unknown = shift
      ? r < 0n || r >= BigInt(shiftWidth)
      : (operator === "/" || operator === "%") &&
        KnownBits.isZeroDivisor(right, width, computed);
    if (unknown) return null;
    return KnownBits.computed(operator, l, r);
  }

  /**
   * Whether C divides by 0 with this divisor of a whole-bitmap `/` or `%`:
   * it is known exactly and is 0 in the type the operation is computed in.
   * An operation is reduced to the bitmap's width, so `(WIDE | 0)` with WIDE
   * 0x100 is 0 in a bitmap8, where the constant fold reads 0x100. `(WIDE + 0)`
   * is E0910 before any divisor is judged: the sum is outside the width.
   */
  static isZeroDivisor(
    divisor: IKnownBits,
    width: number,
    computed: IComputedOperation,
  ): boolean {
    const value = KnownBits.exactValue(divisor, width);
    return value !== null && BigInt.asUintN(computed.bits, value) === 0n;
  }

  /**
   * A value known exactly: a constant as the evaluator folds it, or one with
   * every bit of the width known that has none above it. Null otherwise.
   */
  private static exactValue(operand: IKnownBits, width: number): bigint | null {
    if (operand.exact !== null) return operand.exact;
    return operand.known === KnownBits.full(width) && operand.fits
      ? operand.value
      : null;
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
   * A constant shift amount below the shift width, the shifted value's own
   * width that E0873 judges an amount against (the bitmap's, for a bitmap).
   * Whether a bitmap shifted by its width or more, or by a negative amount,
   * is an error is #2678's to decide, so until then nothing is known of it:
   * null.
   */
  private static shiftAmountOf(
    right: IKnownBits,
    shiftWidth: number,
  ): bigint | null {
    const amount = KnownBits.amountOf(right);
    return amount === null || amount >= BigInt(shiftWidth) ? null : amount;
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
   * `<<` or `>>` by a constant below the shift width. An amount at or above
   * the bitmap's width but below a wider left's own width moves every known
   * bit out of the width.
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
    shiftWidth: number,
    operator: "<<" | ">>",
  ): IKnownBits {
    const amount = KnownBits.shiftAmountOf(right, shiftWidth);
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
   * width has a largest value the fold knows. A power of two divides as a
   * `>>` shifts, so each bit of the left moves down with what was known of
   * it: `(c | 0x0C) / 4` has its low two bits set, as `(c | 0x0C) >> 2` has.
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
    const high = full & ~used;
    if ((divisor & (divisor - 1n)) !== 0n) return KnownBits.bits(high, 0n);
    const amount = BigInt(divisor.toString(2).length - 1);
    const moved = (left.known >> amount) & (full >> amount);
    return KnownBits.bits(high | moved, left.value >> amount);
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
