import type TExpression from "../../../types/syntax/TExpression";

/**
 * How 2.3 writes a value, as 2.2 has already decided it elsewhere: what
 * `PassedTypeCast` asks to know whether the written form has the value's type
 */
interface IWrittenArgumentForms {
  /** A name written as its value: a private scope const (ADR-016) */
  readonly isInlinedConst: (expression: TExpression) => boolean;
  /**
   * An operation 2.3 already writes at its type: one whose outermost operator
   * calls an overflow helper (ADR-044), which returns the operation's type,
   * or a `~` cast back to its operand's type (MISRA C:2012 Rule 10.1)
   */
  readonly isWrittenAtItsType: (expression: TExpression) => boolean;
  /**
   * The type 2.1 gives the value, where C names that type the same way on
   * every target: a cnx value's, or a header's fixed-width one. Null for a
   * type a header spelled otherwise, an `unsigned long` whatever its width on
   * this target, and for a value that is no scalar of one type
   */
  readonly fixedType: (expression: TExpression) => string | null;
  /**
   * The type 2.1 gives the value, whatever C calls it: `fixedType`, and for a
   * type a header spelled otherwise the type cnx models it as. Null for a
   * value that is no scalar of one type
   */
  readonly valueType: (expression: TExpression) => string | null;
}

export default IWrittenArgumentForms;
