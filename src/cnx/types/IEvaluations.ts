import type IEvaluation from "./IEvaluation";
import type IAssignmentSyntax from "./syntax/IAssignmentSyntax";
import type TExpression from "./syntax/TExpression";

/**
 * 2.1's evaluations for one file: the type every operation runs at, decided
 * once for every later reader (#1754)
 */
interface IEvaluations {
  /** Each operator node's: a binary at any level, a unary, a ternary */
  readonly of: ReadonlyMap<TExpression, IEvaluation>;
  /** Each compound assignment's operation, `y op<- b`, which has no node */
  readonly compounds: ReadonlyMap<IAssignmentSyntax, IEvaluation>;
  /** Each `safe_div` or `safe_mod` call's division, keyed by its call chain */
  readonly divisions: ReadonlyMap<TExpression, IEvaluation>;
}

export default IEvaluations;
