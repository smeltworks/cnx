import type TAssignmentOperator from "../types/syntax/TAssignmentOperator";
import type TBinaryOperator from "../types/syntax/TBinaryOperator";
import type TExpression from "../types/syntax/TExpression";
import type TUnaryOperator from "../types/syntax/TUnaryOperator";
import COMPOUND_BINARY_OPERATORS from "../types/syntax/COMPOUND_BINARY_OPERATORS";
import WHOLE_BITMAP_BINARY_ROLES from "./constants/WHOLE_BITMAP_BINARY_ROLES";
import WHOLE_BITMAP_UNARY_ROLES from "./constants/WHOLE_BITMAP_UNARY_ROLES";
import ExpressionShape from "./ExpressionShape";
import type IWholeBitmapOperation from "./types/IWholeBitmapOperation";
import type TBitwiseBinaryOperator from "./types/TBitwiseBinaryOperator";
import type TBitwiseUnaryOperator from "./types/TBitwiseUnaryOperator";
import type TWholeBitmapRole from "./types/TWholeBitmapRole";

/**
 * ADR-034: the one decision of which operators are whole-bitmap operations,
 * read from the two role tables. The analyzer's compound clamp, its
 * known-bits fold and that fold's E0868 exemption, and 2.3's conversion of a
 * result back to the bitmap's width each ask it, so no site keeps a list.
 */
class WholeBitmapOperation {
  /** A binary operator's role on a whole bitmap */
  static ofBinary(operator: TBinaryOperator): TWholeBitmapRole {
    return WHOLE_BITMAP_BINARY_ROLES[operator];
  }

  /** A prefix operator's role on a whole bitmap */
  static ofUnary(operator: TUnaryOperator): TWholeBitmapRole {
    return WHOLE_BITMAP_UNARY_ROLES[operator];
  }

  /**
   * The binary operator a compound assignment applies to a whole bitmap,
   * or null for `<-`, which is a write and not an operation
   */
  static ofCompound(operator: TAssignmentOperator): TBinaryOperator | null {
    if (operator === "<-") return null;
    const binary = COMPOUND_BINARY_OPERATORS[operator];
    return WholeBitmapOperation.isOperation(WHOLE_BITMAP_BINARY_ROLES[binary])
      ? binary
      : null;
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

  /** A binary operator the known-bits fold follows bit by bit */
  static isBitwiseBinary(
    operator: TBinaryOperator,
  ): operator is TBitwiseBinaryOperator {
    return WHOLE_BITMAP_BINARY_ROLES[operator] === "bitwise";
  }

  /** A prefix operator the known-bits fold follows bit by bit */
  static isBitwiseUnary(
    operator: TUnaryOperator,
  ): operator is TBitwiseUnaryOperator {
    return WHOLE_BITMAP_UNARY_ROLES[operator] === "bitwise";
  }

  /**
   * A value C may compute wider than the bitmap's backing type, so 2.3
   * converts it back before the field clamp (MISRA C:2012 Rule 10.3): a
   * whole-bitmap operation's result, computed in `int` or wider, and a
   * conditional, whose arms C promotes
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
