import type TExpression from "../../../types/syntax/TExpression";

/**
 * ADR-034: a value written whole to a bitmap that the known-bits fold does
 * not know every bit of. A static-storage initializer is E0909 where the
 * bits it does not know reach a field typed by an enum (`enumFields`), and
 * where the value does arithmetic that can clamp or wrap, which cnx then
 * cannot check (ADR-044).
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
  /**
   * Whether the fold does not know the bits the value puts in a field typed
   * by an enum, so 2.2 clamps it into the field at run time
   */
  readonly enumFields: boolean;
}

export default IUnknownBitmapValue;
