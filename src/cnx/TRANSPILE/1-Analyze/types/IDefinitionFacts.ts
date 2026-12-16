import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type IFunctionDefinitions from "./IFunctionDefinitions";
import type IFrameworkStep from "./IFrameworkStep";
import type TExpression from "../../../types/syntax/TExpression";
import type IProgramMember from "../../../types/syntax/IProgramMember";

/**
 * ADR-015: each cnx function's definition facts, over every file in the run,
 * and which functions are entry points: those no cnx call reaches and no cnx
 * code names as a value, and those named as a type. A function named as a
 * value starts with what is defined where it is named.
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
   * The function `expression` names as a value, handing it over; null for
   * any other expression. Asking checks the handover.
   */
  handedOverAt(expression: TExpression): IFunctionSymbol | null;
  /** Each expression in `declaration` that names a function as a value and that no walk has checked */
  uncheckedHandoversIn(
    declaration: IProgramMember["declaration"],
  ): readonly TExpression[];
  /**
   * Each function of a framework the build compiles that calls the
   * program's functions, as its calls of them in order
   */
  frameworkCallers(): readonly (readonly IFrameworkStep[])[];
}

export default IDefinitionFacts;
