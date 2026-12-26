/**
 * CppResolver - Orchestrates symbol collection from 1.2's lowered C++ header.
 *
 * Uses composable collectors to extract symbols from different C++ constructs.
 * Produces TCppSymbol instances (discriminated union of C++ symbol types). It
 * reads plain data, never the tree, which stays in 1.2 (#1991).
 */

import TCppSymbol from "../../../types/symbols/cpp/TCppSymbol";
import CppNamespaceUtils from "../../../utils/CppNamespaceUtils";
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
   * #2541: `typedef uint8_t* bytes_t;` is the type a C header's typedef of
   * the same spelling is, the pointer with what it points to kept apart on
   * `isConst`. A typedef of a reference, a function or an array is none.
   */
  private static _collectPointerTypedef(
    decl: TCppSimpleDeclarationSyntax,
    declarator: IHeaderDeclaratorSyntax,
    ctx: ICppDeclarationContext,
  ): void {
    if (
      declarator.name === null ||
      declarator.pointerLevels.length === 0 ||
      declarator.isFunction ||
      declarator.arrayDimensions.length > 0
    ) {
      return;
    }
    ctx.symbols.push(
      TypeAliasCollector.collect(
        declarator.name,
        ctx.sourceFile,
        decl.span,
        DeclaratorTypes.typedefType(decl.baseType, declarator),
        ctx.currentNamespace,
        [],
        false,
        decl.isConst,
        PointerLevels.endInConst(declarator.pointerLevels),
      ),
    );
  }

  private static _collectSimpleDeclaration(
    decl: TCppSimpleDeclarationSyntax,
    ctx: ICppDeclarationContext,
  ): void {
    const unnamedClass = CppResolver._processTypeSpecifiers(decl, ctx);
    // #2602: a typedef names a class it defines with no name. A variable of
    // one names it by the text its type spells, and its members are
    // recorded under that text.
    const anonymousClass = decl.isTypedef ? unnamedClass : null;
    const variableOfUnnamed = decl.isTypedef ? null : decl.anonymous;
    if (variableOfUnnamed) {
      ClassCollector.collectUnnamedVariableType(
        variableOfUnnamed,
        ctx.sourceFile,
        ctx.symbolTable ?? null,
        ctx.warnings,
      );
    }
    if (!decl.declarators) return;
    const baseType = variableOfUnnamed?.name ?? decl.baseType;

    for (const declarator of decl.declarators) {
      // Issue #1164: `typedef struct opaque_t* handle_t;` is a type, not a
      // variable. Recorded so the header includes the defining file rather
      // than forward-declaring a struct of the same name, which is a
      // different type entirely.
      if (decl.isTypedef && declarator.hasPointer) {
        if (declarator.name) {
          ctx.symbolTable?.markPointerTypedef(declarator.name);
          CppResolver._collectPointerTypedef(decl, declarator, ctx);
        }
        continue;
      }

      // #1213: `typedef Y X;` names a type, as `using X = Y;` does, so one
      // in a namespace is read by its path too. It records what a C header's
      // typedef does (`DeclaratorTypes.typedefOf`): an array typedef's
      // dimensions, and a function typedef's function type, and
      // `typedef const Y X;` holds its `const` as `using X = const Y;` does.
      // An anonymous struct's keeps the path below, which reads it.
      if (decl.isTypedef && anonymousClass === null && declarator.name) {
        const typedef = DeclaratorTypes.typedefOf(decl.baseType, declarator);
        ctx.symbols.push(
          TypeAliasCollector.collect(
            declarator.name,
            ctx.sourceFile,
            decl.span,
            typedef.type,
            ctx.currentNamespace,
            typedef.dimensions,
            typedef.isFunctionType,
            decl.isConst,
          ),
        );
        continue;
      }
      CppResolver._collectDeclarator(
        declarator,
        baseType,
        decl.span,
        ctx,
        anonymousClass,
        decl.isVolatile,
      );
    }
  }

  /**
   * Collect the classes and enums a declaration's specifiers define.
   * Returns the anonymous class, if any, for typedef handling.
   */
  private static _processTypeSpecifiers(
    decl: TCppSimpleDeclarationSyntax,
    ctx: ICppDeclarationContext,
  ): ICppClassSyntax | null {
    let anonymousClass: ICppClassSyntax | null = null;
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
      if (!spec.class.name) {
        anonymousClass = spec.class;
        continue;
      }
      const result = ClassCollector.collect(
        spec.class,
        ctx.sourceFile,
        decl.span,
        ctx.currentNamespace,
        ctx.symbolTable,
      );
      if (result) {
        CppResolver._addClass(ctx, result);
      }
    }
    return anonymousClass;
  }

  /**
   * Process a single declarator (variable or function).
   */
  private static _collectDeclarator(
    declarator: IHeaderDeclaratorSyntax,
    baseType: string,
    span: ISourceSpan,
    ctx: ICppDeclarationContext,
    anonymousClass: ICppClassSyntax | null,
    isVolatile: boolean,
  ): void {
    const name = declarator.name;
    if (!name) return;

    const fullName = CppNamespaceUtils.qualify(ctx.currentNamespace, name);

    // Handle anonymous struct typedef
    if (anonymousClass && ctx.symbolTable) {
      const result = ClassCollector.collectAnonymousTypedef(
        anonymousClass,
        name,
        fullName,
        ctx.currentNamespace,
        ctx.sourceFile,
        span,
        ctx.symbolTable,
      );
      if (result) {
        CppResolver._addClass(ctx, result);
        return;
      }
    }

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

  private static _addClass(
    ctx: ICppDeclarationContext,
    result: NonNullable<ReturnType<typeof ClassCollector.collect>>,
  ): void {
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
