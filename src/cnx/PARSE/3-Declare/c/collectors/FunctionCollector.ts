/**
 * FunctionCollector - C function definitions and prototypes, from 1.2's
 * plain-data header (#1991).
 */
import HeaderParameters from "../../HeaderParameters";
import type ICFunctionSymbol from "../../../../types/symbols/c/ICFunctionSymbol";
import ESourceLanguage from "../../../../utils/types/ESourceLanguage";
import DeclaratorTypes from "../../../2-Parse/shared/DeclaratorTypes";
import type IHeaderDeclaratorSyntax from "../../../2-Parse/types/IHeaderDeclaratorSyntax";
import type TCExternalDeclarationSyntax from "../../../2-Parse/types/TCExternalDeclarationSyntax";
import PointerLevels from "../../../../utils/PointerLevels";
import type ISourceSpan from "../../../../types/ISourceSpan";

/** The qualifiers a declaration writes before its type, which 1.2 keeps apart */
interface IQualifiers {
  readonly isConst?: boolean;
  readonly isVolatile: boolean;
}

/** The declaration a prototype is part of */
interface IDeclaredFrom extends IQualifiers {
  readonly sourceFile: string;
  readonly span: ISourceSpan;
}

class FunctionCollector {
  /** What the function returns, and that with its qualifiers where it has some */
  private static returned(
    baseType: string,
    declarator: IHeaderDeclaratorSyntax,
    { isConst = false, isVolatile }: IQualifiers,
  ): Pick<ICFunctionSymbol, "type" | "qualifiedType"> {
    const type = DeclaratorTypes.pointerType(baseType, declarator);
    return isConst || isVolatile
      ? {
          type,
          qualifiedType: PointerLevels.qualified(type, isConst, isVolatile),
        }
      : { type };
  }

  /**
   * A function definition, or what a macro behind its declarator makes the
   * parser read as one; null when its declarator names nothing
   */
  static collectFromDefinition(
    funcDef: Extract<
      TCExternalDeclarationSyntax,
      { kind: "functionDefinition" }
    >,
    sourceFile: string,
  ): ICFunctionSymbol | null {
    const declarator = funcDef.declarator;
    if (!declarator?.name) return null;
    const parameters = HeaderParameters.fromLowered(declarator.parameters);
    return {
      ...FunctionCollector.returned(
        DeclaratorTypes.baseType(funcDef.typeSpecifiers),
        declarator,
        funcDef,
      ),
      kind: "function",
      name: declarator.name,
      sourceFile,
      span: funcDef.span,
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
      parameters: parameters.length > 0 ? parameters : undefined,
      parameterList: declarator.functionParams,
      isVariadic: declarator.isVariadic || undefined,
      ...(declarator.isUnprototyped && { isUnprototyped: true }),
      ...(!DeclaratorTypes.declaresFunction(declarator) && {
        isVariable: true,
      }),
      isDeclaration: false,
    };
  }

  /** A function prototype */
  static collectFromDeclaration(
    name: string,
    baseType: string,
    declarator: IHeaderDeclaratorSyntax,
    declaration: IDeclaredFrom,
  ): ICFunctionSymbol {
    const parameters = HeaderParameters.fromLowered(declarator.parameters);
    return {
      ...FunctionCollector.returned(baseType, declarator, declaration),
      kind: "function",
      name,
      sourceFile: declaration.sourceFile,
      span: declaration.span,
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
      parameters: parameters.length > 0 ? parameters : undefined,
      parameterList: declarator.functionParams,
      isVariadic: declarator.isVariadic || undefined,
      ...(declarator.isUnprototyped && { isUnprototyped: true }),
      isDeclaration: true,
    };
  }
}

export default FunctionCollector;
