import CallReach from "./CallReach";
import CPointerParameter from "./CPointerParameter";
import ExpressionShape from "./ExpressionShape";
import OperandTyper from "./OperandTyper";
import TypeResolver from "./TypeResolver";
import ESourceLanguage from "./types/ESourceLanguage";
import type IChainStep from "../types/IChainStep";
import type IFunctionSignature from "../types/IFunctionSignature";
import type IResolvedSymbols from "../types/IResolvedSymbols";
import type ITypingContext from "../types/ITypingContext";
import type IParameterInfo from "../types/symbols/IParameterInfo";
import type ICParameterInfo from "../types/symbols/c/ICParameterInfo";
import type ICppParameterInfo from "../types/symbols/cpp/ICppParameterInfo";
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
    const p = CallReach.shapedFor(
      CallParameter.reached(funcName, symbolTable, argumentCount),
      index,
    );
    return p === undefined ? undefined : CallParameter.signatureOf(p);
  }

  /**
   * The parameter `index` as a destination a value converts into (ADR-024):
   * of the one declaration a call reaches, taking a value. None when the
   * call reaches an overload set, whose parameter C++ picks from the
   * argument; nor for an array parameter, which C passes as a pointer, or a
   * reference, which binds the object itself, whose type must be the
   * parameter's (#1764)
   */
  static destination(
    funcName: string,
    index: number,
    symbolTable: IResolvedSymbols,
    argumentCount: number,
  ): IFunctionSignature["parameters"][0] | undefined {
    const reached = CallParameter.reached(funcName, symbolTable, argumentCount);
    const p = reached.length === 1 ? reached[0][index] : undefined;
    // #1498: a function-pointer parameter's `type` is what its function
    // returns (`int32_t (*transform)(int32_t)` is `int32_t`), not its own
    if (
      p === undefined ||
      p.isArray ||
      ("isReference" in p && p.isReference === true) ||
      ("isFunctionPointer" in p && p.isFunctionPointer === true)
    ) {
      return undefined;
    }
    return CallParameter.signatureOf(p);
  }

  /**
   * The parameter list of each declaration of `funcName` a call with
   * `argumentCount` arguments reaches; a cnx function's every declaration
   */
  private static reached(
    funcName: string,
    symbolTable: IResolvedSymbols,
    argumentCount: number,
  ): ReadonlyArray<
    ReadonlyArray<IParameterInfo | ICParameterInfo | ICppParameterInfo>
  > {
    return symbolTable.getOverloadsByCName(funcName).flatMap((sym) => {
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
  }

  private static signatureOf(
    p: IParameterInfo | ICParameterInfo | ICppParameterInfo,
  ): IFunctionSignature["parameters"][0] {
    // A cnx symbol's type is a TType; a C or C++ one's is its spelling
    const paramType = p.type;
    if (typeof paramType !== "string") {
      return {
        name: p.name,
        baseType: TypeResolver.getTypeName(paramType),
        isConst: p.isConst,
        isArray: p.isArray,
      };
    }
    // #2541: a C or C++ parameter as 2.1 judges it, a typedef of a pointer
    // the pointer it names
    const read = CPointerParameter.asRead({
      type: paramType,
      isConst: p.isConst,
      ...("spelledPointer" in p && { spelledPointer: p.spelledPointer }),
    });
    return {
      name: p.name,
      baseType: read.type,
      isConst: read.isConst,
      isArray: p.isArray,
    };
  }
}

export default CallParameter;
