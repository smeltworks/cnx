/**
 * What an operator makes of a whole bitmap, whose value is its backing
 * unsigned integer (ADR-034):
 * - `arithmetic` and `bitwise`: a whole-bitmap operation, whose result is a
 *   value of the bitmap's own type, computed at its width and judged as a
 *   value written whole. The known-bits fold follows a `bitwise` result bit
 *   by bit, and knows an `arithmetic` one only when it is a constant.
 * - `comparison`: takes the bitmap and gives a bool, not a bitmap.
 * - `none`: takes no bitmap. A prefix `-` takes no unsigned operand (#2652).
 */
type TWholeBitmapRole = "arithmetic" | "bitwise" | "comparison" | "none";

export default TWholeBitmapRole;
