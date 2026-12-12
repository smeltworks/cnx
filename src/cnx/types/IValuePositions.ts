import type IValuePosition from "./IValuePosition";
import type IValueSite from "./IValueSite";
import type TExpression from "./syntax/TExpression";

/** 2.1's one walk of where each value stands (#1991) */
interface IValuePositions {
  /** What each value's position says about it, for 2.1's rules */
  readonly positions: ReadonlyMap<TExpression, IValuePosition>;
  /** The site each value is rendered against, for 2.2's expected types */
  readonly sites: ReadonlyMap<TExpression, IValueSite>;
  /**
   * Each value a store writes whole into its site's destination (ADR-044,
   * #2602): an initializer, a `<-` value, a return value, a struct
   * initializer's field value, an array initializer's element or fill, and a
   * `safe_div` or `safe_mod` default, which the call writes to its output
   * when the divisor is zero (ADR-051). A compound assignment's value is not
   * one, since the operation is what it stores, and neither is any other
   * argument, which its callee receives.
   */
  readonly stores: ReadonlySet<TExpression>;
}

export default IValuePositions;
