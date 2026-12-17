import type TExpression from "../../../types/syntax/TExpression";

/**
 * ADR-035: whether a value reads a const the known-bits fold settles as 0.
 * The constant evaluator settles no bitmap const, since a bitmap's value is
 * computed at its width (ADR-034), so a zero fill asks the fold for one.
 */
type TZeroConstant = (value: TExpression) => boolean;

export default TZeroConstant;
