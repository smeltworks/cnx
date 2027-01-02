/**
 * CResolver - Orchestrates C symbol collection using composable collectors.
 *
 * This resolver collects symbols from C header parse trees and returns
 * typed TCSymbol[] discriminated unions.
 */

import type ICHeaderSyntax from "../../2-Parse/types/ICHeaderSyntax";
import type IHeaderDeclaratorSyntax from "../../2-Parse/types/IHeaderDeclaratorSyntax";
import type ICEnumSyntax from "../../2-Parse/types/ICEnumSyntax";
import type ICStructSyntax from "../../2-Parse/types/ICStructSyntax";
import type TCExternalDeclarationSyntax from "../../2-Parse/types/TCExternalDeclarationSyntax";
import type TCSymbol from "../../../types/symbols/c/TCSymbol";
import SymbolTable from "../SymbolTable";
import PointerLevels from "../../../utils/PointerLevels";
import DeclaratorTypes from "../../2-Parse/shared/DeclaratorTypes";
import StructCollector from "./collectors/StructCollector";
import EnumCollector from "./collectors/EnumCollector";
import FunctionCollector from "./collectors/FunctionCollector";
import TypedefCollector from "./collectors/TypedefCollector";
import VariableCollector from "./collectors/VariableCollector";
import type ISourceSpan from "../../../types/ISourceSpan";

/**
 * Result of resolving C symbols.
 */
type TCDeclarationSyntax = Extract<
  TCExternalDeclarationSyntax,
  { kind: "declaration" }
>;

interface ICResolverResult {
  /** Collected symbols */
  readonly symbols: TCSymbol[];

  /** Warnings generated during collection */
  readonly warnings: string[];
}

/**
 * Internal context for declaration processing.
 */
interface IDeclarationContext {
  readonly sourceFile: string;
  readonly span: ISourceSpan;
  readonly isTypedef: boolean;
  readonly isExtern: boolean;
  /** A variable's or typedef's spelling keeps it, as a field's does */
  readonly isVolatile: boolean;
  readonly isConst?: boolean;
  /** GCC's `mode` attribute types what it declares, not its specifiers */
  readonly isTypedByMode: boolean;
  readonly symbols: TCSymbol[];
}

class CResolver {
  /**
   * Resolve a C header's symbols from 1.2's plain-data header (#1991).
   *
   * @param header - 1.2's lowered header
   * @param sourceFile - Source file path
   * @param symbolTable - Optional symbol table for struct field tracking
   */
  static resolve(
    header: ICHeaderSyntax,
    sourceFile: string,
    symbolTable?: SymbolTable | null,
  ): ICResolverResult {
    const symbols: TCSymbol[] = [];
    const warnings: string[] = [];
    for (const decl of header.declarations) {
      if (decl.kind === "functionDefinition") {
        const funcSymbol = FunctionCollector.collectFromDefinition(
          decl,
          sourceFile,
        );
        if (funcSymbol) symbols.push(funcSymbol);
        continue;
      }
      CResolver.collectDeclaration(
        decl,
        sourceFile,
        symbolTable ?? null,
        symbols,
        warnings,
      );
    }
    return { symbols, warnings };
  }

  private static collectDeclaration(
    decl: TCDeclarationSyntax,
    sourceFile: string,
    symbolTable: SymbolTable | null,
    symbols: TCSymbol[],
    warnings: string[],
  ): void {
    const ctx: IDeclarationContext = {
      sourceFile,
      span: decl.span,
      isTypedef: decl.isTypedef,
      isExtern: decl.isExtern,
      isVolatile: decl.isVolatile,
      isConst: decl.isConst,
      isTypedByMode: decl.isTypedByMode,
      symbols,
    };
    // #1609: the typedef that names a struct written with no tag, or null
    const naming =
      decl.isTypedef && decl.struct?.tag === null
        ? DeclaratorTypes.namingDeclarator(decl.declarators)
        : null;
    if (decl.struct) {
      CResolver.collectStructSymbol(
        decl,
        decl.struct,
        naming?.name ?? null,
        ctx,
        symbolTable,
        warnings,
      );
    }
    // #2602: a struct type nothing names, a variable's (`extern struct {
    // uint8_t a; } loose;`) or one a typedef only points to or makes an array
    // of (#1609), goes by the text its type spells
    if (decl.anonymous && naming === null && symbolTable) {
      StructCollector.collectAnonymous(
        decl.anonymous,
        sourceFile,
        symbolTable,
        warnings,
      );
    }
    if (decl.enum) {
      CResolver.collectEnumSymbols(decl.enum, ctx);
    }
    if (decl.declarators) {
      CResolver.collectDeclarators(
        decl.declarators,
        DeclaratorTypes.baseType(decl.typeSpecifiers),
        naming,
        ctx,
      );
    } else {
      CResolver.collectFromDeclSpecsTypedefName(decl, ctx);
    }
  }

