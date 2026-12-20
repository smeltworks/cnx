import type IOperandType from "../../../types/IOperandType";
import BitFieldIntegerType from "../../../utils/BitFieldIntegerType";
import TypeCheckUtils from "../../../utils/TypeCheckUtils";

/**
 * A place that holds one number: an integer, a float, a bool, an enum or a
 * bitmap, as the destination 2.1 settled says -- not a string, and not an
 * array of them. The one answer the conversion rules ask of a place
 * (ADR-024).
 */
class ScalarPlace {
  static is(typing: IOperandType): boolean {
    // A whole array holds its elements, each judged where it lands (#1618)
    if (typing.dimensions.length > 0) return false;
    const type = BitFieldIntegerType.of(typing);
    return (
      TypeCheckUtils.isInteger(type) ||
      TypeCheckUtils.isFloat(type) ||
      type === "bool" ||
      typing.enumTypeName !== null ||
      typing.bitmapTypeName !== null
    );
  }

  /**
   * The number type a message names a scalar place by -- a C typedef's is
   * the type it names (#2721) -- or null for a place that is no number
   */
  static numberType(typing: IOperandType): string | null {
    return ScalarPlace.is(typing) ? BitFieldIntegerType.of(typing) : null;
  }
}

export default ScalarPlace;
