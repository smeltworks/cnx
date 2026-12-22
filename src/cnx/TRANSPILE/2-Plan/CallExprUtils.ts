/**
 * Pure utility functions for function call expression generation.
 * Extracted from CallExprGenerator for testability (Issue #420).
 */
import TYPE_MAP from "./types/TYPE_MAP";
import SafeDivisionName from "../../utils/SafeDivisionName";
import type TSafeDivisionName from "../../types/TSafeDivisionName";
import type IPlannedOverflowHelper from "../../types/IPlannedOverflowHelper";
import type TOverflowBehavior from "../../types/TOverflowBehavior";
import ReservedCnxName from "../../utils/ReservedCnxName";
import IFunctionSignature from "../../types/IFunctionSignature";
import type IResolvedSymbols from "../../types/IResolvedSymbols";
import CallParameter from "../../utils/CallParameter";

class CallExprUtils {
  /**
   * Issue #304: Map cnx type to C type for static_cast.
   * Returns the input unchanged if not a known cnx primitive type.
   */
  static mapTypeToCType(cnxType: string): string {
    return TYPE_MAP[cnxType] || cnxType;
  }

  /**
   * ADR-051: Generate the helper function name for safe_div/safe_mod. One
   * that divides through a `wrap` helper is its own (#1790), and so is one
   * that reduces its quotient into bounds or narrows its result into them
   * (ADR-044, #2602).
   */
  static generateSafeDivModHelperName(
    funcName: TSafeDivisionName,
    cnxType: string,
    inner: IPlannedOverflowHelper | null,
    reduction: TOverflowBehavior | null,
    narrowing: TOverflowBehavior | null,
  ): string {
    return ReservedCnxName.safeDivisionHelper(
      SafeDivisionName.operationOf(funcName),
      cnxType,
      inner?.behavior === "wrap",
      reduction,
      narrowing,
    );
  }

  /**
   * Issue #315: Resolve target parameter info from local signature or cross-file IResolvedSymbols.
   * Returns the parameter info.
   *
   * Issue #1139: `funcName` is a transpiled C name (`Sensors__readValue`), so
   * the cross-file lookup resolves by canonical identity. Asking the bare-name
   * index returned nothing for every scoped function, leaving `param`
   * undefined — which the caller could not distinguish from a function that
   * genuinely takes no such parameter, so a struct argument lost its `&`.
   *
   * #2473 review: of a C or C++ overload set, only the overloads a call of
   * `argumentCount` arguments reaches (`CallReach`), the parameter the first
   * of them declares -- the one 2.1 judges the argument written for.
   */
  static resolveTargetParam(
    sig: IFunctionSignature | undefined,
    paramIndex: number,
    funcName: string,
    symbolTable: IResolvedSymbols | null,
    argumentCount: number,
    cppMode: boolean,
  ): {
    param: IFunctionSignature["parameters"][0] | undefined;
  } {
    const localParam = sig?.parameters[paramIndex];
    if (localParam) {
      return { param: localParam };
    }

    return {
      param:
        symbolTable === null
          ? undefined
          : CallParameter.declared(
              funcName,
              paramIndex,
              symbolTable,
              argumentCount,
              cppMode,
            ),
    };
  }
}

export default CallExprUtils;
