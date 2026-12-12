import type IPlannedBoundsNarrowing from "./IPlannedBoundsNarrowing";

/**
 * ADR-044 (#2602): how one link of an operation over operands of the same
 * bounds reduces its exact value into them. A `clamp` link is narrowed as it
 * is written, since saturating at the type's limits and then clamping gives
 * the bound nearest the exact value. A `wrap` link is computed by the helper
 * itself, from both operands, since wrapping at the type's limits first
 * would lose the exact value.
 */
interface IPlannedLinkReduction {
  readonly narrowing: IPlannedBoundsNarrowing;
  /**
   * True where `narrowing.helper` takes both operands and computes the
   * operation (`wrap`); false where it narrows the link as written (`clamp`)
   */
  readonly ofOperands: boolean;
}

export default IPlannedLinkReduction;
