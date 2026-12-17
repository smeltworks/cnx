import type IDefinitionExit from "./IDefinitionExit";
import type IDefinitionNeed from "./IDefinitionNeed";
import type IInitializationError from "./IInitializationError";

/**
 * ADR-015: one function's two facts -- what it needs defined when it is
 * called, and what it defines -- and the reads it makes before a definition
 * whoever calls it, from one walk of its body
 */
interface IFunctionDefinitions {
  readonly errors: readonly IInitializationError[];
  readonly needs: readonly IDefinitionNeed[];
  /**
   * The first of `needs` for each part as each spelling reads it: what a
   * call checks. Every site that reads one part gives the same answer at the
   * call, so a call checks it once
   */
  readonly callNeeds: readonly IDefinitionNeed[];
  readonly exits: readonly IDefinitionExit[];
}

export default IFunctionDefinitions;
