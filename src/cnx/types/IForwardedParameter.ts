/**
 * ADR-029: one parameter of a function cnx writes in the type a place takes
 * (`IFunctionForwarding`), which it passes on to the function it calls
 */
interface IForwardedParameter {
  /** The name cnx gives it (`ReservedCnxName.forwardedParameter`) */
  readonly name: string;
  /** Its declaration as the place's type writes it, under that name */
  readonly declaration: string;
  /**
   * The called function's spelling of a number C tells apart from the
   * place's, which the parameter is cast to as it is passed on, so the
   * conversion is written (MISRA C:2012 Rule 10.3); null for a parameter
   * whose type is the called function's own
   */
  readonly castTo: string | null;
}

export default IForwardedParameter;
