import type TArrayPlace from "./TArrayPlace";

/**
 * How a value lands in a place, as far as `TypeAssignmentInputs.placeFacts`
 * asks (#1498)
 */
interface ITypeAssignmentPlaceShape {
  /**
   * Whether a whole `string<N>` is written: not one element of a list, and
   * not a string's characters (`s[0, 2] <-`)
   */
  readonly wholeString: boolean;
  /**
   * Whether the place is a window into its target, a slice or a bit range
   * written, which holds one value of its element's type
   */
  readonly writesPartOfTarget: boolean;
  /**
   * The place a whole array lands in, if the place is an array: null for a
   * cast, and for an element of a list, which ADR-035's list rules judge
   */
  readonly arrayPlace: TArrayPlace | null;
}

export default ITypeAssignmentPlaceShape;
