import CArgumentWrite from "./CArgumentWrite";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IChainCall from "../types/IChainCall";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";

/**
 * Whether one call may write the argument at `index`: a C callee through a
 * parameter it can write through (`CArgumentWrite`), a cnx callee through a
 * `mut` parameter (ADR-071), which is passed by reference, and a callee no
 * header or file declares through any. E0899's write tracking, E0900's check
 * and the end of a C_NULL check (#2559 review) read this one answer.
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
   * parameter (ADR-071), which is passed by reference, and a C or C++ one
   * the symbols hold through none here. A value site, which holds its
   * callee as 2.1's walk resolved it, asks this (#2776 review).
   */
  static byFunction(callee: IFunctionSymbol, index: number): boolean {
    if (callee.sourceLanguage !== ESourceLanguage.Cnx) return false;
    const parameter = callee.parameters[index];
    return parameter !== undefined && !parameter.isConst;
  }
}

export default ArgumentWrite;
