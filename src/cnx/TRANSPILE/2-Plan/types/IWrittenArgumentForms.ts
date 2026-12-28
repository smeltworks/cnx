import type TExpression from "../../../types/syntax/TExpression";

/**
 * How 2.3 writes a value, as 2.2 has already decided it elsewhere: what
 * `PassedTypeCast` asks to know whether the written form has the value's type
 */
interface IWrittenArgumentForms {
  /** A name written as its value: a private scope const (ADR-016) */
  readonly isInlinedConst: (expression: TExpression) => boolean;
  /** An operation whose value 2.1 folded, written as a number */
  readonly isFolded: (expression: TExpression) => boolean;
  /**
   * An operation 2.3 already writes at its type: one whose outermost operator
   * calls an overflow helper (ADR-044), which returns the operation's type,
   * or a `~` cast back to its operand's type (MISRA C:2012 Rule 10.1)
   */
  readonly isWrittenAtItsType: (expression: TExpression) => boolean;
}

export default IWrittenArgumentForms;
