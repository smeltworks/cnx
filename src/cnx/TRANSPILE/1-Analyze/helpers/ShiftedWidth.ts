import type IOperandType from "../../../types/IOperandType";

/**
 * MISRA C:2012 Rule 12.2: the width a constant shift amount must stay
 * below, the width of the value shifted. E0873 judges an amount against it,
 * and the known-bits fold (ADR-034) follows a shift only below it, so the
 * two never disagree on which shifts are defined.
 */
class ShiftedWidth {
  /**
   * The shifted value's width: an integer type's, a composite's integer
   * type's (ADR-044, the type C computes it in); null for a value with no
   * integer width of its own -- a bitmap, a bit range of a scalar
   * (ADR-024), an array, an unsuffixed literal
   */
  static of(shifted: IOperandType | null): number | null {
    if (shifted === null || shifted.form.kind === "bitRange") return null;
    if (shifted.dimensions.length > 0) return null;
    if (shifted.form.kind === "composite") {
      return shifted.typeName === null ? null : shifted.bitWidth;
    }
    const integer =
      shifted.category === "signed" || shifted.category === "unsigned";
    return integer ? shifted.bitWidth : null;
  }
}

export default ShiftedWidth;
