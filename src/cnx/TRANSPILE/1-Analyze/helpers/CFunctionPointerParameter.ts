import CPointerParameter from "../../../utils/CPointerParameter";
import OperandTyper from "../../../utils/OperandTyper";
import type IAnalysisContext from "../types/IAnalysisContext";

/**
 * A C parameter of one pointer to a C function type: `register_handler` in
 * `void register_handler(Handler *handler);` for a header's
 * `typedef uint8_t Handler(int32_t);`. It takes a function, as a parameter
 * of a function pointer typedef does, and not the address of an object: it
 * has no length for C to read past, and C stores nothing through it. Read
 * from 1.4's reading of the type it points to.
 */
class CFunctionPointerParameter {
  static pointsToFunction(
    parameter: { readonly type: string },
    context: IAnalysisContext,
  ): boolean {
    const pointee = CPointerParameter.pointee(parameter.type);
    return (
      pointee !== null &&
      OperandTyper.headerReader(context)(pointee, true)?.noValue === "function"
    );
  }
}

export default CFunctionPointerParameter;
