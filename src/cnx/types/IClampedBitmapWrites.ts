import type IAssignmentSyntax from "./syntax/IAssignmentSyntax";
import type TExpression from "./syntax/TExpression";

/**
 * ADR-034 (#2583): the writes to a whole bitmap with a field typed by an enum
 * that 2.1 found clamped field by field into each such field's enum, from its
 * lowest member to its highest, each with the bitmap's C name. 2.2 plans the
 * clamp from them.
 */
interface IClampedBitmapWrites {
  /** Each value known only at run time written to the whole bitmap */
  readonly values: ReadonlyMap<TExpression, string>;
  /**
   * Each compound assignment to a whole bitmap whose enum-typed fields have
   * no gap. 2.2 clamps the result where such a field can hold a non-member.
   */
  readonly compounds: ReadonlyMap<IAssignmentSyntax, string>;
}

export default IClampedBitmapWrites;
