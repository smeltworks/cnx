/**
 * ADR-034: what 2.1 knows of the width of one value operand of a
 * whole-bitmap operation (`WholeBitmapOperation.computedOf`)
 */
interface IOperandWidth {
  /**
   * Its integer width, which the operation is computed at least as wide
   * as; null for a float, which is not converted
   */
  readonly bits: number | null;
  /**
   * The width of the unsigned integer every value of it is: an unsigned
   * type's own, a bitmap's, or the bits a known value from 0 up needs. Null
   * for a signed, a negative, a float or an unknown one.
   */
  readonly unsignedBits: number | null;
}

export default IOperandWidth;
