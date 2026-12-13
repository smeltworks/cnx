import type IPlannedSafeDivision from "../../../types/IPlannedSafeDivision";
import type IPlannedBoundsNarrowing from "./IPlannedBoundsNarrowing";

/**
 * ADR-051: how one `safe_div`/`safe_mod` call is written: the helper, whose
 * body every call with its name shares, and the bounds this call passes it
 */
interface IPlannedSafeDivisionCall {
  readonly helper: IPlannedSafeDivision;
  /**
   * ADR-044 (#2602): the helper's reduction, then its narrowing, each with
   * the bounds this call passes after the default, at the helper's type
   */
  readonly bounds: readonly IPlannedBoundsNarrowing[];
}

export default IPlannedSafeDivisionCall;
