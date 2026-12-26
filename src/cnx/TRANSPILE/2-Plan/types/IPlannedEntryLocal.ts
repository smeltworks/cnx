import type IPlannedBoundsNarrowing from "./IPlannedBoundsNarrowing";

/**
 * The local a parameter is given on entry, which its function's body uses
 * instead of the parameter: a bounded one narrowed (ADR-044, #2602),
 * `const uint8_t cnx_narrowed_percent = cnx_clamp_bounds_u8(percent, 0U, 100U);`,
 * or a `mut` C string copied (MISRA C:2012 Rule 17.8, #2817),
 * `const char* cnx_copied_name = name;`
 */
interface IPlannedEntryLocal {
  /** The C parameter, which the signature and the header name */
  readonly parameterCName: string;
  /** The local the body uses, which 1.4 named */
  readonly localName: string;
  /** The cnx type the local is declared with */
  readonly cnxType: string;
  /** The narrowing into the parameter's bounds, or null for a copy */
  readonly narrowing: IPlannedBoundsNarrowing | null;
}

export default IPlannedEntryLocal;
