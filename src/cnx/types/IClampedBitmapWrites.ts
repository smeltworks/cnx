import type IAssignmentSyntax from "./syntax/IAssignmentSyntax";
import type TExpression from "./syntax/TExpression";

/**
 * ADR-034 (#2583): the writes to a whole bitmap with a field typed by an enum
 * that 2.1 found clamped field by field to each such field's nearest member,
 * each with the bitmap's C name. 2.2 plans the clamp from them.
 */
interface IClampedBitmapWrites {
  /** Each value known only at run time written to the whole bitmap */
  readonly values: ReadonlyMap<TExpression, string>;
  /**
   * Each value known only at run time passed to a bitmap parameter. C passes
   * the parameter by pointer, which #2622 decides, so 2.2 clamps these in
   * C++ only, where the parameter is a `const` reference.
   */
  readonly arguments: ReadonlyMap<TExpression, string>;
  /**
   * Each compound assignment to a whole bitmap. 2.2 clamps the result where
   * an enum-typed field can hold a non-member.
   */
  readonly compounds: ReadonlyMap<IAssignmentSyntax, string>;
}

export default IClampedBitmapWrites;
