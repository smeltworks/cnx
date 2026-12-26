import CArgumentWrite from "./CArgumentWrite";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import ParameterByValue from "../../../utils/ParameterByValue";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IChainCall from "../types/IChainCall";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type IParameterInfo from "../../../types/symbols/IParameterInfo";

/**
 * Whether one call may write the argument at `index`: a C callee through a
 * parameter it can write through (`CArgumentWrite`), a cnx callee through a
 * `mut` parameter it takes by reference (ADR-071), and a callee no header or
 * file declares through any. What a call defines (E0381), the end of a C_NULL
 * check (#2559 review) and, for a callee that is not cnx's, E0899's write
 * tracking read this one answer.
 *
 * Whether a cnx callee's argument must itself be `mut` is another question,
 * the parameter's declaration alone (`mutParameter`): a `mut cstring` asks for
 * a `mut` argument, though it rebinds only the function's own copy.
 */
class ArgumentWrite {
  static writes(
    chainCall: IChainCall,
    index: number,
    context: IAnalysisContext,
  ): boolean {
    if (chainCall.cCallee !== null) {
      return CArgumentWrite.mayWrite(chainCall.cCallee, index, context);
    }
    const callee = chainCall.callee;
    return callee === null || ArgumentWrite.byFunction(callee, index);
  }

  /**
   * A function's half of `writes`: a cnx function writes through a `mut`
   * parameter it takes by reference -- not a `cstring`, whose pointer it
   * holds a copy of (ADR-046, #1609) -- and a C or C++ one the symbols hold
   * through none here. A value site, which holds its callee as 2.1's walk
   * resolved it, asks this (#2776 review).
   */
  static byFunction(callee: IFunctionSymbol, index: number): boolean {
    const parameter = ArgumentWrite.mutParameter(callee, index);
    return (
      parameter !== null &&
      !ParameterByValue.isPointerValuedParameter(parameter)
    );
  }

  /**
   * The `mut` parameter of a cnx function that takes argument `index`, null
   * where it is not `mut` or the function is C's. ADR-071 asks its argument
   * to be a `mut` binding: for a cnx callee, E0899's write tracking and the
   * E0900 and E0915 checks read this one answer.
   */
  static mutParameter(
    callee: IFunctionSymbol,
    index: number,
  ): IParameterInfo | null {
    if (callee.sourceLanguage !== ESourceLanguage.Cnx) return null;
    const parameter = callee.parameters[index];
    return parameter === undefined || parameter.isConst ? null : parameter;
  }
}

export default ArgumentWrite;
