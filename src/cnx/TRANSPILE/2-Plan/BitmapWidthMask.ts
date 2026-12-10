import C_TYPE_WIDTH from "./types/C_TYPE_WIDTH";
import CppModeHelper from "./CppModeHelper";
import CExpression from "../../utils/CExpression";
import invariant from "../../utils/invariant";
import type IPlannedBitmapOperation from "./types/IPlannedBitmapOperation";
import type IPlannedBitmapWidth from "./types/IPlannedBitmapWidth";
import type TranspileState from "../TranspileState";

/**
 * Every whole-bitmap operation's result is at the bitmap's width
 * (ADR-034). A `+`, `-` or `*` whose operands fit the width saturates there
 * through ADR-044's helper, which 2.2 plans (`planClamps`). Every other
 * operation is computed here: C computes each in `int` or wider, so its
 * result is converted back to the backing type, which reduces a bitmap
 * whose width fills that type. A narrower one, a `bitmap24` in a
 * `uint32_t`, keeps bits above its width unless the value is masked, which
 * this decides and writes.
 */
class BitmapWidthMask {
  /**
   * The `U` mask that reduces a value of the backing type `cType` to
   * `bitWidth` bits, or null when the width fills the backing type
   */
  static of(bitWidth: number, cType: string): string | null {
    const backing = C_TYPE_WIDTH[cType];
    if (backing === undefined || bitWidth >= backing) return null;
    const mask = (1n << BigInt(bitWidth)) - 1n;
    return `0x${mask.toString(16).toUpperCase()}U`;
  }

  /**
   * `value`, an expression of the backing type that binds at least as
   * tightly as a cast (a call, a name, a cast), reduced by `mask`
   */
  static apply(mask: string | null, value: string): string {
    return mask === null ? value : `${value} & ${mask}`;
  }

  /**
   * One binary whole-bitmap operation, `left operator right`, at the
   * bitmap's width: the link at `link` of its level, 0 for the first or a
   * compound. Each operand 2.1 converts is converted to the type the
   * operation is computed in (`computedType`, unsigned and at least 32
   * bits), so C promotes none of them to a signed `int`, where `0xFFFF *
   * 0xFFFF` overflows, which is undefined behavior. A later link's left
   * operand is the link before it, a value of the backing type, so it is
   * converted. Each operand stays one operand whatever its precedence:
   * `u & (x | 0x10)`.
   */
  static operation(
    operation: IPlannedBitmapOperation,
    left: string,
    operator: string,
    right: string,
    mode: Pick<TranspileState, "cppMode">,
    link = 0,
  ): string {
    const convertedLeft = link > 0 || operation.converted[0] === true;
    const computed = `${BitmapWidthMask.converted(operation, left, convertedLeft, mode)} ${operator} ${BitmapWidthMask.converted(
      operation,
      right,
      operation.converted[link + 1] === true,
      mode,
    )}`;
    return BitmapWidthMask.atWidth(operation, computed, mode);
  }

  /**
   * `~operand` at the bitmap's width, computed as `operation` is: every
   * bit of the width flipped, written as `^` with the width's bits. A `~`
   * of the converted operand is the same value, but GCC reports
   * `-Wbool-operation` for it where the operand folds to a comparison, as
   * `(uint8_t)(~c & 0x01)` does, and a build with `-Werror` then fails.
   */
  static complement(
    operation: IPlannedBitmapOperation,
    operand: string,
    mode: Pick<TranspileState, "cppMode">,
  ): string {
    const converted = BitmapWidthMask.converted(
      operation,
      operand,
      operation.converted[0] === true,
      mode,
    );
    const ones = CppModeHelper.cast(
      operation.computedType,
      BitmapWidthMask.onesOf(operation),
      mode,
    );
    return BitmapWidthMask.atWidth(operation, `${converted} ^ ${ones}`, mode);
  }

  /** Every bit of the bitmap's width set, as a `U` literal */
  private static onesOf(width: IPlannedBitmapWidth): string {
    if (width.widthMask !== null) return width.widthMask;
    const backing = C_TYPE_WIDTH[width.cType];
    invariant(
      backing !== undefined,
      `${width.cType} is a bitmap's backing type, whose width cnx knows`,
    );
    return `0x${((1n << BigInt(backing)) - 1n).toString(16).toUpperCase()}U`;
  }

  /**
   * `operand` converted to the type the operation is computed in, or as
   * it is, one operand, where 2.1 converts it not
   */
  private static converted(
    operation: IPlannedBitmapOperation,
    operand: string,
    converted: boolean,
    mode: Pick<TranspileState, "cppMode">,
  ): string {
    return converted
      ? CppModeHelper.cast(operation.computedType, operand, mode)
      : CExpression.operand(operand);
  }

  /**
   * `computed` converted to the backing type (MISRA C:2012 Rule 10.3) and
   * reduced by the mask, parenthesized then so it binds as the next
   * operation's operand
   */
  private static atWidth(
    width: IPlannedBitmapWidth,
    computed: string,
    mode: Pick<TranspileState, "cppMode">,
  ): string {
    const converted = CppModeHelper.cast(width.cType, computed, mode);
    return width.widthMask === null
      ? converted
      : `(${BitmapWidthMask.apply(width.widthMask, converted)})`;
  }
}

export default BitmapWidthMask;
