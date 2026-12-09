import type IPlannedBitmapClamp from "../../../2-Plan/types/IPlannedBitmapClamp";
import type TranspileState from "../../../TranspileState";
import CppModeHelper from "../../../2-Plan/CppModeHelper";
import BitmapWidthMask from "../../../2-Plan/BitmapWidthMask";

/**
 * ADR-034 (#2583): a value written to a whole bitmap, clamped to each
 * enum-typed field's nearest member as 2.2 planned. One call per field, nested, with
 * the value innermost, so the value is evaluated once.
 */
class EnumFieldClamp {
  /**
   * `value`, already of the bitmap's backing type, reduced to the bitmap's
   * width and passed through the clamp
   */
  static of(clamp: IPlannedBitmapClamp, value: string): string {
    return clamp.fields.reduce(
      (clamped, field) =>
        `${clamp.helper}(${clamped}, ${field.mask}, ${field.offset}, ${field.runs}, ${field.length})`,
      BitmapWidthMask.apply(clamp.widthMask, value),
    );
  }

  /**
   * A compound assignment's computed result through the clamp. C computes
   * it in `int` or wider, so it is converted back to the bitmap's backing
   * type first (MISRA C:2012 Rule 10.3).
   */
  static ofResult(
    clamp: IPlannedBitmapClamp,
    computed: string,
    mode: Pick<TranspileState, "cppMode">,
  ): string {
    return EnumFieldClamp.of(
      clamp,
      CppModeHelper.cast(clamp.cType, computed, mode),
    );
  }
}

export default EnumFieldClamp;
