import type IAnalysisContext from "../types/IAnalysisContext";
import type TExpression from "../../../types/syntax/TExpression";
import CCallee from "./CCallee";
import type IMethodWrite from "../types/IMethodWrite";

/**
 * ADR-071: a C++ method not declared `const` may write the object it is
 * called on, so `c.bump()` writes `c`. A `const` overload is the one a
 * read-only object calls, so its existence leaves the object read. The one
 * rule E0900 reads, and ADR-015's definition of a part.
 */
class MethodReceiver {
  /** The write `expr`'s first call makes to the object it is called on, or null */
  static writeOf(
    expr: Extract<TExpression, { kind: "postfix" }>,
    context: IAnalysisContext,
  ): IMethodWrite | null {
    const callAt = expr.ops.findIndex((op) => op.kind === "call");
    const method = expr.ops[callAt - 1];
    if (method?.kind !== "member") return null;
    const receiver: TExpression = {
      ...expr,
      ops: expr.ops.slice(0, callAt - 1),
    };
    const methodName = CCallee.methodName(receiver, method.name, context);
    if (methodName === null) return null;
    const methods = context.symbolTable
      .getCppOverloads(methodName)
      .filter((symbol) => symbol.kind === "function");
    if (methods.length === 0) return null;
    if (methods.some((m) => m.kind === "function" && m.isConstMember)) {
      return null;
    }
    return { receiver, method: method.name, callAt };
  }
}

export default MethodReceiver;
