import type IFunctionForwarding from "../../../../types/IFunctionForwarding";
import type IPlannedForwardingFunction from "../../../../types/IPlannedForwardingFunction";
import FunctionPointerSpelling from "../../../../utils/FunctionPointerSpelling";
import ComplianceAnnotations from "../../../2-Plan/ComplianceAnnotations";
import CppModeHelper from "../../../2-Plan/CppModeHelper";

/**
 * ADR-029: the C of a function cnx writes in the type a place takes, to call
 * a function whose own C type spells a number another way
 * (`IFunctionForwarding`).
 *
 * One a single C names is `static inline` there, as every helper cnx writes
 * is: declared above each function or variable that names it, where every
 * type of its signature is declared, and defined at the end of the file,
 * where the function it calls is. One that several C files name has one
 * definition, so one address: it has external linkage, and the header of
 * the file that defines it declares it (`ForwardingHomes`).
 */
class ForwardingFunctionText {
  /**
   * Why such a function is there: one line above each run of declarations,
   * and one above the definitions
   */
  static readonly NOTE = ComplianceAnnotations.render(
    ComplianceAnnotations.FORWARDING_FUNCTION,
  );

  /** Why a header declares such a function: one line above them */
  private static readonly PROTOTYPE_NOTE = ComplianceAnnotations.render(
    ComplianceAnnotations.FORWARDING_PROTOTYPE,
  );

  static declaration(planned: IPlannedForwardingFunction): string {
    return `${ForwardingFunctionText.signature(planned, planned.isShared)};`;
  }

  /**
   * The header's declarations of the functions its C defines with external
   * linkage, under their one note; none for a file that defines none
   */
  static prototypeLines(shared: ReadonlyArray<IFunctionForwarding>): string[] {
    if (shared.length === 0) return [];
    return [
      ForwardingFunctionText.PROTOTYPE_NOTE,
      ...shared.map(
        (forwarding) =>
          `${ForwardingFunctionText.signature(forwarding, true)};`,
      ),
    ];
  }

  /** Its definition: the call, each number C tells apart converted by a cast */
  static definition(
    planned: IPlannedForwardingFunction,
    mode: { readonly cppMode: boolean },
  ): string[] {
    const passed = planned.parameters.map((parameter) =>
      parameter.castTo === null
        ? parameter.name
        : CppModeHelper.cast(parameter.castTo, parameter.name, mode),
    );
    const call = `${planned.callee}(${passed.join(", ")})`;
    const value =
      planned.resultCast === null
        ? call
        : CppModeHelper.cast(planned.resultCast, call, mode);
    return [
      `${ForwardingFunctionText.signature(planned, planned.isShared)} {`,
      planned.returnsValue ? `    return ${value};` : `    ${value};`,
      "}",
    ];
  }

  private static signature(
    forwarding: IFunctionForwarding,
    isShared: boolean,
  ): string {
    const parameters =
      forwarding.parameters.length === 0
        ? "void"
        : forwarding.parameters
            .map((parameter) => parameter.declaration)
            .join(", ");
    const declarator = `${forwarding.name}(${parameters})`;
    const declared = FunctionPointerSpelling.declared(
      forwarding.result,
      declarator,
    );
    return isShared ? declared : `static inline ${declared}`;
  }
}

export default ForwardingFunctionText;
