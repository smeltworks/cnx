/**
 * ADR-034, #1754: where an operation's result goes, which decides whether it
 * is a whole-bitmap operation. `bitmap`: a place of that bitmap's type, so
 * the result is the bitmap's. `other`: a place of another type, which the
 * operands are converted to, as C converts them. Null: no place gives the
 * result a type -- a comparison's operand, a condition, an index -- so the
 * operands decide it.
 */
type TValueDestination =
  | { readonly kind: "bitmap"; readonly bitmap: string }
  | { readonly kind: "other" }
  | null;

export default TValueDestination;
