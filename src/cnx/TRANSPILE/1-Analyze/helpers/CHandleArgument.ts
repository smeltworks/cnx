import CPointerParameter from "../../../utils/CPointerParameter";
import type IResolvedSymbols from "../../../types/IResolvedSymbols";
import CCallee from "./CCallee";
import type IAnalysisContext from "../types/IAnalysisContext";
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
    const typeName = cType.replaceAll("*", "").trim();
    const stars = cType.split("*").length - 1;
    if (stars === 0 && !context.symbolTable.isOpaqueType(typeName)) {
      return false;
    }
    return !CHandleArgument.storedThrough(
      callee,
      index,
      typeName,
      Math.max(stars, 1),
      context.symbolTable,
    );
  }
}

export default CHandleArgument;
