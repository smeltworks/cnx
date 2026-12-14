import CallReach from "./CallReach";
import ExpressionShape from "./ExpressionShape";
import OperandTyper from "./OperandTyper";
import TypeResolver from "./TypeResolver";
import ESourceLanguage from "./types/ESourceLanguage";
import type IChainStep from "../types/IChainStep";
import type IFunctionSignature from "../types/IFunctionSignature";
import type IResolvedSymbols from "../types/IResolvedSymbols";
import type ITypingContext from "../types/ITypingContext";
import type TExpression from "../types/syntax/TExpression";

/**
 * The parameter a call passes an argument to, as its callee declares it:
 * read by 2.1's rules and by 2.2's plan of how the argument is written, so
 * the two read one answer (#2602).
 */
class CallParameter {
  /** The step of `call`'s chain that is its operation `op` */
  static stepAt(
    call: TExpression,
    op: number,
    typing: ITypingContext,
  ): IChainStep | null {
    const head = ExpressionShape.headOf(call);
    return (
      OperandTyper.chainOf(call, typing).steps[op - head.opsConsumed] ?? null
    );
  }

  /**
   * The parameter `index` of the function the C name `funcName` declares, of
   * the declaration a call with `argumentCount` arguments reaches; a cnx
   * function's every declaration
   */
  static declared(
    funcName: string,
    index: number,
    symbolTable: IResolvedSymbols,
    argumentCount: number,
  ): IFunctionSignature["parameters"][0] | undefined {
    const reached = symbolTable.getOverloadsByCName(funcName).flatMap((sym) => {
      if (sym.kind !== "function") return [];
      const parameters = sym.parameters ?? [];
      return sym.sourceLanguage === ESourceLanguage.Cnx ||
        CallReach.takes(
          parameters,
          "isVariadic" in sym && sym.isVariadic === true,
          argumentCount,
        )
        ? [parameters]
        : [];
    });
    const p = CallReach.shapedFor<(typeof reached)[number][number]>(
      reached,
      index,
    );
    if (p === undefined) return undefined;
    // A cnx symbol's type is a TType; a C or C++ one's is its spelling
    const paramType = p.type;
    return {
      name: p.name,
      baseType:
        typeof paramType === "string"
          ? paramType
          : TypeResolver.getTypeName(paramType),
      isConst: p.isConst,
      isArray: p.isArray,
    };
  }
}

export default CallParameter;
