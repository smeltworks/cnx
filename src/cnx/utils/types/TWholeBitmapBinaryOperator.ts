import type TBinaryOperator from "../../types/syntax/TBinaryOperator";
import type WHOLE_BITMAP_BINARY_ROLES from "../constants/WHOLE_BITMAP_BINARY_ROLES";

/**
 * The binary operators that are whole-bitmap operations (ADR-034): those
 * the role table calls arithmetic or bitwise. The known-bits fold follows
 * each one.
 */
type TWholeBitmapBinaryOperator = {
  [K in TBinaryOperator]: (typeof WHOLE_BITMAP_BINARY_ROLES)[K] extends
    | "arithmetic"
    | "bitwise"
    ? K
    : never;
}[TBinaryOperator];

export default TWholeBitmapBinaryOperator;
