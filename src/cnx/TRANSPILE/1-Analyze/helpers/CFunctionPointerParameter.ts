import CPointerParameter from "../../../utils/CPointerParameter";
import OperandTyper from "../../../utils/OperandTyper";
import type ICParameterInfo from "../../../types/symbols/c/ICParameterInfo";
import type ICppParameterInfo from "../../../types/symbols/cpp/ICppParameterInfo";
import type IAnalysisContext from "../types/IAnalysisContext";

/**
 * A C parameter of one pointer to a C function type: `register_handler` in
 * `void register_handler(Handler *handler);` for a header's
 * `typedef uint8_t Handler(int32_t);`. It takes a function, as a parameter
 * of a function pointer typedef does, and not the address of an object: it
 * has no length for C to read past, and C stores nothing through it. Read
 * from 1.4's reading of the type it points to. Only one, passed by value: an
 * array of them, `Handler *slots[2]`, and a C++ reference to one,
 * `Handler *&slot`, are where the callee stores function pointers.
 */
class CFunctionPointerParameter {
  static pointsToFunction(
    parameter: ICParameterInfo | ICppParameterInfo,
    context: IAnalysisContext,
  ): boolean {
    if (parameter.isArray) return false;
    if ("isReference" in parameter && parameter.isReference === true) {
      return false;
    }
    const pointee = CPointerParameter.pointee(parameter.type);
    return (
      pointee !== null &&
      OperandTyper.headerReader(context)(pointee, true)?.noValue === "function"
    );
  }
}

export default CFunctionPointerParameter;
