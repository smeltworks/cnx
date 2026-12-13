import WHOLE_BITMAP_BINARY_ROLES from "./constants/WHOLE_BITMAP_BINARY_ROLES";
import type TBinaryOperator from "../types/syntax/TBinaryOperator";

/** What a binary operator is, asked of the one table that gives each its role */
class BinaryOperator {
  /**
   * `<<` and `>>`, whose right operand is a count and no operand of the
   * value: the shifts, as the role table every binary operator has one in
   * says. Null, a compound assignment's `<-`, is none.
   */
  static isShift(operator: TBinaryOperator | null): boolean {
    return operator !== null && WHOLE_BITMAP_BINARY_ROLES[operator] === "shift";
  }
}

export default BinaryOperator;
