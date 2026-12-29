import type IEmissionPlan from "./IEmissionPlan";

/**
 * What the home of a scope takes at the head of its C for the later parts
 * written into it (ADR-016, #2275)
 */
interface IAdoptedParts {
  /** The `#include` lines the later parts' files need, each once */
  readonly includeLines: readonly string[];
  /** The head each later part's file planned, in part order */
  readonly emission: readonly IEmissionPlan[];
}

export default IAdoptedParts;
