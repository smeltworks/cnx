/**
 * UndeclaredTypeAnalyzer — rejects a name in a type position that does not name
 * a type: one that denotes nothing this file can see (E0426), or one that
 * denotes a register instance, which is not a type (E0937, #1336).
 *
 * E0429 is retired with ADR-072: a register name in a type position was its
 * whole meaning, and a register definition is a type now. Its one remaining
 * case, a register instance there, is E0937.
 *
 * Issue #1312. `CodeGenerator.getTypeName` ends in `resolved ?? ctx.getText()`,
 * so a name that resolves to no type was emitted as the raw cnx source text
 * and the run exited 0. `Mode borrowedFromSibling <- Mode.MODE_A;` produced
 * `Mode borrowedFromSibling = Mode.MODE_A;`, which gcc rejects with
 * "unknown type name 'Mode'". The report framed this as a cross-file sibling
 * defect; measured on 0b0bd133 a lone file with no includes anywhere in the run
 * behaves identically, so the hole is the type position itself.
 *
 * ## Why an analyzer and not codegen
 *
 * Codegen-thrown errors report the synthetic position `1:0` -- 129 of 282
 * `.expected.error` fixtures begin that way (#1316's measurement, tracked as
 * #1184/#1318). #1312 asks for the type to be named *at its use site*, which
 * only a pass holding the parse tree can do. Analyzers already run with
 * `CodeGenState.symbols` populated (`Transpiler.ts:509`), so the position and
 * the symbol view are available in the same place.
 *
 * ## Why `enterUserType` and not a list of type positions
 *
 * A type appears in variable declarations, parameters, struct fields, return
 * types and for-init declarations. Enumerating them is the shape that leaves a
 * hole -- the project has been bitten by rules enforced in one context and
 * silently absent in another (#1219). `userType` is the single grammar rule for
 * a bare named type, so hooking it covers every position by construction, and a
 * new type position added to the grammar is covered without anyone remembering
 * to update this file.
 *
 * `this.T`, `global.T` and `Scope.T` are separate grammar branches that state
 * their scope outright. They resolve to the one member the qualifier names and
 * then take the same checks as a bare name (#1458): whether the type can be
 * named there, which 1.4 Resolve settled (ADR-030: after its definition, or
 * anywhere in a declaration of its own scope, #2275), then type, register or
 * nothing. Only the spellings tried differ, so there is one path for every
 * written form.
 */

import { basename } from "node:path";
import BUILTIN_TYPE_NAMES from "./BUILTIN_TYPE_NAMES";
import IUndeclaredTypeError from "./types/IUndeclaredTypeError";
import BindingSite from "../../utils/BindingSite";
import DeclarationSite from "../../utils/DeclarationSite";
import ESourceLanguage from "../../utils/types/ESourceLanguage";
import NameExistence from "../../PARSE/3-Declare/NameExistence";
import RegisterInstance from "../../utils/RegisterInstance";
import SourceOrder from "../../utils/SourceOrder";
import type IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import type TSymbol from "../../types/symbols/TSymbol";
import StatementNodes from "../../utils/StatementNodes";
import DeclarationParts from "../../utils/DeclarationParts";
import ExpressionNodes from "../../utils/ExpressionNodes";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TMemberDeclaration from "../../types/syntax/TMemberDeclaration";
import type TTypeSyntax from "../../types/syntax/TTypeSyntax";
import type IAnalysisContext from "./types/IAnalysisContext";
import type ISourceSpan from "../../types/ISourceSpan";
import type TTypeNotUsable from "../../types/TTypeNotUsable";

/**
 * #1991: walks 1.2's syntax, not the parse tree. Every bare type name a
 * declaration, parameter, field, register member or cast writes, in source
 * order, with the scope it is written in.
 */
class UndeclaredTypeWalk {
  public constructor(private readonly analyzer: UndeclaredTypeAnalyzer) {}

  /** The type positions another rule decides for a register type */
  private ownedElsewhere: ReadonlySet<TTypeSyntax> = new Set();

  public declaration(declaration: TMemberDeclaration, scope: string): void {
    this.ownedElsewhere = this.analyzer.registerPositionsOf(declaration, scope);
    // Every type written: the declaration's, and each cast's, in a
    // dimension or a `clamp(low, high)` bound too (ADR-044)
    const parts = ExpressionNodes.typePartsIn(DeclarationParts.of(declaration));
    for (const part of parts) {
      if (part.kind === "type") this.type(part.type, scope);
    }
  }

