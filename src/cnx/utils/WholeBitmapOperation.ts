import type TAssignmentOperator from "../types/syntax/TAssignmentOperator";
import type TBinaryOperator from "../types/syntax/TBinaryOperator";
import type TExpression from "../types/syntax/TExpression";
import type TUnaryOperator from "../types/syntax/TUnaryOperator";
import COMPOUND_BINARY_OPERATORS from "../types/syntax/COMPOUND_BINARY_OPERATORS";
import WHOLE_BITMAP_BINARY_ROLES from "./constants/WHOLE_BITMAP_BINARY_ROLES";
import WHOLE_BITMAP_UNARY_ROLES from "./constants/WHOLE_BITMAP_UNARY_ROLES";
import ExpressionShape from "./ExpressionShape";
import type TValueDestination from "./types/TValueDestination";
import type IWholeBitmapOperation from "./types/IWholeBitmapOperation";
import type TWholeBitmapBinaryOperator from "./types/TWholeBitmapBinaryOperator";
import type TWholeBitmapUnaryOperator from "./types/TWholeBitmapUnaryOperator";
import type TWholeBitmapRole from "./types/TWholeBitmapRole";
import type IComputedOperation from "../types/IComputedOperation";
import type IOperandWidth from "./types/IOperandWidth";

/**
 * ADR-034: the one decision of which operators are whole-bitmap operations,
 * read from the two role tables, and of which operations in a file are, by
 * where each result goes (`bitmapAt`). 2.1 asks it once for the file
 * (`WholeBitmapOperations`); the analyzer's compound clamp, its known-bits
 * fold and 2.2's plan of the operations computed at a bitmap's width read
 * that answer, so no site keeps a list.
 */
class WholeBitmapOperation {
  /**
   * The binary operator a compound assignment applies to a whole bitmap,
   * or null for `<-`, which is a write and not an operation
   */
  static ofCompound(
    operator: TAssignmentOperator,
  ): TWholeBitmapBinaryOperator | null {
    if (operator === "<-") return null;
    const binary = COMPOUND_BINARY_OPERATORS[operator];
    return WholeBitmapOperation.isOperationBinary(binary) ? binary : null;
  }

  /**
   * The whole-bitmap operation `expression` is the result of, its
   * parentheses removed; null when it is none. A binary level holds
   * operators of one precedence, so its first operator's role is its own.
   */
  static of(expression: TExpression): IWholeBitmapOperation | null {
    const inner = ExpressionShape.unparenthesized(expression);
    if (inner.kind === "binary") {
      const operator = inner.operators[0];
      const role = WHOLE_BITMAP_BINARY_ROLES[operator];
      return WholeBitmapOperation.isOperation(role)
        ? { operator, kind: role }
        : null;
    }
    if (inner.kind === "unary") {
      const role = WHOLE_BITMAP_UNARY_ROLES[inner.operator];
      return WholeBitmapOperation.isOperation(role)
        ? { operator: inner.operator, kind: role }
        : null;
    }
    return null;
  }

  /**
   * The one decision (derived from ADR-034 and the #1754 rulings, "the
   * result must be of type u16" and "everything on the right must be of the
   * type on the left") of the bitmap an operation is computed at the width
   * of; null when it is no whole-bitmap operation. A result that goes to a
   * place is the place's type: the place's bitmap, or none when the place
   * is of another type. A result that goes to no place is a bitmap's when
   * every operand that is not a literal is a value of that bitmap.
   * `bitmapOf` types an operand.
   */
  static bitmapAt(
    destination: TValueDestination,
    operands: readonly TExpression[],
    bitmapOf: (operand: TExpression) => string | null,
  ): string | null {
    if (destination !== null) {
      return destination.kind === "bitmap" ? destination.bitmap : null;
    }
    const read = operands
      .filter(
        (operand) =>
          ExpressionShape.unparenthesized(operand).kind !== "literal",
      )
      .map(bitmapOf);
    const bitmap = read[0] ?? null;
    return bitmap !== null && read.every((each) => each === bitmap)
      ? bitmap
      : null;
  }

  /**
   * The bitmap a value that goes to no place is of: a whole-bitmap
   * operation's, as `bitmapAt` decides it, or a value's own bitmap as
   * `leafBitmap` names it; null when it is no bitmap's
   */
  static bitmapOf(
    expression: TExpression,
    leafBitmap: (leaf: TExpression) => string | null,
  ): string | null {
    const inner = ExpressionShape.unparenthesized(expression);
    const operands = WholeBitmapOperation.valueOperands(inner);
    if (operands === null) return leafBitmap(inner);
    return WholeBitmapOperation.bitmapAt(null, operands, (operand) =>
      WholeBitmapOperation.bitmapOf(operand, leafBitmap),
    );
  }

  /**
   * The operands of a whole-bitmap operation that are values of its type,
   * which `bitmapAt` decides it by: a shift's left operand only, its amount
   * being a count; null when `expression` is no whole-bitmap operation
   */
  static valueOperands(expression: TExpression): readonly TExpression[] | null {
    const operation = WholeBitmapOperation.of(expression);
    if (operation === null) return null;
    const inner = ExpressionShape.unparenthesized(expression);
    if (inner.kind === "unary") return [inner.operand];
    if (inner.kind !== "binary") return null;
    return operation.kind === "shift"
      ? inner.operands.slice(0, 1)
      : inner.operands;
  }

  /** The narrowest width a whole-bitmap operation is computed in */
  static readonly NARROWEST_COMPUTED_BITS = 32;

