import C_TYPE_WIDTH from "./types/C_TYPE_WIDTH";
import CppModeHelper from "./CppModeHelper";
import CExpression from "../../utils/CExpression";
import type IPlannedBitmapWidth from "./types/IPlannedBitmapWidth";
import type TranspileState from "../TranspileState";

/** The type a whole-bitmap operation on a narrower backing type is computed in */
const COMPUTED_TYPE = "uint32_t";
const COMPUTED_WIDTH = 32;

/**
 * Every whole-bitmap operation is computed at the bitmap's width, wrapping,
 * one operation at a time, and a carry out of the top bit is dropped
 * (ADR-034). C computes each in `int` or wider, so its result is converted
 * back to the backing type, which drops the carry of a bitmap whose width
 * fills that type. A narrower one, a `bitmap24` in a `uint32_t`, keeps it in
 * the bits above its width unless the value is masked, which this decides
 * and writes.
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
   * bitmap's width. Each operand is parenthesized when it has an operator,
   * so it stays one operand whatever its precedence: `u & (x | 0x10)`.
   */
  static operation(
    width: IPlannedBitmapWidth,
    left: string,
    operator: string,
    right: string,
    mode: Pick<TranspileState, "cppMode">,
  ): string {
    return BitmapWidthMask.atWidth(
      width,
      `${BitmapWidthMask.unsigned(width, left, mode)} ${operator} ${CExpression.operand(right)}`,
      mode,
    );
  }

  /** `~operand` at the bitmap's width */
  static complement(
    width: IPlannedBitmapWidth,
    operand: string,
    mode: Pick<TranspileState, "cppMode">,
  ): string {
    return BitmapWidthMask.atWidth(
      width,
      `~${BitmapWidthMask.unsigned(width, operand, mode)}`,
      mode,
    );
  }

  /**
   * The left operand, converted to `uint32_t` when the backing type is
   * narrower. C would promote it to `int`, where `0xFFFFU * 0xFFFFU`
   * overflows, which is undefined behavior; so would a `uint8_t` product
   * on a target whose `int` has 16 bits. The other operand converts to
   * `uint32_t` with it, so the operation is computed unsigned, and the
   * result is the same at the bitmap's width.
   */
  private static unsigned(
    width: IPlannedBitmapWidth,
    operand: string,
    mode: Pick<TranspileState, "cppMode">,
  ): string {
    const backing = C_TYPE_WIDTH[width.cType];
    return backing !== undefined && backing < COMPUTED_WIDTH
      ? CppModeHelper.cast(COMPUTED_TYPE, operand, mode)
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
