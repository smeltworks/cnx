import type IOperandType from "./IOperandType";
import type TConstResult from "./TConstResult";
import type TEvaluationOrigin from "./TEvaluationOrigin";
import type TOverflowBehavior from "./TOverflowBehavior";
import type IOverflowBounds from "./IOverflowBounds";

/**
 * The type one operation runs at, and what it does on overflow, decided
 * once by 2.1 (ADR-024, ADR-044, #1754)
 */
interface IEvaluation {
  /**
   * The type the operation's leaves are taken to before its operators run;
   * null where none is known, as for a unary or a shift over an untyped
   * operand
   */
  readonly type: IOperandType | null;
  /**
   * The operation's value when it folds at compile time, folded once at the
   * widest signed type, where render writes a chain's value; null for an
   * evaluation with no node of its own, a compound assignment's or a safe
   * division's
   */
  readonly constant: TConstResult | null;
  readonly origin: TEvaluationOrigin;
  /**
   * ADR-044: whether the operation saturates or wraps; null when it calls no
   * overflow helper -- no operand counts, as over literals alone, or a
   * compound's target declares no behavior
   */
  readonly overflow: TOverflowBehavior | null;
  /**
   * ADR-044: the bounds the operation's exact value is reduced into, when
   * every operand that carries a modifier carries the same bounded one;
   * null otherwise ("A mix saturates")
   */
  readonly overflowBounds: IOverflowBounds | null;
}

export default IEvaluation;
