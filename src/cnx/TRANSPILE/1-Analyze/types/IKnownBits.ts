/**
 * ADR-034 (#2583): the bits of a value written to a whole bitmap that are
 * known at compile time, at the bitmap's width. `known` has a 1 at each bit
 * whose value is fixed whatever the run-time values held, and `value` holds
 * those bits, with 0 at every other bit.
 */
interface IKnownBits {
  readonly known: bigint;
  readonly value: bigint;
  /**
   * The value has no bit outside the width and is not negative, as C holds
   * it. Every whole-bitmap operation's result fits: it is computed at the
   * width. A value of a wider or signed type may not, so `>>`, `/` and `%`,
   * which bring higher bits down, claim less of a value that does not fit.
   */
  readonly fits: boolean;
  /** The whole constant, as the source's evaluator folds it; null otherwise */
  readonly exact: bigint | null;
}

export default IKnownBits;
