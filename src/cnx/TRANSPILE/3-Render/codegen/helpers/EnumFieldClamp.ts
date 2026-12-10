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
    return EnumFieldClamp.ofAtWidth(
      clamp,
      BitmapWidthMask.apply(clamp.widthMask, value),
    );
  }

  /**
   * `value`, already at the bitmap's width, passed through the clamp: a
   * whole-bitmap operation's result, computed at the width
   */
  static ofAtWidth(clamp: IPlannedBitmapClamp, value: string): string {
    return clamp.fields.reduce(
      (clamped, field) =>
        `${clamp.helper}(${clamped}, ${field.mask}, ${field.offset}, ${field.runs}, ${field.length})`,
      value,
    );
  }

  /**
   * A value C may compute wider than the backing type, a conditional's or
   * an operation's on no bitmap, through the clamp. It is converted back to
   * the bitmap's backing type first (MISRA C:2012 Rule 10.3).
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
