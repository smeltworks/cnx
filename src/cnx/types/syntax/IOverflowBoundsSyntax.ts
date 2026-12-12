import type ISyntaxNode from "./ISyntaxNode";
import type TExpression from "./TExpression";

/**
 * ADR-044: the bounds a `clamp` or `wrap` carries, `clamp(low, high)`, as
 * written. Each is a value fixed at compile time, which 1.4 folds.
 */
interface IOverflowBoundsSyntax extends ISyntaxNode {
  readonly low: TExpression;
  readonly high: TExpression;
}

export default IOverflowBoundsSyntax;
