import type IForwardedParameter from "./IForwardedParameter";

/**
 * ADR-029: a function that lands in a place whose C function type spells a
 * number another way than the function's own does, `unsigned long
 * millis(void)` in a `u32 tickSource()` place where the compiler makes
 * `uint32_t` an `unsigned int` of the same 32 bits. The two are one type in
 * cnx and two in C, where calling a function through a pointer to another
 * type is undefined (C11 6.3.2.3p8) and converting the pointer is what MISRA
 * C:2012 Rule 11.1 forbids. So cnx writes a function of the type the place
 * takes, which calls the function, and the place holds that one.
 *
 * 2.1 decides it with the E0879 it stands in for (`FunctionForwarding`), 2.2
 * names the function, and 2.3 writes it.
 */
interface IFunctionForwarding {
  /** The C name the function is called by */
  readonly callee: string;
  /** What the place's function type returns, as the place writes it */
  readonly result: string;
  /** Whether that is a value to return: false for `void` */
  readonly returnsValue: boolean;
  /**
   * The place's spelling of the number it returns, where C tells it apart
   * from the called function's: what the call's value is cast to, so the
   * conversion is written (MISRA C:2012 Rule 10.3); null for a result whose
   * type is the called function's own
   */
  readonly resultCast: string | null;
  /** Each parameter the place's function type takes, in its order */
  readonly parameters: ReadonlyArray<IForwardedParameter>;
  /**
   * Each number of the place's function type as its compiler names it, the
   * result's first: what tells the functions cnx writes for one callee apart
   * (`ReservedCnxName.forwardingFunction`)
   */
  readonly numbers: ReadonlyArray<string>;
}

export default IFunctionForwarding;
