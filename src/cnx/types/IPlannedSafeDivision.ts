/**
 * ADR-051: one `safe_div`/`safe_mod` helper a file defines. A signed one
 * divides through ADR-044's overflow helper, `inner`, so `MIN / -1` gives what
 * `/` gives (#1790); null divides in plain C.
 */
interface IPlannedSafeDivision {
  readonly name: string;
  readonly operation: "div" | "mod";
  readonly cnxType: string;
  readonly inner: string | null;
  /** The C type of the output, numerator and default */
  readonly operandType: string;
  /** The divisor's: ADR-044's overflow helper's `b`, the wider type (#94, #2415) */
  readonly divisorType: string;
  /**
   * The type's maximum when a wider divisor must be compared against it
   * before an unsigned division in the type's own width (#2415), else null
   */
  readonly divisorLimit: string | null;
  /**
   * ADR-044 (#2602): the helper that reduces the quotient into the
   * numerator's and divisor's shared bounds, as it reduces a `/` link, or
   * null where they share none. `ofOperands` where it computes the division
   * itself (`wrap`), not where it narrows the quotient as written (`clamp`).
   */
  readonly reduction: {
    readonly helper: string;
    readonly ofOperands: boolean;
  } | null;
  /**
   * ADR-044 (#2602): the helper that narrows the result into the output's
   * bounds, or null where the output has none or the reduction keeps it
   * inside them
   */
  readonly narrowing: string | null;
}

export default IPlannedSafeDivision;
