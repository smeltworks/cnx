import ParameterByValue from "../../utils/ParameterByValue";
import type ICallbackTypeInfo from "../../types/ICallbackTypeInfo";
import type TranspileState from "../TranspileState";
import type IParameterPassing from "../../types/IParameterPassing";

type TParameterPassingFacts = Pick<
  TranspileState,
  "program" | "isKnownStruct"
> & { readonly callbackTypes: ReadonlyMap<string, ICallbackTypeInfo> };

/**
 * #1639: whether each parameter of a cnx function is passed by value or
 * through a pointer, decided once. The `.c` signature, the `.h` prototype, the
 * body's uses of the parameter and every call to the function read this
 * answer; none of them works it out again. Past a C typedef the function is
 * wired to, the answer is `ParameterByValue.ofDeclared`, which the `_fp`
 * typedef reads too (#1619), so a call through a callback value and the
 * typedef it is checked against cannot differ.
 */
class ParameterPassing {
  /**
   * Parameter `paramIndex` of the function emitted as `functionName`.
   * `isDirectCall` is false for a call through an ADR-029 callback value, and
   * for the `_fp` typedef that call is checked against: both are built from
   * the declaration, never from a C typedef the function is also wired to.
   */
  static of(
    functionName: string,
    paramIndex: number,
    facts: TParameterPassingFacts,
    isDirectCall = true,
  ): IParameterPassing {
    const declared = ParameterByValue.settledFunction(functionName, facts);
    const param = declared.parameters[paramIndex];
    const isOpaqueHandle = param.isOpaqueHandle === true;
    // ADR-072: a register argument is the instance's layout, through a pointer
    if (param.isRegister === true) {
      return ParameterPassing.passing(false, false, false, false, true);
    }

    // Issue #895: a C callback typedef the function is wired to decides
    // pointer or value, as 1.4 read it (`ICallbackWiring`)
    const takes = isDirectCall
      ? facts.program?.callbackCompatibleFunctions().get(functionName)?.takes[
          paramIndex
        ]?.by
      : undefined;
    if (takes === "pointer" || takes === "pointer to const") {
      return ParameterPassing.passing(
        false,
        true,
        takes === "pointer to const",
        isOpaqueHandle,
        true,
      );
    }
    // A `mut` parameter keeps its pointer even where the typedef takes a copy:
    // the copy would lose the write (#2146), which 2.1 reports (E0879). What
    // the typedef does not decide is the declaration's: a pointer to a
    // function, which is a value (ADR-029), and a `cstring` (ADR-046)
    const byValue =
      takes === "value"
        ? param.isConst
        : ParameterByValue.ofDeclared(
            functionName,
            paramIndex,
            facts,
            isDirectCall,
          );
    return ParameterPassing.passing(
      byValue,
      false,
      false,
      isOpaqueHandle,
      false,
    );
  }

  private static passing(
    byValue: boolean,
    typedefPointer: boolean,
    typedefConst: boolean,
    isOpaqueHandle: boolean,
    cppPointer: boolean,
  ): IParameterPassing {
    return {
      byValue,
      typedefPointer,
      typedefConst,
      cppPointer,
      argument: byValue || isOpaqueHandle ? "value" : "reference",
    };
  }
}

export default ParameterPassing;
