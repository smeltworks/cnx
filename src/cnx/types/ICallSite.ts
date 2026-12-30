import type IFunctionSymbol from "./symbols/IFunctionSymbol";

/**
 * What 1.4 Resolve settled of one call a function writes to a cnx function
 * (ADR-030): which function it reaches, and whether the call is one cnx
 * accepts. Every later pass reads the answer here, so the call a diagnostic is
 * about and the call the C makes are one.
 */
interface ICallSite {
  /** The function the call reaches */
  readonly callee: IFunctionSymbol;
  /**
   * Whether the callee is a function of the scope the call is written in. A
   * function of a scope is called from anywhere in that scope.
   */
  readonly inOwnScope: boolean;
  /**
   * Whether the callee is defined below the call: further down the file, or
   * in a later part of its scope. Outside the callee's scope such a call is
   * one before definition.
   */
  readonly ahead: boolean;
  /**
   * The functions the call leads back through to the function it is written
   * in, that function last (MISRA C:2012 Rule 17.2). A function that calls
   * itself is the whole list. Null for a call on no cycle.
   */
  readonly cycle: ReadonlyArray<IFunctionSymbol> | null;
}

export default ICallSite;
