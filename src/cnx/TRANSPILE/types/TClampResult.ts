/**
 * ADR-034: how a compound on a whole bitmap, `left operator right`, is
 * written at the bitmap's width, and clamped into each enum-typed field's
 * enum (#2583); null when the target is no whole bitmap
 */
type TClampResult =
  | ((left: string, operator: string, right: string) => string)
  | null;

export default TClampResult;