  /**
   * The width, in bits, of the unsigned type a whole-bitmap operation is
   * computed in, from the widths of the bitmap's backing type and of each
   * value operand (derived, #2583): at least 32, so C never promotes it to a
   * signed `int`, where `0xFFFF * 0xFFFF` overflows; and at least the widest
   * of them, so no operand is cut before the operation, which would change
   * `/`, `%` and `>>`. A shift's count is no value operand. The result is
   * reduced to the bitmap's width after it.
   */
  static computedBits(widths: ReadonlyArray<number>): number {
    const narrowest = WholeBitmapOperation.NARROWEST_COMPUTED_BITS;
    return Math.max(narrowest, ...widths) > narrowest ? 64 : narrowest;
  }

  /**
   * The type one whole-bitmap operation is computed in, from the bitmap's
   * width and what 2.1 knows of each operand's width, in source order, null
   * for an operand that is no value of the operation (a shift's count).
   * Only the integer widths known take part, and only those operands are
   * converted; a float keeps the conversion C gives it, so the fold computes
   * such an operation only where its result does not depend on the type
   * (`KnownBits.combine`). A shift's amount must stay below its
   * `shiftWidths` entry.
   */
  static computedOf(
    bitmapBits: number,
    operands: ReadonlyArray<IOperandWidth | null>,
    valueOperandCount: number,
    shiftWidths: ReadonlyArray<number | null> = [],
  ): IComputedOperation {
    const values = operands.filter(
      (operand): operand is IOperandWidth => operand !== null,
    );
    const known = values
      .map((operand) => operand.bits)
      .filter((bits): bits is number => bits !== null);
    return {
      bits: WholeBitmapOperation.computedBits([bitmapBits, ...known]),
      converted: operands.map((operand) => operand?.bits != null),
      complete: known.length === valueOperandCount,
      operandsFit: WholeBitmapOperation.linksFit(bitmapBits, operands),
      shiftWidths,
    };
  }

  /**
   * `IComputedOperation.operandsFit`: per operator, whether the two values
   * it joins fit the bitmap's width. The first operator joins the first two
   * operands; each later one joins the result before it, which is a value
   * of the bitmap, and the next operand. A shift's count is no value.
   */
  private static linksFit(
    bitmapBits: number,
    operands: ReadonlyArray<IOperandWidth | null>,
  ): boolean[] {
    const fits = (operand: IOperandWidth | null): boolean =>
      operand !== null &&
      operand.unsignedBits !== null &&
      operand.unsignedBits <= bitmapBits;
    return operands
      .slice(1)
      .map((operand, link) => fits(operand) && (link > 0 || fits(operands[0])));
  }

  /** An operand that is a value of a bitmap, or of its width: unsigned */
  static unsignedWidth(bits: number): IOperandWidth {
    return { bits, unsignedBits: bits };
  }

  /**
   * The width of an operand whose value cnx knows, as a literal is typed:
   * computed at `literalBits`, and an unsigned integer of the bits it
   * needs when it is not negative
   */
  static knownValueWidth(value: number): IOperandWidth {
    return {
      bits: WholeBitmapOperation.literalBits(value),
      unsignedBits: value < 0 ? null : BigInt(value).toString(2).length,
    };
  }

  /**
   * The integer width an integer literal's value needs, in bits, as the
   * operation it is an operand of is computed (derived): 32 for a value C
   * converts to a `uint32_t` without changing it, from -2^31 to 2^32 - 1,
   * and 64 for any other
   */
  static literalBits(value: number): number {
    const narrowest = WholeBitmapOperation.NARROWEST_COMPUTED_BITS;
    const fits = value >= -(2 ** (narrowest - 1)) && value < 2 ** narrowest;
    return fits ? narrowest : 64;
  }

  /** The C type `computedBits` names: `uint32_t` or `uint64_t` */
  static computedCType(bits: number): string {
    return `uint${bits}_t`;
  }

  /** Whether a compound operator's operand is a count rather than a value */
  static isCountOperand(operator: TWholeBitmapBinaryOperator): boolean {
    return WHOLE_BITMAP_BINARY_ROLES[operator] === "shift";
  }

  /** A binary operator that is a whole-bitmap operation */
  static isOperationBinary(
    operator: TBinaryOperator,
  ): operator is TWholeBitmapBinaryOperator {
    return WholeBitmapOperation.isOperation(
      WHOLE_BITMAP_BINARY_ROLES[operator],
    );
  }

  /** A prefix operator that is a whole-bitmap operation */
  static isOperationUnary(
    operator: TUnaryOperator,
  ): operator is TWholeBitmapUnaryOperator {
    return WholeBitmapOperation.isOperation(WHOLE_BITMAP_UNARY_ROLES[operator]);
  }

  /**
   * A value C may compute wider than the bitmap's backing type, so 2.3
   * converts it back before the field clamp (MISRA C:2012 Rule 10.3): an
   * operation's result, computed in `int` or wider, and a conditional, whose
   * arms C promotes. 2.3 asks first whether the value is a whole-bitmap
   * operation already computed at the bitmap's width.
   */
  static isComputedWider(expression: TExpression): boolean {
    if (WholeBitmapOperation.of(expression) !== null) return true;
    return ExpressionShape.unparenthesized(expression).kind === "ternary";
  }

  private static isOperation(
    role: TWholeBitmapRole,
  ): role is "arithmetic" | "bitwise" | "shift" {
    return role === "arithmetic" || role === "bitwise" || role === "shift";
  }
}

export default WholeBitmapOperation;
