import type IEvaluation from "./IEvaluation";
import type TConstResult from "./TConstResult";
import type IAssignmentSyntax from "./syntax/IAssignmentSyntax";
import type TExpression from "./syntax/TExpression";

/**
 * 2.1's evaluations for one file: the type every operation runs at, decided
 * once for every later reader (#1754)
 */
interface IEvaluations {
  /**
   * Each operator node's: a binary at any level, a unary, a ternary. Read
   * one node at a time, which is what lets the walk's evaluations decide an
   * operation on its first read (#1754 review)
   */
  readonly of: Pick<ReadonlyMap<TExpression, IEvaluation>, "get">;
  /** Each compound assignment's operation, `y op<- b`, which has no node */
  readonly compounds: ReadonlyMap<IAssignmentSyntax, IEvaluation>;
  /** Each `safe_div` or `safe_mod` call's division, keyed by its call chain */
  readonly divisions: ReadonlyMap<TExpression, IEvaluation>;
  /**
   * The value of each operand an operation checks for a known value --
   * a binary's operands after its first, a unary's operand, a compound
   * assignment's value -- folded where no context types its literals, as
   * ADR-051's divisor rule and ADR-044's negation rule read it
   */
  readonly operands: ReadonlyMap<TExpression, TConstResult>;
}

export default IEvaluations;
