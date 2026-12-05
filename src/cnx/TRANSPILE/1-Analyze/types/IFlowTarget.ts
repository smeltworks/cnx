/**
 * The type a value flows into, as ADR-017's and ADR-034's value rules judge it
 * (#2623, #2583): the enum it is, or the bitmap it is, with the array
 * dimensions a list's elements are inside.
 */
interface IFlowTarget {
  /** A cnx enum's C name; null for any other type */
  readonly enumType: string | null;
  /** A bitmap's C name; null for any other type */
  readonly bitmapType: string | null;
  /** How many array dimensions stand between the value and the enum or bitmap */
  readonly dimensions: number;
  /**
   * A declaration's initializer, a struct literal's field inside one
   * included: the variable's starting state (#2619)
   */
  readonly initializer: boolean;
}

export default IFlowTarget;