  private type(type: TTypeSyntax, scope: string, owned = false): void {
    const elsewhere = owned || this.ownedElsewhere.has(type);
    switch (type.kind) {
      case "user":
        this.analyzer.checkUse(type.name, scope, type.span, elsewhere);
        return;
      case "scoped":
        this.analyzer.checkScopedUse(
          type.text,
          type.name,
          scope,
          type.span,
          elsewhere,
        );
        return;
      case "global":
        this.analyzer.checkScopedUse(
          type.text,
          type.name,
          "",
          type.span,
          elsewhere,
        );
        return;
      case "qualified":
        // #2116: the member the path names, by identity, read for the
        // cnxScopedName 3-Declare stored -- not the path re-spelled to match it
        this.analyzer.checkScopedUse(
          type.text,
          type.path.slice(1).join("."),
          type.path[0],
          type.span,
          elsewhere,
        );
        return;
      case "array":
        // A cast in a dimension is its own type part
        this.type(type.element, scope, elsewhere);
        return;
      case "primitive":
        // ADR-040: `ISR` is a keyword, so it parses as a primitive, and it is
        // still a built-in name a header can declare too (E0979)
        if (BUILTIN_TYPE_NAMES.has(type.name)) {
          this.analyzer.checkUse(type.name, scope, type.span, elsewhere);
        }
        return;
      default:
        return;
    }
  }
}

class UndeclaredTypeAnalyzer {
  private readonly errors: IUndeclaredTypeError[] = [];

  /**
   * #1456: what the program declares, handed in rather than read off
   * `CodeGenState`. Constructor rather than a parameter on `analyze`, because
   * `denotesType` and `denotesRegister` are called by the walk and need it
   * too -- a parameter would have to reach them through it.
   */
  constructor(private readonly context: IAnalysisContext) {}

  /** Whether this file can see every name it may use (no foreign header) */
  knowsEveryName = false;

  analyze(program: IProgramSyntax): IUndeclaredTypeError[] {
    this.errors.length = 0;

    // Only diagnose where the transpiler actually knows the whole name
    // universe of the file. A C/C++ header is not parsed into the symbol table
    // -- `FILE` from <stdio.h> is the standing example -- so an unresolved name
    // in a file that can see one is indistinguishable from a type the compiler
    // will supply, and emitting it verbatim is the CORRECT behavior for C
    // interop (#985 external-symbol recovery).
    //
    // Rejecting valid interop code is a regression; failing to diagnose is the
    // status quo, so this declines rather than guesses.
    //
    // #1399 review: the answer is computed during discovery from the
    // resolver's own categorization. #1881: it is the file's OWN includes, as
    // a header's names are visible only where it is included itself.
    this.knowsEveryName = !this.context.includesForeignHeader;

    const walk = new UndeclaredTypeWalk(this);
    for (const member of program.members) {
      walk.declaration(member.declaration, member.scope ?? "");
    }
    return this.errors;
  }

  /**
   * ADR-072: the type positions whose register type another rule decides --
   * a file- or scope-level instance (its one allowed position), a parameter
   * (bound to an instance at each call) and a local instance (E0934). Every other position of a register
   * type is E0936, decided here because this walk visits them all.
   */
  registerPositionsOf(
    declaration: TMemberDeclaration,
    scope: string,
  ): ReadonlySet<TTypeSyntax> {
    const owned = new Set<TTypeSyntax>();
    if (
      declaration.kind === "constructorDeclaration" &&
      RegisterInstance.inScope(
        this.context,
        scope === "" ? null : scope,
        declaration.name,
      )
    ) {
      owned.add(declaration.type);
    }
    if (declaration.kind === "function") {
      for (const parameter of declaration.parameters ?? []) {
        owned.add(parameter.type);
      }
      for (const statement of StatementNodes.in(declaration)) {
        if (statement.kind === "constructorDeclaration")
          owned.add(statement.type);
      }
    }
    return owned;
  }

