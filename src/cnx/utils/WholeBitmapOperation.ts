import type TAssignmentOperator from "../types/syntax/TAssignmentOperator";
import type TBinaryOperator from "../types/syntax/TBinaryOperator";
import type TBinaryExpression from "../types/syntax/TBinaryExpression";
import type TExpression from "../types/syntax/TExpression";
import type TUnaryOperator from "../types/syntax/TUnaryOperator";
import COMPOUND_BINARY_OPERATORS from "../types/syntax/COMPOUND_BINARY_OPERATORS";
import WHOLE_BITMAP_BINARY_ROLES from "./constants/WHOLE_BITMAP_BINARY_ROLES";
import WHOLE_BITMAP_UNARY_ROLES from "./constants/WHOLE_BITMAP_UNARY_ROLES";
import ExpressionShape from "./ExpressionShape";
import type IWholeBitmapLinks from "./types/IWholeBitmapLinks";
import type IWholeBitmapOperation from "./types/IWholeBitmapOperation";
import type TWholeBitmapBinaryOperator from "./types/TWholeBitmapBinaryOperator";
import type TWholeBitmapUnaryOperator from "./types/TWholeBitmapUnaryOperator";
import type TWholeBitmapRole from "./types/TWholeBitmapRole";

/**
 * ADR-034: the one decision of which operators are whole-bitmap operations,
 * read from the two role tables, and of which operations in an expression
 * are: each that reads the value of a bitmap. The analyzer's compound clamp,
 * its known-bits fold and that fold's E0868 exemption for a bitwise value,
 * and 2.2's plan of the operations computed at a bitmap's width each ask
 * it, so no site keeps a list.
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
   * The bitmap a value is computed at the width of: a whole-bitmap
   * operation's, or a value's own bitmap as `leafBitmap` names it; null
   * when it is no bitmap's
   */
  static bitmapOf(
    expression: TExpression,
    leafBitmap: (leaf: TExpression) => string | null,
  ): string | null {
    const inner = ExpressionShape.unparenthesized(expression);
    if (inner.kind === "binary" && WholeBitmapOperation.of(inner) !== null) {
      return WholeBitmapOperation.linksOf(inner, leafBitmap)?.bitmap ?? null;
    }
    if (
      inner.kind === "unary" &&
      WholeBitmapOperation.isOperationUnary(inner.operator)
    ) {
      return WholeBitmapOperation.bitmapOf(inner.operand, leafBitmap);
    }
    return leafBitmap(inner);
  }

  /**
   * Which links of `level` are whole-bitmap operations: each from the first
   * that reads a bitmap's value on, as C computes the level left to right. A
   * shift reads its left operand's value only; its amount is a count. Null
   * when no link is, and when the level reads the values of two bitmaps,
   * whose width ADR-034 does not give.
   */
  static linksOf(
    level: TBinaryExpression,
    leafBitmap: (leaf: TExpression) => string | null,
  ): IWholeBitmapLinks | null {
    if (WholeBitmapOperation.of(level) === null) return null;
    const read =
      level.level === "shift" ? level.operands.slice(0, 1) : level.operands;
    const bitmaps = read.map((operand) =>
      WholeBitmapOperation.bitmapOf(operand, leafBitmap),
    );
    const named = [...new Set(bitmaps)].filter(
      (bitmap): bitmap is string => bitmap !== null,
    );
    const bitmap = named[0];
    if (bitmap === undefined || named.length > 1) return null;
    return { bitmap, from: Math.max(0, bitmaps.indexOf(bitmap) - 1) };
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
  ): role is "arithmetic" | "bitwise" {
    return role === "arithmetic" || role === "bitwise";
  }
}

export default WholeBitmapOperation;
