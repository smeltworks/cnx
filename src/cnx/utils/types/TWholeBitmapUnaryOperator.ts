import type TUnaryOperator from "../../types/syntax/TUnaryOperator";
import type WHOLE_BITMAP_UNARY_ROLES from "../constants/WHOLE_BITMAP_UNARY_ROLES";

/**
 * The prefix operators that are whole-bitmap operations (ADR-034). The
 * known-bits fold follows each one.
 */
type TWholeBitmapUnaryOperator = {
  [K in TUnaryOperator]: (typeof WHOLE_BITMAP_UNARY_ROLES)[K] extends
    | "arithmetic"
    | "bitwise"
    | "shift"
    ? K
    : never;
}[TUnaryOperator];

export default TWholeBitmapUnaryOperator;
