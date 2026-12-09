/**
 * What an operator makes of a whole bitmap, whose value is its backing
 * unsigned integer (ADR-034):
 * - `arithmetic`, `bitwise` and `shift`: a whole-bitmap operation, whose
 *   result is a value of the bitmap's own type, computed at its width and
 *   judged as a value written whole. The known-bits fold follows the known
 *   bits through each one (`KnownBits`). A bitwise result is the bits it
 *   sets, so it is never a negative constant (E0868).
 * - `shift`: its right operand is a count, not a value of the bitmap, so
 *   it is no operand the operation is decided by and has no destination.
 * - `comparison`: takes the bitmap and gives a bool, not a bitmap. Its
 *   operands have no destination, so each is decided by its own operands.
 * - `none`: takes no bitmap. A prefix `-` takes no unsigned operand (#2652).
 *   Its operands are computed as their own types.
 */
type TWholeBitmapRole =
  | "arithmetic"
  | "bitwise"
  | "shift"
  | "comparison"
  | "none";

export default TWholeBitmapRole;
