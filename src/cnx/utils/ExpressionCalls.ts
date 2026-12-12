import type TExpression from "../types/syntax/TExpression";
import ExpressionNodes from "./ExpressionNodes";

/** Where an expression calls a function (#254, #366) */
class ExpressionCalls {
  /**
   * Whether a call runs anywhere in `expr`, a subscript's index and a call's
   * arguments included: ADR-022's E0702 (MISRA 13.5) admits no call in a
   * controlling expression at all (owner ruling, 2026-10-24, #2332:
   * `while ((i < 3) && (arr[w({ ... })] = 1))` is a call in the condition)
   */
  static callsAnywhere(expr: TExpression): boolean {
    return ExpressionCalls.callsIn(expr).length > 0;
  }

  /** The calls `callsAnywhere` finds, in source order */
  static callsIn(expr: TExpression): TExpression[] {
    return ExpressionNodes.direct(expr).filter(
      (node) =>
        node.kind === "postfix" && node.ops.some((op) => op.kind === "call"),
    );
  }
}

export default ExpressionCalls;
