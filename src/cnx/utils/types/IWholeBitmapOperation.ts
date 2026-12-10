import type TBinaryOperator from "../../types/syntax/TBinaryOperator";
import type TUnaryOperator from "../../types/syntax/TUnaryOperator";

/** A whole-bitmap operation, as the source writes its operator (ADR-034) */
interface IWholeBitmapOperation {
  readonly operator: TBinaryOperator | TUnaryOperator;
  readonly kind: "arithmetic" | "bitwise" | "shift";
}

export default IWholeBitmapOperation;
