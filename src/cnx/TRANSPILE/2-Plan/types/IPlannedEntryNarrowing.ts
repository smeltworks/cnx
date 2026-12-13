import type IPlannedBoundsNarrowing from "./IPlannedBoundsNarrowing";

/**
 * ADR-044 (#2602): a bounded parameter passed by value, narrowed on entry
 * into a `const` local whoever calls it, and read through that local:
 * `const uint8_t cnx_narrowed_percent = cnx_clamp_bounds_u8(percent, 0U, 100U);`
 */
interface IPlannedEntryNarrowing {
  /** The C parameter, which the signature and the header name */
  readonly parameterCName: string;
  /** The local the body reads, which 1.4 named */
  readonly narrowedName: string;
  /** The narrowing into the parameter's bounds */
  readonly narrowing: IPlannedBoundsNarrowing;
}

export default IPlannedEntryNarrowing;
