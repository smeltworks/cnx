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
  /**
   * Each whole-bitmap operation written to the whole bitmap, or an arm of a
   * conditional written to it, whose every bit is known at compile time,
   * with its value at the bitmap's width; keyed by the operation, inside any
   * parentheses. 2.2 writes one in a static-storage initializer as that
   * value, which C takes there.
   */
  readonly folded: ReadonlyMap<TExpression, bigint>;
}

export default IClampedBitmapWrites;
