import type IPlannedForwardingFunction from "../../../../types/IPlannedForwardingFunction";
import FunctionPointerSpelling from "../../../../utils/FunctionPointerSpelling";
import ComplianceAnnotations from "../../../2-Plan/ComplianceAnnotations";
import CppModeHelper from "../../../2-Plan/CppModeHelper";

/**
 * ADR-029: the C of a function cnx writes in the type a place takes, to call
 * a function whose own C type spells a number another way
 * (`IFunctionForwarding`).
 *
 * It is declared above each function or variable that names it, where every
 * type of its signature is declared, and defined at the end of the file,
 * where the function it calls is. `static inline`, as every helper cnx
 * writes is: a C that holds another file's declarations holds that file's
 * helpers too, used there or not.
 */
class ForwardingFunctionText {
  /**
   * Why such a function is there: one line above each run of declarations,
   * and one above the definitions
   */
  static readonly NOTE = ComplianceAnnotations.render(
    ComplianceAnnotations.FORWARDING_FUNCTION,
  );

  static declaration(planned: IPlannedForwardingFunction): string {
    return `${ForwardingFunctionText.signature(planned)};`;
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
      `${ForwardingFunctionText.signature(planned)} {`,
      planned.returnsValue ? `    return ${value};` : `    ${value};`,
      "}",
    ];
  }

  private static signature(planned: IPlannedForwardingFunction): string {
    const parameters =
      planned.parameters.length === 0
        ? "void"
        : planned.parameters
            .map((parameter) => parameter.declaration)
            .join(", ");
    const declarator = `${planned.name}(${parameters})`;
    return `static inline ${FunctionPointerSpelling.declared(planned.result, declarator)}`;
  }
}

export default ForwardingFunctionText;
