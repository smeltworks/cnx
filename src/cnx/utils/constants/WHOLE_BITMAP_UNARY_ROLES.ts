import type TUnaryOperator from "../../types/syntax/TUnaryOperator";
import type TWholeBitmapRole from "../types/TWholeBitmapRole";

/**
 * ADR-034: every prefix operator's role on a whole bitmap, total over
 * `UNARY_OPERATORS` the same way. A prefix `-` takes no unsigned operand,
 * so it takes no bitmap (#2652).
 */
const WHOLE_BITMAP_UNARY_ROLES = {
  "!": "none",
  "-": "none",
  "~": "bitwise",
} as const satisfies Record<TUnaryOperator, TWholeBitmapRole>;

export default WHOLE_BITMAP_UNARY_ROLES;
