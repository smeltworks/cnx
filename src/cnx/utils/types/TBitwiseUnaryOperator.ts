import type TUnaryOperator from "../../types/syntax/TUnaryOperator";
import type WHOLE_BITMAP_UNARY_ROLES from "../constants/WHOLE_BITMAP_UNARY_ROLES";

/** The prefix operators the known-bits fold follows bit by bit (ADR-034) */
type TBitwiseUnaryOperator = {
  [K in TUnaryOperator]: (typeof WHOLE_BITMAP_UNARY_ROLES)[K] extends "bitwise"
    ? K
    : never;
}[TUnaryOperator];

export default TBitwiseUnaryOperator;
