import type TBinaryOperator from "../../types/syntax/TBinaryOperator";
import type TWholeBitmapRole from "../types/TWholeBitmapRole";

/**
 * ADR-034: every binary operator's role on a whole bitmap. `satisfies
 * Record` makes the table total: an operator added to `BINARY_OPERATORS`
 * fails the type check until it is given a role here.
 */
const WHOLE_BITMAP_BINARY_ROLES = {
  "*": "arithmetic",
  "/": "arithmetic",
  "%": "arithmetic",
  "+": "arithmetic",
  "-": "arithmetic",
  "<<": "arithmetic",
  ">>": "arithmetic",
  "&": "bitwise",
  "^": "bitwise",
  "|": "bitwise",
  "<": "comparison",
  ">": "comparison",
  "<=": "comparison",
  ">=": "comparison",
  "=": "comparison",
  "!=": "comparison",
  "&&": "none",
  "||": "none",
} as const satisfies Record<TBinaryOperator, TWholeBitmapRole>;

export default WHOLE_BITMAP_BINARY_ROLES;
