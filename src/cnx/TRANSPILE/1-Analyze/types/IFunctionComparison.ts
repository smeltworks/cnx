import type IFunctionForwarding from "../../../types/IFunctionForwarding";
import type TExpression from "../../../types/syntax/TExpression";
import type IBaseAnalysisError from "./IBaseAnalysisError";

/**
 * ADR-029: what `FunctionComparison` finds in one comparison: each arm that
 * is written as the function cnx wrote to call it, each arm that is cast to
 * the C type that picks the function it names, and each arm the comparison
 * rejects
 */
interface IFunctionComparison {
  readonly forwarded: ReadonlyArray<
    readonly [TExpression, IFunctionForwarding]
  >;
  /** Each name a C++ run's overloads share, and the C type that picks one */
  readonly picked: ReadonlyArray<readonly [TExpression, string]>;
  readonly errors: ReadonlyArray<IBaseAnalysisError>;
}

export default IFunctionComparison;
