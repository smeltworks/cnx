import type IFunctionForwarding from "../../../types/IFunctionForwarding";
import type TExpression from "../../../types/syntax/TExpression";
import type IBaseAnalysisError from "./IBaseAnalysisError";

/**
 * ADR-029: what `FunctionComparison` finds in one comparison: each arm that
 * is written as the function cnx wrote to call it, and each arm the
 * comparison rejects
 */
interface IFunctionComparison {
  readonly forwarded: ReadonlyArray<
    readonly [TExpression, IFunctionForwarding]
  >;
  readonly errors: ReadonlyArray<IBaseAnalysisError>;
}

export default IFunctionComparison;
