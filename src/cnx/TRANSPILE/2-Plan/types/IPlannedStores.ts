import type IPlannedBoundsNarrowing from "./IPlannedBoundsNarrowing";
import type TExpression from "../../../types/syntax/TExpression";

/**
 * ADR-044 (#2602): each value a store writes into a bounded place that 2.2
 * narrows, with its narrowing (`BoundsNarrowing.ofStores`)
 */
interface IPlannedStores {
  /** A value narrowed where it is rendered */
  readonly values: ReadonlyMap<TExpression, IPlannedBoundsNarrowing>;
  /** A whole array, narrowed element by element as it is copied */
  readonly arrays: ReadonlyMap<TExpression, IPlannedBoundsNarrowing>;
}

export default IPlannedStores;
