import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type IFunctionDefinitions from "./IFunctionDefinitions";
import type IFrameworkStep from "./IFrameworkStep";

/**
 * ADR-015: each cnx function's definition facts, over every file in the run,
 * and which functions are entry points: those no cnx call reaches, and those
 * used as a value
 */
interface IDefinitionFacts {
  /** `callee`'s facts; null for a function whose body the run does not have */
  of(callee: IFunctionSymbol): IFunctionDefinitions | null;
  /**
   * The facts of a call through a value of callback type `type`, which may
   * hold any function the run uses as a value with its signature: what any
   * of them needs, what each defines, what any leaves undefined. Null where
   * the run uses no such function as a value.
   */
  ofCallback(type: IFunctionSymbol): IFunctionDefinitions | null;
  isEntryPoint(callee: IFunctionSymbol): boolean;
  /**
   * Each function of a framework the build compiles that calls the
   * program's functions, as its calls of them in order
   */
  frameworkCallers(): readonly (readonly IFrameworkStep[])[];
  /** The file that defines `callee`; null for a function whose body the run does not have */
  definedIn(callee: IFunctionSymbol): string | null;
}

export default IDefinitionFacts;
