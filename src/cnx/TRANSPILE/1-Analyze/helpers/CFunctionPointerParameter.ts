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
 * has no length for C to read past. A C++ reference to one, `Handler *&slot`,
 * takes the caller's pointer itself, so its argument is a function pointer
 * too; whether the callee stores one there is the reference's own answer
 * (`CPointerParameter.writesThrough`). Read from 1.4's reading of the type
 * it points to. An array of them, `Handler *slots[2]`, is not one: it is
 * where the callee stores function pointers.
 */
class CFunctionPointerParameter {
  static pointsToFunction(
    parameter: ICParameterInfo | ICppParameterInfo,
    context: IAnalysisContext,
  ): boolean {
    if (parameter.isArray) return false;
    const pointee = CPointerParameter.pointee(parameter.type);
    return (
      pointee !== null &&
      OperandTyper.headerReader(context)(pointee, true)?.noValue === "function"
    );
  }
}

export default CFunctionPointerParameter;
