import type IConstSpelling from "./IConstSpelling";
import type IPlannedOverflowHelper from "../../../types/IPlannedOverflowHelper";
import type ISourceSite from "../../../types/ISourceSite";

/**
 * ADR-044 (#2602): a value narrowed into `clamp(low, high)` or
 * `wrap(low, high)`, `cnx_clamp_bounds_u8(value, 0U, 100U)`
 */
interface IPlannedBoundsNarrowing {
  /** The helper, of the type the value is narrowed at */
  readonly helper: IPlannedOverflowHelper;
  /** Each bound as a value of that type */
  readonly low: IConstSpelling;
  readonly high: IConstSpelling;
  /**
   * #1402: the declaration of the place narrowed into, or its own position
   * where the store declares it -- an initializer, a `return`
   */
  readonly declaredAt: ISourceSite | "its-position";
}

export default IPlannedBoundsNarrowing;
