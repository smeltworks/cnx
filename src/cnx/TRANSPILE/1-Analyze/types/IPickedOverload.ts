import type ISourceSite from "../../../types/ISourceSite";
import type TExpression from "../../../types/syntax/TExpression";

/**
 * ADR-029: a name a C++ run's overloads share, written where C++ picks no
 * function by the place it stands in, and the C type that picks one there
 * (`FunctionTypeFacts.pickOf`)
 */
interface IPickedOverload {
  readonly leaf: TExpression;
  /** The C type the name is cast to: a pointer to the function type that picks */
  readonly castTo: string;
  /**
   * Where the function type that picks is declared: the callback type, the C
   * typedef, or the function the name is compared with. Undefined for a type
   * no declaration names, such as `ISR`
   */
  readonly pickedBy: ISourceSite | undefined;
}

export default IPickedOverload;
