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
  /**
   * The bitmap's width in bits when its `+`, `-` and `*` saturate at it
   * through ADR-044's helper (`IComputedOperation.operandsFit`); null when
   * an operand does not fit the width, and the operation is computed in
   * `computedType` and reduced
   */
  readonly saturatesAt: number | null;
}

export default IPlannedBitmapOperation;
