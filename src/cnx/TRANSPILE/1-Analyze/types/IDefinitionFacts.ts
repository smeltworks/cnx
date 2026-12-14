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
  isEntryPoint(callee: IFunctionSymbol): boolean;
}

export default IDefinitionFacts;
