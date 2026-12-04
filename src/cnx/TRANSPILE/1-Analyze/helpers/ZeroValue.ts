import ConstantExpression from "./ConstantExpression";
import type TExpression from "../../../types/syntax/TExpression";
import type IAnalysisContext from "../types/IAnalysisContext";

/**
 * Whether a value is zero however it is spelled: `0`, `0x0`, `0b0`, `false`,
 * `!true`, or a const that folds to one, as the name binds where it is
 * written. C zero-fills what an initializer leaves out, so an array's
 * fill-all for a size cnx cannot fold (#2196) turns on this fact. E0872 asks
 * the same evaluator for a register bit's value, and the member's access mode
 * which value is ignored (ADR-072 Part 2). The constant evaluator alone decides it: a
 * check of the spelling first (`"false"`, a const's initializer text) would
 * be a second rule for the same value (review of #2155).
 */
class ZeroValue {
  static of(expr: TExpression, context: IAnalysisContext): boolean {
    return ConstantExpression.valueAt(expr, context) === 0;
  }
}

export default ZeroValue;
