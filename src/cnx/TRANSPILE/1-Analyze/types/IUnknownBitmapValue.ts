import type TExpression from "../../../types/syntax/TExpression";

/**
 * ADR-034: a value written whole to a bitmap with an enum-typed field whose
 * bits in such a field the known-bits fold does not know, so 2.2 clamps it
 * into the field at run time.
 */
interface IUnknownBitmapValue {
  /** The bitmap's C name */
  readonly bitmap: string;
  /**
   * The operands the fold knows nothing of. None where it knows each
   * operand and not the result of an operation on them, such as a shift by
   * the bitmap's width or more.
   */
  readonly unknownOperands: readonly TExpression[];
}

export default IUnknownBitmapValue;