  private static collectStructSymbol(
    decl: TCDeclarationSyntax,
    struct: ICStructSyntax,
    typedefName: string | null,
    ctx: IDeclarationContext,
    symbolTable: SymbolTable | null,
    warnings: string[],
  ): void {
    const structSymbol = StructCollector.collect(
      struct,
      ctx.sourceFile,
      ctx.span,
      symbolTable,
      {
        typedefName,
        tagIsTypedef:
          ctx.isTypedef &&
          decl.declarators?.some(
            (declarator) =>
              declarator.name === struct.tag &&
              DeclaratorTypes.declaresSpecifiedType(declarator),
          ),
        warnings,
      },
    );
    if (structSymbol) ctx.symbols.push(structSymbol);
    if (ctx.isTypedef && symbolTable) {
      for (const declarator of decl.declarators ?? []) {
        StructCollector.markTypedef(struct, declarator, symbolTable);
      }
    }
    // Only the constants: C gives an enum inside a struct file scope, and its
    // tag names no value, so it must not shadow a same-named variable
    for (const memberEnum of struct.enums) {
      const { members } = EnumCollector.collect(
        memberEnum,
        ctx.sourceFile,
        ctx.span,
      );
      ctx.symbols.push(
        ...members.map((member) => ({
          ...member,
          inStruct: structSymbol?.name ?? decl.anonymous?.name ?? "",
        })),
      );
    }
  }

  private static collectEnumSymbols(
    enumSyntax: ICEnumSyntax,
    ctx: IDeclarationContext,
  ): void {
    const enumResult = EnumCollector.collect(
      enumSyntax,
      ctx.sourceFile,
      ctx.span,
    );
    if (enumResult.enum !== null) ctx.symbols.push(enumResult.enum);
    ctx.symbols.push(...enumResult.members);
  }

  /**
   * @param spelledType the type the specifiers spell
   * @param naming the declarator that names it, for a struct written with no
   *   tag: the others declare theirs by that name, as they would by a tag
   */
  private static collectDeclarators(
    declarators: readonly IHeaderDeclaratorSyntax[],
    spelledType: string,
    naming: IHeaderDeclaratorSyntax | null,
    ctx: IDeclarationContext,
  ): void {
    for (const declarator of declarators) {
      const name = declarator.name;
      if (!name) continue;
      const baseType =
        declarator === naming ? spelledType : (naming?.name ?? spelledType);
      if (ctx.isTypedef) {
        const typedef = DeclaratorTypes.typedefOf(
          CResolver.qualified(baseType, ctx),
          declarator,
        );
        ctx.symbols.push(
          TypedefCollector.collect(
            name,
            DeclaratorTypes.recordedType(typedef.type, ctx.isTypedByMode),
            ctx.sourceFile,
            ctx.span,
            typedef.dimensions,
            ctx.isConst === true,
            typedef.isFunctionType,
            PointerLevels.endInConst(declarator.pointerLevels),
          ),
        );
      } else if (
        // `char* (*g_make)(void)` is a variable whose type is the pointer
        DeclaratorTypes.declaresFunction(declarator)
      ) {
        ctx.symbols.push(
          FunctionCollector.collectFromDeclaration(
            name,
            baseType,
            declarator,
            ctx,
          ),
        );
      } else {
        ctx.symbols.push(
          VariableCollector.collect(
            name,
            CResolver.qualified(
              // A pointer's `const` is its pointee's, which its type spells:
              // `const char* g` is not `char*` (#2348 review)
              ctx.isConst === true && declarator.pointerLevels.length > 0
                ? `const ${baseType}`
                : baseType,
              ctx,
            ),
            declarator,
            ctx.sourceFile,
            ctx.span,
            ctx.isExtern,
          ),
        );
      }
    }
  }

  /**
   * A declaration with no declarator list whose last type specifier is a
   * typedef name: a lone `X;`, which C90's implicit int reads as `int X`. C11
   * 6.7.2p2 lets a typedef name stand only alone, so a name after another type
   * specifier, as in `typedef unsigned int my_uint;` or `struct P { int x; }
   * P;`, is a declarator and never comes here.
   */
  private static collectFromDeclSpecsTypedefName(
    decl: TCDeclarationSyntax,
    ctx: IDeclarationContext,
  ): void {
    let lastIndex = -1;
    decl.typeSpecifiers.forEach((spec, index) => {
      if (spec.typedefName !== null) lastIndex = index;
    });
    if (lastIndex < 0) return;
    const name = decl.typeSpecifiers[lastIndex].typedefName;
    if (!name) return;
    const baseType = CResolver.qualified(
      DeclaratorTypes.baseType(decl.typeSpecifiers, lastIndex),
      ctx,
    );
    ctx.symbols.push(
      ctx.isTypedef
        ? TypedefCollector.collect(
            name,
            baseType,
            ctx.sourceFile,
            ctx.span,
            [],
            ctx.isConst === true,
          )
        : VariableCollector.collectFromDeclSpecs(
            name,
            baseType,
            ctx.sourceFile,
            ctx.span,
            ctx.isExtern,
          ),
    );
  }

  private static qualified(baseType: string, ctx: IDeclarationContext): string {
    return ctx.isVolatile ? `volatile ${baseType}` : baseType;
  }
}

export default CResolver;
