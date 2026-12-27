/**
 * FunctionCollector - C++ function symbols from 1.2's lowered header (#1991).
 */

import HeaderParameters from "../../HeaderParameters";
import ESourceLanguage from "../../../../utils/types/ESourceLanguage";
import CppNamespaceUtils from "../../../../utils/CppNamespaceUtils";
import ICppFunctionSymbol from "../../../../types/symbols/cpp/ICppFunctionSymbol";
import type ICppFunctionDefinitionSyntax from "../../../2-Parse/types/ICppFunctionDefinitionSyntax";
import DeclaratorTypes from "../../../2-Parse/shared/DeclaratorTypes";
import type IHeaderDeclaratorSyntax from "../../../2-Parse/types/IHeaderDeclaratorSyntax";
import type ISourceSpan from "../../../../types/ISourceSpan";

class FunctionCollector {
  /** A function definition at namespace scope; null when it has no name */
  static collectDefinition(
    funcDef: ICppFunctionDefinitionSyntax,
    sourceFile: string,
    currentNamespace?: string,
  ): ICppFunctionSymbol | null {
    const name = funcDef.declarator.name;
    if (!name) return null;
    const params = HeaderParameters.fromLowered(funcDef.declarator.parameters);
    return {
      kind: "function",
      name: CppNamespaceUtils.qualify(currentNamespace, name),
      unqualifiedName: name,
      type: DeclaratorTypes.pointerType(funcDef.returnType, funcDef.declarator),
      sourceFile,
      span: funcDef.span,
      sourceLanguage: ESourceLanguage.Cpp,
      visibility: "public",
      parent: currentNamespace,
      parameters: params.length > 0 ? params : undefined,
      isVariadic: funcDef.declarator.isVariadic || undefined,
      isDeclaration: false,
    };
  }

  /**
   * A function prototype, or a pointer to a function; null when its declarator
   * has no name
   */
  static collectDeclaration(
    declarator: IHeaderDeclaratorSyntax,
    baseType: string,
    sourceFile: string,
    span: ISourceSpan,
    currentNamespace?: string,
  ): ICppFunctionSymbol | null {
    const name = declarator.name;
    if (!name) return null;
    const params = HeaderParameters.fromLowered(declarator.parameters);
    return {
      kind: "function",
      name: CppNamespaceUtils.qualify(currentNamespace, name),
      unqualifiedName: name,
      // #2058: a return type keeps the declarator's `*`s, as in C
      type: DeclaratorTypes.pointerType(baseType, declarator),
      sourceFile,
      span,
      sourceLanguage: ESourceLanguage.Cpp,
      visibility: "public",
      parent: currentNamespace,
      parameters: params.length > 0 ? params : undefined,
      isVariadic: declarator.isVariadic || undefined,
      isVariable: !DeclaratorTypes.declaresFunction(declarator) || undefined,
      isDeclaration: true,
    };
  }

  /** A member function, declared or defined inline in its class */
  static collectMemberFunction(
    className: string,
    funcName: string,
    declarator: IHeaderDeclaratorSyntax,
    returnType: string,
    sourceFile: string,
    span: ISourceSpan,
    isDeclaration: boolean,
  ): ICppFunctionSymbol {
    const params = HeaderParameters.fromLowered(declarator.parameters);
    return {
      kind: "function",
      name: CppNamespaceUtils.qualify(className, funcName),
      unqualifiedName: funcName,
      type: DeclaratorTypes.pointerType(returnType, declarator),
      sourceFile,
      span,
      sourceLanguage: ESourceLanguage.Cpp,
      visibility: "public",
      parent: className,
      parameters: params.length > 0 ? params : undefined,
      isVariadic: declarator.isVariadic || undefined,
      isDeclaration: isDeclaration || undefined,
      isConstMember: declarator.isConstMember || undefined,
    };
  }
}

export default FunctionCollector;
