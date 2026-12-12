import type IClampTypeInfo from "./IClampTypeInfo";
import type TBoundedOperation from "./TBoundedOperation";

/**
 * ADR-044 (#2602): what a `wrap(low, high)` operation helper computes: the
 * exact value of `operation`, wrapped into the bounds
 */
interface IPlannedBoundedOperation {
  readonly operation: TBoundedOperation;
  /**
   * The type wide enough for the exact value and the span, where it is
   * computed and wrapped; null at 64 bits, where no standard C type is
   * wider and residues modulo the span stand in
   */
  readonly wide: IClampTypeInfo | null;
}

export default IPlannedBoundedOperation;
