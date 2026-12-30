import type ICallSite from "../../../types/ICallSite";

/**
 * The calls of a program between its cnx functions (ADR-030), from one pass
 * over what 1.3 recorded: each callee is bound once, and every fact reads
 * that answer.
 */
interface IProgramCalls {
  /** By file, each call written to a cnx function, by where it is written */
  readonly sites: ReadonlyMap<string, ReadonlyMap<string, ICallSite>>;
  /**
   * By file, the path of each scope in which a function calls a private
   * function of the scope that the file defines below the call
   */
  readonly scopesCalledAhead: ReadonlyMap<string, ReadonlySet<string>>;
}

export default IProgramCalls;
