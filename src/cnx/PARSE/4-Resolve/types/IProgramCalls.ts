import type ICallSite from "../../../types/ICallSite";

/**
 * The calls of a program between its cnx functions (ADR-030), from one pass
 * over what 1.3 recorded: each callee is bound once, and every fact reads
 * that answer.
 */
interface IProgramCalls {
  /** By file, each call written to a cnx function, by where it is written */
  readonly sites: ReadonlyMap<string, ReadonlyMap<string, ICallSite>>;
}

export default IProgramCalls;
