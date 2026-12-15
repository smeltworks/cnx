import CPointerParameter from "../../../utils/CPointerParameter";
import type IResolvedSymbols from "../../../types/IResolvedSymbols";
import CCallee from "./CCallee";
import HeaderVariable from "./HeaderVariable";
import OperandTyper from "../../../utils/OperandTyper";
import type IAnalysisContext from "../types/IAnalysisContext";
import type TExpression from "../../../types/syntax/TExpression";
import type ICCallee from "../types/ICCallee";

/**
 * A C callee and an argument whose value is already a pointer: a C handle
 * (ADR-030), or a variable C spells with a `*`. 2.2 passes its address only
 * to a parameter exactly one pointer deeper (`CPointerParameter.takesAddressOf`),
 * an out-parameter the callee may store a new pointer through; anything else
 * takes the pointer itself, which the callee reads.
 */
class CHandleArgument {
  /**
   * Whether some overload the call can reach takes the address of a value
   * of `typeName`, `depth` pointers deep, and may store through it
   */
  static storedThrough(
    callee: ICCallee,
    index: number,
    typeName: string,
    depth: number,
    symbols: IResolvedSymbols,
  ): boolean {
    return CCallee.reachable(callee).some((signature) => {
      const parameter = signature.parameters[index];
      return (
        parameter !== undefined &&
        CPointerParameter.takesAddressOf(
          parameter.type,
          typeName,
          depth,
          symbols,
        ) &&
        CPointerParameter.storesThroughLast(parameter)
      );
    });
  }

  /**
   * The C type of an argument a C callee is passed: a header's type is its C
   * name, `Dev`; a C-spelled pointer, `Dev*`; a header's pointer variable,
   * which the typer leaves untyped, the type its header spells. Null where
   * it has none. The one reading 2.1 takes of what
   * `CPointerParameter.takesAddressOf` compares.
   */
  static cTypeOf(arg: TExpression, context: IAnalysisContext): string | null {
    const typed = OperandTyper.typeOf(arg, context);
    const cType = typed?.cType ?? typed?.typeName ?? null;
    return cType ?? HeaderVariable.named(arg, context)?.type ?? null;
  }

  /**
   * Whether an argument of C type `cType`, a pointer at least one deep, goes
   * by its address to a parameter some overload may store through
   */
  static storesThroughAddress(
    callee: ICCallee,
    index: number,
    cType: string,
    symbols: IResolvedSymbols,
  ): boolean {
    return CHandleArgument.storedThrough(
      callee,
      index,
      cType.replaceAll("*", "").trim(),
      Math.max(cType.split("*").length - 1, 1),
      symbols,
    );
  }

  /**
   * Whether an argument of C type `cType` is a pointer the callee takes by
   * value: a handle passed to a `Dev*` is read, where `&handle` passed to a
   * `Dev**` is written
   */
  static passedByValue(
    callee: ICCallee,
    index: number,
    cType: string,
    context: Pick<IAnalysisContext, "symbolTable">,
  ): boolean {
    const stars = cType.split("*").length - 1;
    if (
      stars === 0 &&
      !context.symbolTable.isOpaqueType(cType.replaceAll("*", "").trim())
    ) {
      return false;
    }
    return !CHandleArgument.storesThroughAddress(
      callee,
      index,
      cType,
      context.symbolTable,
    );
  }
}

export default CHandleArgument;
