import type IOverflowBounds from "./IOverflowBounds";
import type TOverflowBehavior from "./TOverflowBehavior";

/**
 * ADR-044: what one operation does when its exact value leaves its range --
 * saturate or wrap, and into which bounds -- decided together from its
 * operands' modifiers, so the behavior and the bounds cannot disagree
 */
interface IOperationOverflow {
  /** Null when no operand counts, as over literals alone */
  readonly overflow: TOverflowBehavior | null;
  /**
   * The bounds the exact value is reduced into: set only when every operand
   * that counts carries the same bounded modifier. Null otherwise, where the
   * operation saturates or wraps at its type's limits
   */
  readonly overflowBounds: IOverflowBounds | null;
}

export default IOperationOverflow;
