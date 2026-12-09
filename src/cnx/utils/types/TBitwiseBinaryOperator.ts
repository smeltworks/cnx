import type TBinaryOperator from "../../types/syntax/TBinaryOperator";
import type WHOLE_BITMAP_BINARY_ROLES from "../constants/WHOLE_BITMAP_BINARY_ROLES";

/** The binary operators the known-bits fold follows bit by bit (ADR-034) */
type TBitwiseBinaryOperator = {
  [K in TBinaryOperator]: (typeof WHOLE_BITMAP_BINARY_ROLES)[K] extends "bitwise"
    ? K
    : never;
}[TBinaryOperator];

export default TBitwiseBinaryOperator;
