/** How a value lands in a place, as far as `FitInputs.placeFacts` asks (#1498) */
interface ITypeAssignmentPlaceShape {
  /**
   * Whether a whole `string<N>` is written: not one element of a list, and
   * not a string's characters (`s[0, 2] <-`)
   */
  readonly wholeString: boolean;
  /** Whether the place is a window into its target: a slice or a bit range */
  readonly window: boolean;
}

export default ITypeAssignmentPlaceShape;
