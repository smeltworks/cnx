/**
 * CppResolver - Orchestrates symbol collection from 1.2's lowered C++ header.
 *
 * Uses composable collectors to extract symbols from different C++ constructs.
 * Produces TCppSymbol instances (discriminated union of C++ symbol types). It
 * reads plain data, never the tree, which stays in 1.2 (#1991).
 */

import TCppSymbol from "../../../types/symbols/cpp/TCppSymbol";
import SymbolTable from "../SymbolTable";
import NamespaceCollector from "./collectors/NamespaceCollector";
import EnumCollector from "./collectors/EnumCollector";
import TypeAliasCollector from "./collectors/TypeAliasCollector";
import FunctionCollector from "./collectors/FunctionCollector";
import ClassCollector from "./collectors/ClassCollector";
import VariableCollector from "./collectors/VariableCollector";
import type ICppHeaderSyntax from "../../2-Parse/types/ICppHeaderSyntax";
import type ICppClassSyntax from "../../2-Parse/types/ICppClassSyntax";
import type IHeaderDeclaratorSyntax from "../../2-Parse/types/IHeaderDeclaratorSyntax";
import PointerLevels from "../../../utils/PointerLevels";
import DeclaratorTypes from "../../2-Parse/shared/DeclaratorTypes";
import type TCppDeclarationSyntax from "../../2-Parse/types/TCppDeclarationSyntax";
import type ISourceSpan from "../../../types/ISourceSpan";

type TCppSimpleDeclarationSyntax = Extract<
  TCppDeclarationSyntax,
  { kind: "simple" }
>;

/**
 * Result of resolving C++ symbols.
 */
interface ICppResolverResult {
  symbols: TCppSymbol[];
  warnings: string[];
}

/**
 * Internal context for declaration processing.
 */
interface ICppDeclarationContext {
  readonly sourceFile: string;
  readonly currentNamespace: string | undefined;
  readonly symbolTable: SymbolTable | undefined;
  readonly symbols: TCppSymbol[];
  readonly warnings: string[];
}

class CppResolver {
  /**
   * Resolve all symbols from a C++ header.
   *
   * @param header 1.2's lowered header
   * @param sourceFile Source file path
   * @param symbolTable Optional symbol table for storing struct fields, enum bit widths
   * @returns Result containing symbols and warnings
   */
  static resolve(
    header: ICppHeaderSyntax,
    sourceFile: string,
    symbolTable?: SymbolTable,
  ): ICppResolverResult {
    const symbols: TCppSymbol[] = [];
    const warnings: string[] = [];
    const ctx: ICppDeclarationContext = {
      sourceFile,
      currentNamespace: undefined,
      symbolTable,
      symbols,
      warnings,
    };
    for (const decl of header.declarations) {
      CppResolver._collectDeclaration(decl, ctx);
    }
    return { symbols, warnings };
  }

  private static _collectDeclaration(
    decl: TCppDeclarationSyntax,
    ctx: ICppDeclarationContext,
  ): void {
    switch (decl.kind) {
      case "functionDefinition": {
        const symbol = FunctionCollector.collectDefinition(
          decl,
          ctx.sourceFile,
          ctx.currentNamespace,
        );
        if (symbol) ctx.symbols.push(symbol);
        return;
      }
      case "namespace": {
        const nsSymbol = NamespaceCollector.collect(
          decl.name,
          ctx.sourceFile,
          decl.span,
          ctx.currentNamespace,
        );
        if (nsSymbol) ctx.symbols.push(nsSymbol);
        const nestedCtx: ICppDeclarationContext = {
          ...ctx,
          currentNamespace: NamespaceCollector.getFullNamespaceName(
            decl.name,
            ctx.currentNamespace,
          ),
        };
        for (const nested of decl.declarations) {
          CppResolver._collectDeclaration(nested, nestedCtx);
        }
        return;
      }
      case "alias":
        ctx.symbols.push(
          TypeAliasCollector.collect(
            decl.name,
            ctx.sourceFile,
            decl.span,
            decl.type,
            ctx.currentNamespace,
            [],
            decl.isFunctionType,
            decl.isConst,
            decl.isConstPointer,
          ),
        );
        return;
      case "simple":
        CppResolver._collectSimpleDeclaration(decl, ctx);
    }
  }

  /**
   * The type a typedef's declarator names. #1213: `typedef Y X;` names one as
   * `using X = Y;` does, so one in a namespace is read by its path too, and it
   * records what a C header's typedef does (`DeclaratorTypes.typedefOf`): an
   * array typedef's dimensions, and a function typedef's function type, and
   * `typedef const Y X;` holds its `const` as `using X = const Y;` does.
   */
  private static _collectTypedef(
    decl: TCppSimpleDeclarationSyntax,
    declarator: IHeaderDeclaratorSyntax,
    name: string,
    baseType: string,
    ctx: ICppDeclarationContext,
  ): void {
    // Issue #1164: `typedef struct opaque_t* handle_t;` is a type, not a
    // variable. Recorded so the header includes the defining file rather
    // than forward-declaring a struct of the same name, which is a
    // different type entirely.
    if (declarator.hasPointer) {
      ctx.symbolTable?.markPointerTypedef(name);
      CppResolver._collectPointerTypedef(decl, declarator, name, baseType, ctx);
      return;
    }
    CppResolver._recordTypedef(decl, declarator, name, baseType, ctx, false);
  }

