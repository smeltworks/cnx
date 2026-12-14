import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type IFunctionDefinitions from "./IFunctionDefinitions";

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
}

export default IDefinitionFacts;
