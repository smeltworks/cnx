/**
 * TypedefCollector - Collects typedef symbols from C parse trees.
 */

import type ICTypedefSymbol from "../../../../types/symbols/c/ICTypedefSymbol";
import ESourceLanguage from "../../../../utils/types/ESourceLanguage";
import type ISourceSpan from "../../../../types/ISourceSpan";

class TypedefCollector {
  /**
   * Collect a typedef symbol.
   *
   * @param name Typedef name
   * @param baseType The underlying type, or null where the declaration
   *   spells none the typedef has (`DeclaratorTypes.recordedType`)
   * @param sourceFile Source file path
   * @param span Source span of the declaration
   */
  static collect(
    name: string,
    baseType: string | null,
    sourceFile: string,
    span: ISourceSpan,
    arrayDimensions: ReadonlyArray<number | string> = [],
    isConst = false,
    isFunctionType = false,
    isConstPointer = false,
  ): ICTypedefSymbol {
    return {
      kind: "type",
      name,
      sourceFile,
      span,
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
      ...(baseType === null ? {} : { type: baseType }),
      ...(arrayDimensions.length > 0 ? { arrayDimensions } : {}),
      ...(isConst ? { isConst: true } : {}),
      ...(isFunctionType ? { isFunctionType: true } : {}),
      ...(isConstPointer ? { isConstPointer: true } : {}),
    };
  }
}

export default TypedefCollector;
