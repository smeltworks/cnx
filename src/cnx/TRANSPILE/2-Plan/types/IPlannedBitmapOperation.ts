import type IPlannedBitmapWidth from "./IPlannedBitmapWidth";

/**
 * ADR-034: one whole-bitmap operation, computed in an unsigned type and
 * then reduced to the bitmap's width, as 2.1 decided it
 * (`IComputedOperation`)
 */
interface IPlannedBitmapOperation extends IPlannedBitmapWidth {
  /** The unsigned C type the operation is computed in: `uint32_t` or `uint64_t` */
  readonly computedType: string;
  /**
   * One entry per operand, in source order, a compound's target first:
   * whether 2.3 converts it to `computedType`
   */
  readonly converted: ReadonlyArray<boolean>;
}

export default IPlannedBitmapOperation;