  /** One written bare type name: before its definition, unknown, or a register */
  checkUse(
    typeName: string,
    scope: string,
    span: ISourceSpan,
    ownedElsewhere = false,
  ): void {
    const builtinCode = BUILTIN_TYPE_NAMES.get(typeName);
    if (builtinCode !== undefined) {
      this.checkBuiltinNotRedeclared(typeName, builtinCode, span);
      return;
    }
    const bound =
      this.context.program.scopeTypeOf(
        this.context.sourceFile,
        scope,
        typeName,
      ) ?? this.context.program.memberOf(this.context.sourceFile, "", typeName);
    if (!ownedElsewhere && RegisterInstance.isType(bound)) {
      this.addNotInstanceError(typeName, span);
      return;
    }
    if (this.isRegisterCallback(bound, typeName, span)) return;
    // ADR-057: inside a scope a bare `T` may name a scope-declared type,
    // recorded under its qualified name. The bare spelling stays acceptable
    // because a scope may also reference a global type.
    const member = scope
      ? this.context.program.memberOf(this.context.sourceFile, scope, typeName)
      : undefined;
    const spellings =
      member === undefined
        ? [typeName]
        : [member.fullyQualifiedCName, typeName];
    this.checkNamed(typeName, bound, spellings, span);
  }
  /**
   * A `this.T`, `global.T` or `Scope.T` use (`scope` is "" for `global.`): the
   * member the qualifier names, by the identity 3-Declare gave it. The
   * qualifier states the scope, so that member's is the only spelling to try;
   * a path that names no member denotes nothing (#1458).
   */
  checkScopedUse(
    written: string,
    name: string,
    scope: string,
    span: ISourceSpan,
    ownedElsewhere = false,
  ): void {
    const member = this.context.program.memberOf(
      this.context.sourceFile,
      scope,
      name,
    );
    if (!ownedElsewhere && RegisterInstance.isType(member)) {
      this.addNotInstanceError(written, span);
      return;
    }
    if (this.isRegisterCallback(member, written, span)) return;
    this.checkNamed(
      written,
      member,
      member === undefined ? [] : [member.fullyQualifiedCName],
      span,
    );
  }

  /**
   * Every written form ends here, so a bare and a qualified type name are held
   * to one rule. `bound` is the declaration the use binds to, when there is
   * one; `spellings` are the names that may denote it in the per-file symbol
   * view.
   *
   * A spelling that is neither a type nor a register falls through to E0426.
   * Both questions are asked of the SAME spellings: a scoped register that only
   * the qualified spelling finds would otherwise fail the type test and then
   * fail the register test too, and be reported as undefined rather than as a
   * register.
   */
  private checkNamed(
    written: string,
    bound: TSymbol | undefined,
    spellings: ReadonlyArray<string>,
    span: ISourceSpan,
  ): void {
    // 1.4 says whether the type can be named where it is used
    const notUsable =
      bound === undefined
        ? null
        : this.context.program.typeNotUsableAt(
            this.context.sourceFile,
            bound,
            span,
          );
    if (bound !== undefined && notUsable !== null) {
      this.addNotUsableError(written, span, bound, notUsable);
      return;
    }
    const mayBeHeaderType =
      !this.knowsEveryName && !this.namesHiddenHeaderName(spellings);
    if (mayBeHeaderType || this.denotesType(spellings)) {
      return;
    }
    if (this.denotesRegister(spellings)) {
      this.addRegisterInTypePositionError(written, span);
      return;
    }
    this.addError(written, span);
  }

  /** Whether any spelling names a type this file can see */
  denotesType(spellings: ReadonlyArray<string>): boolean {
    return spellings.some((name) =>
      NameExistence.isTypeName(
        name,
        this.context.symbols,
        this.context.symbolTable,
        (symbol) =>
          this.context.program.seesSymbol(this.context.sourceFile, symbol),
      ),
    );
  }

  /**
   * #1881: whether a spelling is a header's name this file cannot see, which
   * is undefined here even where the file's own headers might supply others
   */
  namesHiddenHeaderName(spellings: ReadonlyArray<string>): boolean {
    return spellings.some((name) =>
      this.context.program.hidesHeaderName(this.context.sourceFile, name),
    );
  }

  /**
   * Whether any spelling denotes a register instance (ADR-072). Asked only
   * after `denotesType` has already answered no, to tell E0937 from E0426: a
   * register TYPE is a type and never reaches here.
   */
  denotesRegister(spellings: ReadonlyArray<string>): boolean {
    return spellings.some((name) =>
      NameExistence.isRegisterName(name, this.context.symbols),
    );
  }

  /**
   * E0426: the written name denotes nothing this file can see, or something
   * that is not a type.
   */
  addError(typeName: string, span: ISourceSpan): void {
    this._push("E0426", typeName, span, `type '${typeName}' is not defined`, {
      aboutItsPosition: true,
    });
  }

  /**
   * E0426 for a type that cannot be named where it is written (ADR-030): a
   * struct of a scope that holds itself through others is reported with the
   * chain, and every other case as a use before the definition
   */
  private addNotUsableError(
    typeName: string,
    span: ISourceSpan,
    definition: TSymbol,
    reason: TTypeNotUsable,
  ): void {
    // A chain of two is the struct in its own field, which has its own words
    if (reason.kind === "definedBelow" || reason.chain.length <= 2) {
      this.addUsedBeforeDefinitionError(typeName, span, definition);
      return;
    }
    this._push(
      "E0426",
      typeName,
      span,
      `type '${typeName}' is not defined here: ${UndeclaredTypeAnalyzer.holding(reason.chain)} (ADR-030: a type cannot hold itself)`,
      { declaredAt: BindingSite.ofSymbol(definition) },
    );
  }

