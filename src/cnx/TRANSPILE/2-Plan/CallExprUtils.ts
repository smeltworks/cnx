/**
 * Pure utility functions for function call expression generation.
 * Extracted from CallExprGenerator for testability (Issue #420).
 */
import TYPE_MAP from "./types/TYPE_MAP";
import SafeDivision from "../../utils/SafeDivision";
import type IPlannedOverflowHelper from "../../types/IPlannedOverflowHelper";
import type TOverflowBehavior from "../../types/TOverflowBehavior";
import ReservedCnxName from "../../utils/ReservedCnxName";
import IFunctionSignature from "../../types/IFunctionSignature";
import type IResolvedSymbols from "../../types/IResolvedSymbols";
import TypeResolver from "../../utils/TypeResolver";
import CallReach from "../../utils/CallReach";
import CPointerParameter from "../../utils/CPointerParameter";
import ESourceLanguage from "../../utils/types/ESourceLanguage";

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
    funcName: "safe_div" | "safe_mod",
    cnxType: string,
    inner: IPlannedOverflowHelper | null,
    reduction: TOverflowBehavior | null,
    narrowing: TOverflowBehavior | null,
  ): string {
    return ReservedCnxName.safeDivisionHelper(
      SafeDivision.operationOf(funcName),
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
  ): {
    param: IFunctionSignature["parameters"][0] | undefined;
  } {
    const localParam = sig?.parameters[paramIndex];
    if (localParam) {
      return { param: localParam };
    }

    if (symbolTable) {
      const reached = symbolTable
        .getOverloadsByCName(funcName)
        .flatMap((sym) => {
          if (sym.kind !== "function") return [];
          const parameters = sym.parameters ?? [];
          return sym.sourceLanguage === ESourceLanguage.Cnx ||
            CallReach.takes(
              parameters,
              "isVariadic" in sym && sym.isVariadic === true,
              argumentCount,
            )
            ? [parameters]
            : [];
        });
      const p = CallReach.shapedFor<(typeof reached)[number][number]>(
        reached,
        paramIndex,
      );
      if (p !== undefined) {
        const paramType = p.type;
        if (typeof paramType !== "string") {
          return {
            param: {
              name: p.name,
              baseType: TypeResolver.getTypeName(paramType),
              isConst: p.isConst,
              isArray: p.isArray,
            },
          };
        }
        // #2541: a C or C++ parameter as 2.1 judges it, a typedef of a
        // pointer the pointer it names
        const read = CPointerParameter.asRead({
          type: paramType,
          isConst: p.isConst,
          ...("spelledPointer" in p && p.spelledPointer !== undefined
            ? { spelledPointer: p.spelledPointer }
            : {}),
        });
        return {
          param: {
            name: p.name,
            baseType: read.type,
            isConst: read.isConst,
            isArray: p.isArray,
          },
        };
      }
    }

    return { param: undefined };
  }
}

export default CallExprUtils;
