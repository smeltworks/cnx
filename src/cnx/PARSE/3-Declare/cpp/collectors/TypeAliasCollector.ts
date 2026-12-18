/**
 * TypeAliasCollector - `using X = Y;` symbols from 1.2's lowered header (#1991).
 *
 * An alias declared in a namespace is named `Ns::X`, as every other C++
 * declaration a namespace holds is: a written `Ns.X` is spelled `Ns::X` once,
 * and that is the name a reader looks the alias up by (#2116).
 */

import CppNamespaceUtils from "../../../../utils/CppNamespaceUtils";
import ESourceLanguage from "../../../../utils/types/ESourceLanguage";
import ICppTypeAliasSymbol from "../../../../types/symbols/cpp/ICppTypeAliasSymbol";
import type ISourceSpan from "../../../../types/ISourceSpan";

class TypeAliasCollector {
  static collect(
    name: string,
    sourceFile: string,
    span: ISourceSpan,
    type: string | null,
    currentNamespace?: string,
    arrayDimensions: ReadonlyArray<number | string> = [],
    isFunctionType = false,
    isConst = false,
    isConstPointer = false,
  ): ICppTypeAliasSymbol {
    return {
      kind: "type",
      name: CppNamespaceUtils.qualify(currentNamespace, name),
      unqualifiedName: name,
      sourceFile,
      span,
      sourceLanguage: ESourceLanguage.Cpp,
      visibility: "public",
      parent: currentNamespace,
      ...(type !== null && { type }),
      ...(arrayDimensions.length > 0 && { arrayDimensions }),
      ...(isFunctionType && { isFunctionType: true as const }),
      ...(isConst && { isConst: true }),
      ...(isConstPointer && { isConstPointer: true }),
    };
  }
}

export default TypeAliasCollector;
