/**
 * ADR-034 (#2583): the bits of a value written to a whole bitmap that are
 * known at compile time, at the bitmap's width. `known` has a 1 at each bit
 * whose value is fixed whatever the bitmap held, and `value` holds those
 * bits, with 0 at every other bit.
 */
interface IKnownBits {
  readonly known: bigint;
  readonly value: bigint;
}

export default IKnownBits;