  /** `'A' holds 'B', which holds 'A'`, for the structs of a chain */
  private static holding(chain: readonly string[]): string {
    const quoted = chain.map((name) => `'${name}'`);
    return `${quoted[0]} holds ${quoted.slice(1).join(", which holds ")}`;
  }

  /**
   * E0426 for a use of a type before its definition: one this file defines
   * below the use, or one a later part of its scope defines (ADR-016)
   */
  addUsedBeforeDefinitionError(
    typeName: string,
    span: ISourceSpan,
    definition: Pick<TSymbol, "sourceFile" | "span" | "scopePath">,
  ): void {
    this._push(
      "E0426",
      typeName,
      span,
      `type '${typeName}' is not defined here: it is used ${this.whereDefined(span, definition)} (ADR-030: define before use)`,
      { declaredAt: BindingSite.ofSymbol(definition) },
    );
  }

  /** Where the definition a use comes too early for is */
  private whereDefined(
    span: ISourceSpan,
    definition: Pick<TSymbol, "sourceFile" | "span" | "scopePath">,
  ): string {
    if (definition.sourceFile !== this.context.sourceFile) {
      return `before its definition in a later part of scope '${definition.scopePath}' (${basename(definition.sourceFile)})`;
    }
    return SourceOrder.compare(span, definition.span) >= 0
      ? `inside its own definition (line ${definition.span.line}): a type cannot hold itself`
      : `before its definition at line ${definition.span.line}`;
  }

  /**
   * E0937: the name is declared, but as a register instance (`GPIO1 x;`),
   * and an instance is a value, not a type. Its type (`GpioPort`) is the type
   * (ADR-072).
   */
  addRegisterInTypePositionError(typeName: string, span: ISourceSpan): void {
    this._push(
      "E0937",
      typeName,
      span,
      `'${typeName}' is a register instance, not a type; its register type is the type`,
      {},
    );
  }

  /**
   * E0941 (ADR-072): a function with a register parameter written as a
   * callback type (ADR-029) -- a callback is called through a value, and a
   * register parameter is bound at each call
   */
  private isRegisterCallback(
    bound: { readonly kind: string } | undefined,
    written: string,
    span: ISourceSpan,
  ): boolean {
    if (bound?.kind !== "function") return false;
    const register = (bound as IFunctionSymbol).parameters.find(
      (parameter) =>
        RegisterInstance.typeNamedBy(this.context.program, parameter.type) !==
        null,
    );
    if (register === undefined) return false;
    this._push(
      "E0941",
      written,
      span,
      `'${written}' takes register parameter '${register.name}', so it cannot be used as a callback type`,
      { aboutItsPosition: true },
    );
    return true;
  }

  /**
   * E0979 and E0980: a built-in type's name that a header this file sees
   * declares too. cnx emits `ISR` under its own name, which then conflicts
   * with the header's (E0979), and the header's `cstring` silently replaces
   * cnx's (E0980): either way the file cannot say which one it names.
   */
  private checkBuiltinNotRedeclared(
    typeName: string,
    code: string,
    span: ISourceSpan,
  ): void {
    const header = this.context.symbolTable
      .getOverloadsByCName(typeName)
      .find(
        (symbol) =>
          symbol.sourceLanguage !== ESourceLanguage.Cnx &&
          this.context.program.seesSymbol(this.context.sourceFile, symbol),
      );
    if (header === undefined) return;
    this.errors.push({
      code,
      typeName,
      span,
      declaredAt: BindingSite.ofSymbol(header),
      message: `'${typeName}' is a built-in type of cnx, and ${DeclarationSite.display(header.sourceFile, header.span.line)} declares '${typeName}' too`,
      helpText: `A file that sees both cannot say which one it means. Rename the header's '${typeName}', or use cnx's '${typeName}' only in files that do not include that header.`,
    });
  }

  /** E0936: a register type anywhere but the type of a one-address instance */
  addNotInstanceError(typeName: string, span: ISourceSpan): void {
    this.errors.push({
      code: "E0936",
      typeName,
      span,
      aboutItsPosition: true,
      message: `'${typeName}' is a register type; a register type only declares a fixed-address instance (ADR-072)`,
      helpText:
        "Declare an instance at file or scope level with one address, `GpioPort GPIO1(0x401B8000);`. A register as a variable, array element, struct field, register member, return value or cast is a data register (ADR-072 Part 4), which is not supported yet.",
    });
  }

  private _push(
    code: string,
    typeName: string,
    span: ISourceSpan,
    message: string,
    subject: Pick<IUndeclaredTypeError, "declaredAt" | "aboutItsPosition">,
  ): void {
    this.errors.push({ code, typeName, span, message, ...subject });
  }
}

export default UndeclaredTypeAnalyzer;
