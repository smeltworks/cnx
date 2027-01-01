import type ICallbackParameterTaking from "./ICallbackParameterTaking";
import type IFunctionPointerSpelling from "../utils/types/IFunctionPointerSpelling";

/**
 * The C callback type a cnx function is wired to (#895), decided once by 1.4
 * from the declaration the wiring's file sees (#2474): 2.2 writes the function
 * in its shape, and 2.1 reports a `mut` that shape contradicts (E0879)
 */
interface ICallbackWiring {
  /** The typedef's name, or the inline function pointer spelling */
  readonly name: string;

  /**
   * #2886: the C signature 2.2 writes for the function under this wiring:
   * its result and each parameter's type, pointer/value and const as the
   * callback typedef and `takes` decide. E0879 compares this, so a wired
   * function is checked against the C place by the one signature it emits
   * (#2549).
   */
  readonly signature: IFunctionPointerSpelling;

  /**
   * How it takes each of the function's parameters, in the function's order;
   * null for a parameter it does not take, and for one whose C type is its
   * declaration's whatever it is wired to (`ParameterByValue.keepsDeclaredCType`)
   */
  readonly takes: ReadonlyArray<ICallbackParameterTaking | null>;
}

export default ICallbackWiring;
