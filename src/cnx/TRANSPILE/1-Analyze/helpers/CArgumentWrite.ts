import OperandTyper from "../../../utils/OperandTyper";
import CallReach from "../../../utils/CallReach";
import CPointerParameter from "../../../utils/CPointerParameter";
import ScanfFormat from "../../../utils/ScanfFormat";
import type IAnalysisContext from "../types/IAnalysisContext";
import CCallee from "./CCallee";
import CFunctionPointerParameter from "./CFunctionPointerParameter";
import type ICCallee from "../types/ICCallee";

/**
 * Whether a C callee may write what one argument hands it (ADR-071 Decision
 * 2): a parameter it can write through, or -- past a variadic callee's
 * declared parameters, where C says nothing -- an argument a scanf-family
 * call's literal format fills (`ScanfFormat`, #2117): `sscanf("5", "%d", x)`
 * writes `x`. Past any other variadic callee's parameters, an array or a
 * string, which C passes as a pointer to its first element. A C++ overload set
 * writes it when every overload the call can reach, with the argument as 2.2
 * writes it, does: a `const` one is the one a read-only argument calls.
 */
class CArgumentWrite {
  /**
   * Whether the callee may write the argument: what it points to, or, for a
   * pointer to a pointer, the pointer itself (`CPointerParameter.writesThrough`).
   * E0899's write tracking and E0900's check read this one answer.
   */
  static mayWrite(
    callee: ICCallee,
    index: number,
    context: IAnalysisContext,
  ): boolean {
    const reached = CArgumentWrite.reachedAsWritten(callee, index);
    return (
      reached.length > 0 &&
      reached.every((signature) =>
        CArgumentWrite.signatureWrites(signature, callee, index, context),
      )
    );
  }

  /**
   * Whether a C callee may write what a pointer argument of C type `cType`
   * points to: a C string's characters (ADR-046). A parameter that takes the
   * pointer by its address (`CPointerParameter.takesAddressOf`), `const char
   * **` for a `const char*`, writes the pointer, which is what `mut` allows,
   * and what it points to only where its first level is not const: `char **`.
   * An array parameter is one too, the address of its first element (C11
   * 6.7.6.3p7): `const char *names[2]` writes a `cstring[2]`'s elements and
   * no character (#1498 review). Any other parameter writes it as `mayWrite`
   * says.
   */
  static mayWritePointee(
    callee: ICCallee,
    index: number,
    cType: string,
    context: IAnalysisContext,
  ): boolean {
    const symbols = context.symbolTable;
    const reached = CArgumentWrite.reachedAsWritten(callee, index);
    return (
      reached.length > 0 &&
      reached.every((signature) => {
        const parameter = signature.parameters[index];
        const byAddress =
          parameter !== undefined &&
          (parameter.isArray ||
            CPointerParameter.takesAddressOf(
              parameter.type,
              cType,
              CPointerParameter.valueDepth(cType, 1, symbols),
              symbols,
            ));
        return byAddress
          ? !CPointerParameter.pointsToConst(parameter)
          : CArgumentWrite.signatureWrites(signature, callee, index, context);
      })
    );
  }

  /** Whether one reached signature may write argument `index` */
  private static signatureWrites(
    signature: ReturnType<typeof CCallee.reachable>[number],
    callee: ICCallee,
    index: number,
    context: IAnalysisContext,
  ): boolean {
    const parameter = signature.parameters[index];
    if (parameter !== undefined) {
      // C stores nothing through a pointer to a function it was handed
      return (
        CPointerParameter.writesThrough(parameter) &&
        (("isReference" in parameter && parameter.isReference === true) ||
          !CFunctionPointerParameter.pointsToFunction(parameter, context))
      );
    }
    return (
      signature.isVariadic &&
      CArgumentWrite.variadicWrites(callee, index, context)
    );
  }

  /**
   * #2473 review: the reached overloads that can take argument `index` as 2.2
   * writes it -- as a pointer for the parameter it is written for, or not
   */
  private static reachedAsWritten(
    callee: ICCallee,
    index: number,
  ): ReturnType<typeof CCallee.reachable> {
    const reached = CCallee.reachable(callee);
    const shaped = CallReach.shapedFor(
      reached.map((signature) => signature.parameters),
      index,
    );
    if (shaped === undefined) return reached;
    const asPointer = CallReach.passesPointer(
      CPointerParameter.asRead(shaped).type,
    );
    return reached.filter((signature) => {
      const parameter = signature.parameters[index];
      return (
        parameter === undefined ||
        CallReach.passesPointer(CPointerParameter.asRead(parameter).type) ===
          asPointer
      );
    });
  }

  /** What fills a variadic callee's `...` at `index` may be written */
  private static variadicWrites(
    callee: ICCallee,
    index: number,
    context: IAnalysisContext,
  ): boolean {
    const writes = ScanfFormat.writesOf(callee.name, callee.arguments);
    if (writes.kind === "literal") return writes.written.has(index);
    // E0930 rejects the call; a format cnx cannot read may fill any argument
    if (writes.kind === "format-not-literal") return true;
    return OperandTyper.isSizedBuffer(
      OperandTyper.typeOf(callee.arguments[index], context),
    );
  }
}

export default CArgumentWrite;