  /**
   * #2541: `typedef uint8_t* bytes_t;` is the type a C header's typedef of
   * the same spelling is, the pointer with what it points to kept apart on
   * `isConst`, and `typedef const char* names_t[2];` the array of them
   * (#1609). A typedef of a reference or a function is none.
   */
  private static _collectPointerTypedef(
    decl: TCppSimpleDeclarationSyntax,
    declarator: IHeaderDeclaratorSyntax,
    name: string,
    baseType: string,
    ctx: ICppDeclarationContext,
  ): void {
    if (declarator.pointerLevels.length === 0 || declarator.isFunction) return;
    CppResolver._recordTypedef(decl, declarator, name, baseType, ctx, true);
  }

  /**
   * Records the alias a typedef's declarator names: what
   * `DeclaratorTypes.typedefOf` reads of it, under the type its declaration
   * gives it (`DeclaratorTypes.recordedType`). A pointer typedef names no
   * function type, and says whether its pointer is itself const.
   */
  private static _recordTypedef(
    decl: TCppSimpleDeclarationSyntax,
    declarator: IHeaderDeclaratorSyntax,
    name: string,
    baseType: string,
    ctx: ICppDeclarationContext,
    isPointer: boolean,
  ): void {
    const typedef = DeclaratorTypes.typedefOf(baseType, declarator);
    ctx.symbols.push(
      TypeAliasCollector.collect(
        name,
        ctx.sourceFile,
        decl.span,
        DeclaratorTypes.recordedType(typedef.type, decl.isTypedByMode),
        ctx.currentNamespace,
        typedef.dimensions,
        !isPointer && typedef.isFunctionType,
        decl.isConst,
        isPointer && PointerLevels.endInConst(declarator.pointerLevels),
      ),
    );
  }

  private static _collectSimpleDeclaration(
    decl: TCppSimpleDeclarationSyntax,
    ctx: ICppDeclarationContext,
  ): void {
    CppResolver._processTypeSpecifiers(decl, ctx);
    const unnamed = decl.anonymous;
    // #1609: the typedef that names a class written with no name, or null
    const naming =
      decl.isTypedef && unnamed !== null
        ? DeclaratorTypes.namingDeclarator(decl.declarators)
        : null;
    if (unnamed !== null && naming === null) {
      ctx.symbols.push(
        ...ClassCollector.collectUnnamed(
          unnamed,
          ctx.sourceFile,
          decl.span,
          ctx.currentNamespace,
          ctx.symbolTable ?? null,
          ctx.warnings,
        ),
      );
    }
    // The type each other declarator is made from: the class by the name the
    // typedef gives it, or by the text its type spells where nothing names it
    const baseType = naming?.name ?? unnamed?.name ?? decl.baseType;

    for (const declarator of decl.declarators ?? []) {
      const name = declarator.name;
      if (!name) continue;
      if (unnamed !== null && declarator === naming) {
        CppResolver._collectClass(unnamed.class, name, decl.span, ctx);
      } else if (decl.isTypedef) {
        CppResolver._collectTypedef(decl, declarator, name, baseType, ctx);
      } else {
        CppResolver._collectDeclarator(
          declarator,
          baseType,
          decl.span,
          ctx,
          decl.isVolatile,
        );
      }
    }
  }

  /** Collect the named classes and the enums a declaration's specifiers define */
  private static _processTypeSpecifiers(
    decl: TCppSimpleDeclarationSyntax,
    ctx: ICppDeclarationContext,
  ): void {
    for (const spec of decl.typeSpecifiers) {
      if (spec.kind === "enum") {
        const enumSymbol = EnumCollector.collect(
          spec.enum,
          ctx.sourceFile,
          decl.span,
          ctx.currentNamespace,
          ctx.symbolTable,
        );
        if (enumSymbol) ctx.symbols.push(enumSymbol);
        ctx.symbols.push(
          ...EnumCollector.members(
            spec.enum,
            ctx.sourceFile,
            decl.span,
            ctx.currentNamespace,
          ),
        );
        continue;
      }
      if (spec.class.name) {
        CppResolver._collectClass(spec.class, spec.class.name, decl.span, ctx);
      }
    }
  }

  /**
   * Process a single declarator (variable or function).
   */
  private static _collectDeclarator(
    declarator: IHeaderDeclaratorSyntax,
    baseType: string,
    span: ISourceSpan,
    ctx: ICppDeclarationContext,
    isVolatile: boolean,
  ): void {
    // A variable's spelling keeps `volatile`, as a C one's does (#1760 review)
    const variableType = isVolatile ? `volatile ${baseType}` : baseType;
    const symbol = declarator.isFunction
      ? FunctionCollector.collectDeclaration(
          declarator,
          baseType,
          ctx.sourceFile,
          span,
          ctx.currentNamespace,
        )
      : VariableCollector.collect(
          declarator,
          variableType,
          ctx.sourceFile,
          span,
          ctx.currentNamespace,
        );
    if (symbol) ctx.symbols.push(symbol);
  }

  private static _collectClass(
    classSyntax: ICppClassSyntax,
    name: string,
    span: ISourceSpan,
    ctx: ICppDeclarationContext,
  ): void {
    const result = ClassCollector.collect(
      classSyntax,
      name,
      ctx.sourceFile,
      span,
      ctx.currentNamespace,
      ctx.symbolTable,
    );
    ctx.symbols.push(
      result.classSymbol,
      ...result.memberFunctions,
      ...result.staticMembers,
      ...result.enumMembers,
    );
    ctx.warnings.push(...result.warnings);
  }
}

export default CppResolver;
