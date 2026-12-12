import type IPlannedBoundsNarrowing from "./IPlannedBoundsNarrowing";

/**
 * ADR-044 (#2602): how 2.3 writes `values` narrowed into bounds through the
 * helper 2.2 planned, each bound spelled after them:
 * `cnx_clamp_bounds_u8(reading, 0U, 100U)`, or both operands of a `wrap`
 * link, `cnx_wrap_bounds_add_u8(a, b, 0U, 9U)`
 */
type TNarrowBounds = (
  narrowing: IPlannedBoundsNarrowing,
  values: readonly string[],
) => string;

export default TNarrowBounds;
