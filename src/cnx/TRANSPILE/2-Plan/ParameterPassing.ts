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
 * wired to, the answer is `ParameterByValue.passingOfDeclared`, which 1.4's
 * callback signature and the `_fp` typedef read too (#1619, #2886), so a call
 * through a callback value and the typedef it is checked against cannot
 * differ.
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
    const taking = isDirectCall
      ? facts.program?.callbackCompatibleFunctions().get(functionName)?.takes[
          paramIndex
        ]
      : undefined;
    return ParameterByValue.passingOfDeclared(
      functionName,
      paramIndex,
      facts,
      isDirectCall,
      taking,
    );
  }
}

export default ParameterPassing;
