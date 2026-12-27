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

/** The declaration a function stands in, its qualifiers apart from its type */
interface IDeclaredFrom {
  readonly isConst?: boolean;
  readonly isVolatile: boolean;
  readonly sourceFile: string;
  readonly span: ISourceSpan;
}

class FunctionCollector {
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
    return {
      ...FunctionCollector.declared(
        declarator.name,
        DeclaratorTypes.baseType(funcDef.typeSpecifiers),
        declarator,
        { ...funcDef, sourceFile },
      ),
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
    return {
      ...FunctionCollector.declared(name, baseType, declarator, declaration),
      isDeclaration: true,
    };
  }

  /** What a definition and a prototype say alike */
  private static declared(
    name: string,
    baseType: string,
    declarator: IHeaderDeclaratorSyntax,
    declaration: IDeclaredFrom,
  ): Omit<ICFunctionSymbol, "isDeclaration"> {
    const { isConst = false, isVolatile } = declaration;
    const type = DeclaratorTypes.pointerType(baseType, declarator);
    const parameters = HeaderParameters.fromLowered(declarator.parameters);
    return {
      kind: "function",
      name,
      sourceFile: declaration.sourceFile,
      span: declaration.span,
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
      type,
      ...((isConst || isVolatile) && {
        qualifiedType: PointerLevels.qualified(type, isConst, isVolatile),
      }),
      parameters: parameters.length > 0 ? parameters : undefined,
      parameterList: declarator.functionParams,
      isVariadic: declarator.isVariadic || undefined,
      ...(declarator.isUnprototyped && { isUnprototyped: true }),
    };
  }
}

export default FunctionCollector;
