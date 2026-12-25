import type ICallbackParameterTaking from "./ICallbackParameterTaking";

/**
 * The C callback type a cnx function is wired to (#895), decided once by 1.4
 * from the declaration the wiring's file sees (#2474): 2.2 writes the function
 * in its shape, and 2.1 reports a `mut` that shape contradicts (E0879)
 */
interface ICallbackWiring {
  /** The typedef's name */
  readonly name: string;

  /**
   * How it takes each of the function's parameters, in the function's order;
   * null for a parameter it does not take, and for one whose C type is its
   * declaration's whatever it is wired to (`ParameterByValue.keepsDeclaredCType`)
   */
  readonly takes: ReadonlyArray<ICallbackParameterTaking | null>;
}

export default ICallbackWiring;
