/**
 * Function Call Analyzer
 * Enforces define-before-use for functions (ADR-030)
 *
 * cnx requires functions to be defined before they can be called.
 * This catches errors at cnx compile time rather than deferring to
 * the C compiler or runtime.
 */

import type ISourceSpan from "../../types/ISourceSpan";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TExpression from "../../types/syntax/TExpression";
import type TMemberDeclaration from "../../types/syntax/TMemberDeclaration";
import type TSyntaxPart from "../../types/syntax/TSyntaxPart";
import DeclarationParts from "../../utils/DeclarationParts";
import ExpressionNodes from "../../utils/ExpressionNodes";
import ExpressionShape from "../../utils/ExpressionShape";
import type TType from "../../types/TType";
import TTypeUtils from "../../utils/TTypeUtils";
import IFunctionCallError from "./types/IFunctionCallError";
import BindingSite from "../../utils/BindingSite";
import type ISourceSite from "../../types/ISourceSite";
import AdrProvenance from "../../instrumentation/AdrProvenance";
import DynamicAllocation from "./DynamicAllocation";
import StdlibFunctions from "./StdlibFunctions";
import CalleeNameResolver from "./helpers/CalleeNameResolver";
import IncludeDirective from "./helpers/IncludeDirective";
import WrittenBinding from "./helpers/WrittenBinding";
import type IAnalysisContext from "./types/IAnalysisContext";
import type TSymbol from "../../types/symbols/TSymbol";
import invariant from "../../utils/invariant";
import ESourceLanguage from "../../utils/types/ESourceLanguage";
import CCallee from "./helpers/CCallee";
import CPointerParameter from "../../utils/CPointerParameter";
import type TValueBinding from "../../types/TValueBinding";
import ISR_TYPE_NAME from "../../utils/constants/ISR_TYPE_NAME";

/**
 * cnx built-in functions
 * These are compiler intrinsics that don't need to be defined by the user
 */
const CNX_BUILTINS: Set<string> = new Set(StdlibFunctions.builtinNames());

/**
 * #1991: walks 1.2's syntax, not the parse tree, in source order -- a function
 * is defined from its own declaration onward (ADR-030), so each call is
 * checked against only what precedes it. A callable variable (ADR-040) is
 * bound where it is called, not collected here (#2005).
 */
class FunctionCallWalk {
  constructor(private readonly analyzer: FunctionCallAnalyzer) {}

  declaration(declaration: TMemberDeclaration, scope: string): void {
    if (declaration.kind === "function") {
      this.function(declaration, scope);
      return;
    }
    for (const part of DeclarationParts.of(declaration)) this.part(part, scope);
  }

  private function(
    fn: Extract<TMemberDeclaration, { kind: "function" }>,
    scope: string,
  ): void {
    const symbol = this.analyzer.memberOf(scope, fn.name);
    invariant(
      symbol !== undefined,
      "3-Declare declares every function defined",
    );
    const fullName = symbol.fullyQualifiedCName;
    this.analyzer.enterFunction(fullName);
    this.analyzer.defineFunction(fullName);
    // Its signature, then its body's statements, as `DeclarationParts` walks
    // them (#2726 review: the walk was copied here)
    for (const part of DeclarationParts.of(fn)) this.part(part, scope);
    this.analyzer.exitFunction();
  }

  private part(part: TSyntaxPart, scope: string): void {
    for (const node of ExpressionNodes.of(part)) {
      if (node.kind === "postfix") this.call(node, scope);
    }
  }

  private call(
    expr: Extract<TExpression, { kind: "postfix" }>,
    scope: string,
  ): void {
    const baseName = CalleeNameResolver.baseName(expr.primary);
    if (!baseName) return;
    if (this.analyzer.callsCallableValue(expr)) return;
    if (this.analyzer.rejectsVariable(expr)) return;
    const target = CalleeNameResolver.resolveCallTarget(
      expr.ops,
      baseName,
      scope,
      (name) => this.analyzer.isScope(name),
      {
        memberOf: (scopePath: string, name: string) =>
          this.analyzer.memberOf(scopePath, name),
      },
    );
    if (!target.foundCall) return;
    this.analyzer.checkFunctionCall(
      target.resolvedName,
      target.writtenName,
      expr.span,
      scope,
      target.isGlobalCall,
    );
  }
}

/**
 * Analyzes cnx AST for function calls before definition
 */
class FunctionCallAnalyzer {
  private errors: IFunctionCallError[] = [];

  /** Functions that have been defined (in order of appearance) */
  private definedFunctions: Set<string> = new Set();

  /** All functions that will be defined in this file (for distinguishing local vs cross-file) */
  private allLocalFunctions: Set<string> = new Set();

  /** Known scopes (for Scope.member -> Scope_member resolution) */
  private knownScopes: Set<string> = new Set();

  /** Included headers (for stdlib function lookup) */
  private includedHeaders: Set<string> = new Set();

  /** Current function being defined (for self-recursion detection) */
  private currentFunctionName: string | null = null;

  /** #1456: the 2.1 context is the one channel to the symbol table (#1659). */
  public constructor(private readonly context: IAnalysisContext) {}

  /** #1402: where the function a bare call resolved to is declared */
  private declarationOf(cName: string): ISourceSite | undefined {
    return BindingSite.ofCName(cName, this.context);
  }

  /**
   * Analyze a parsed program for function call errors
   * @param tree The parsed program AST
   * @param program 1.2's syntax for the same file
   * @returns Array of function call errors
   */
  public analyze(program: IProgramSyntax): IFunctionCallError[] {
    this.errors = [];
    this.definedFunctions = new Set();
    this.allLocalFunctions = new Set();
    this.knownScopes = new Set();
    this.includedHeaders = new Set();
    this.currentFunctionName = null;

    // First pass: collect scope names, includes, and all local functions
    this.collectScopes(program);
    this.collectIncludes(program);
    this.collectAllLocalFunctions(program);
    const walk = new FunctionCallWalk(this);
    for (const member of program.members) {
      walk.declaration(member.declaration, member.scope ?? "");
    }
    return this.errors;
  }

  /**
   * Collect scope names for member function resolution
   */
  private collectScopes(program: IProgramSyntax): void {
    for (const member of program.declarations) {
      if (member.declaration.kind === "scope") {
        this.knownScopes.add(member.declaration.name);
      }
    }
  }

  /**
   * Collect included headers for stdlib function lookup
   */
  private collectIncludes(program: IProgramSyntax): void {
    // #1322: one parse, shared with ADR-010's own rules. The spelling that
    // stood here matched the two delimiters independently, so `<foo.h"` read
    // as an include.
    for (const path of IncludeDirective.pathsIn(program)) {
      this.includedHeaders.add(path);
    }
  }

  /**
   * Check if a function is from an included standard library header
   */
  private isStdlibFunction(name: string): boolean {
    const header = StdlibFunctions.header(name);
    return header !== null && this.includedHeaders.has(header);
  }

  /**
   * Issue #787: Find which header a stdlib function belongs to (if any).
   * Returns the header name if found, or null if not a known stdlib function.
   * Checks ALL stdlib functions, not just from included headers.
   */
  private findStdlibHeader(name: string): string | null {
    return StdlibFunctions.header(name);
  }

  /**
   * What path a scope NAME has, from the 2.1 context's program. Falling back
   * to the bare name is what the program does for a name it has not seen.
   */
  private scopePathOf(scopeName: string): string {
    return this.context.program.scopePathOf(scopeName);
  }

  /**
   * Issue #786: Pre-collect all function names defined in this file.
   * Used to distinguish between local functions (subject to define-before-use)
   * and cross-file functions from includes (allowed without local definition).
   *
   * Scope members are keyed by their transpiled C name. #1472: the set that
   * preceded this one walked `tree.declaration()` alone and silently omitted
   * every scope member.
   */
  private collectAllLocalFunctions(program: IProgramSyntax): void {
    for (const { declaration, scope } of program.members) {
      if (declaration.kind !== "function") continue;
      const symbol = this.memberOf(scope ?? "", declaration.name);
      invariant(
        symbol !== undefined,
        "3-Declare declares every function defined",
      );
      this.allLocalFunctions.add(symbol.fullyQualifiedCName);
    }
  }

  /**
   * The symbol 3-Declare made for `name` in `scope` ("" for file scope), so a
   * site reads its `fullyQualifiedCName` instead of encoding one (#2116).
   */
  public memberOf(scope: string, name: string): TSymbol | undefined {
    return this.context.program.memberOf(
      scope === "" ? "" : this.scopePathOf(scope),
      name,
    );
  }

  /**
   * ADR-040: whether `expr` calls a value -- a local, parameter, global or
   * scope member of a callable type. The callee is bound where the call is
   * written (ADR-057), so a callable declared in another function names
   * nothing here (#2005), and `this.cb()` or `global.S.cb()` binds the member
   * (#1275).
   */
  public callsCallableValue(
    expr: Extract<TExpression, { kind: "postfix" }>,
  ): boolean {
    const written = WrittenBinding.ofExpression(expr, this.context);
    const binding = written?.binding;
    if (binding?.kind === "foreign") {
      const call = CCallee.foreignCall(expr, this.context);
      return (
        call !== null &&
        CCallee.functionPointerType(call.type, this.context) !== null
      );
    }
    if (written?.ops[0]?.kind !== "call") return false;
    if (binding?.kind === "local") {
      return (
        binding.declaration.arrayDimensions.length === 0 &&
        this.isCallableType(binding.declaration.type)
      );
    }
    return (
      binding?.kind === "variable" &&
      !binding.symbol.isArray &&
      this.isCallableType(binding.symbol.type)
    );
  }

  /**
   * E0422 where the call's name binds to a variable, of a type that cannot be
   * called: the caller asked `callsCallableValue` first. A function of that
   * name is another declaration, which the variable hides (ADR-057, #2426).
   */
  public rejectsVariable(
    expr: Extract<TExpression, { kind: "postfix" }>,
  ): boolean {
    const written = WrittenBinding.ofExpression(expr, this.context);
    const binding = written?.binding ?? null;
    if (
      (binding?.kind !== "local" && binding?.kind !== "variable") ||
      written?.ops[0]?.kind !== "call"
    ) {
      return false;
    }
    const callAt = expr.ops.findIndex((op) => op.kind === "call");
    const calledAs = ExpressionShape.writtenThrough(expr, callAt);
    this.errors.push({
      code: "E0422",
      functionName: calledAs,
      span: expr.span,
      declaredAt: BindingSite.of(binding, this.context),
      ...this.notCalled(calledAs, binding),
    });
    return true;
  }

  /**
   * What E0422 says of a called variable. C calls one of a C function type,
   * which a parameter may have, or of a pointer to such a type; cnx calls a
   * C function only by a typedef that spells the pointer, `R (*)(...)`. C++
   * calls more: an alias of either, a class with an `operator()`, a
   * `std::function`. cnx calls no variable of a type a C++ header declares, a
   * typedef that spells the pointer among them, so none is offered.
   */
  private notCalled(
    calledAs: string,
    binding: Extract<TValueBinding, { kind: "local" | "variable" }>,
  ): Pick<IFunctionCallError, "message" | "helpText"> {
    const declared =
      binding.kind === "local" ? binding.declaration : binding.symbol;
    const type = declared.type;
    const isArray = (declared.arrayDimensions ?? []).length > 0;
    if (isArray || !("name" in type)) {
      return { message: `'${calledAs}' names a variable, not a function` };
    }
    if (this.isCppType(type)) {
      return {
        message: `'${calledAs}' has the C++ type ${type.name}, and cnx calls no variable of such a type`,
        helpText: `Write a function in the C++ header that takes the value and calls it, and call that function. A parameter that takes a cnx function can have a cnx function's name as its callback type (ADR-029).`,
      };
    }
    const symbols = this.context.symbolTable;
    const isFunction = [type.name, `${type.name}*`].some((spelled) =>
      CPointerParameter.isFunctionPointer(spelled, symbols),
    );
    return isFunction
      ? {
          message: `'${calledAs}' has the C type ${type.name}, and cnx calls no value of that type`,
          helpText: `Give it a C typedef that spells a pointer to the function, such as \`typedef uint32_t (*callback_t)(uint32_t value);\`, or a cnx function's name as its callback type (ADR-029).`,
        }
      : { message: `'${calledAs}' names a variable, not a function` };
  }

  /**
   * Whether the type is one of C++: a name a C++ header declares, `Callable`
   * or `radio::Callable`, or a template's in a C++ run, `Slot<u32>`. 1.3
   * records no template, so whether a header declares it is not known. Of a
   * typedef of a pointer to a function, `typedef uint32_t
   * (*step_t)(uint32_t);`, it records only that it is a pointer's.
   */
  private isCppType(type: Extract<TType, { name: string }>): boolean {
    const symbols = this.context.symbolTable;
    return (
      (type.kind === "external" && this.context.program.cppMode()) ||
      (symbols.getCSymbol(type.name) === undefined &&
        (symbols.getCppSymbol(type.name) !== undefined ||
          symbols.isPointerTypedef(type.name)))
    );
  }

  /**
   * ADR-040: a value of this type can be called -- an ISR, a callback type
   * (ADR-029) or a C function-pointer typedef. Read from the type 1.4 stored on
   * the declaration, which already says whether it is a callback (#1984).
   */
  private isCallableType(type: TType): boolean {
    if (TTypeUtils.isCallback(type)) return true;
    if (!("name" in type)) return false;
    return (
      type.name === ISR_TYPE_NAME || this.isCFunctionPointerTypedef(type.name)
    );
  }

  /**
   * Check if a type name is a C function pointer typedef.
   * Looks up the type in the symbol table and checks if it's a typedef
   * whose underlying type contains "(*)" indicating a function pointer.
   */
  public isCFunctionPointerTypedef(typeName: string): boolean {
    return this.context.symbolTable.isCFunctionPointerTypedef(typeName);
  }

  /**
   * Register a function as defined
   */
  public defineFunction(name: string): void {
    this.definedFunctions.add(name);
  }

  /**
   * Track entering a function definition (for self-recursion detection)
   */
  public enterFunction(name: string): void {
    this.currentFunctionName = name;
  }

  /**
   * Track exiting a function definition
   */
  public exitFunction(): void {
    this.currentFunctionName = null;
  }

  /**
   * Check if a function name is a known scope
   */
  public isScope(name: string): boolean {
    return this.knownScopes.has(name);
  }

  /**
   * Whether `name` resolves to something DEFINED IN cnx at this call site.
   *
   * This is the boundary ADR-003's diagnostic keys on. A name answering true
   * here is the author's own code and cannot have been imported from anywhere,
   * so the "importing ... from C/C++" message must never reach it.
   *
   * The branches are grouped rather than left inline so that claim is
   * STRUCTURAL. Spread through `checkFunctionCall` they were four returns among
   * seven, correct only while nobody inserted a check between them -- and the
   * regression this fixes came from a second analyzer asking the ADR-003
   * question with none of this context at all, so a cnx `pool_free` was told
   * it came from a header (#1306 review).
   */
  private resolvesToCnxDefinition(
    name: string,
    line: number,
    currentScopePath: string,
    isGlobalCall: boolean,
  ): boolean {
    if (this.definedFunctions.has(name)) {
      return true; // defined before use
    }
    if (CNX_BUILTINS.has(name)) {
      return true;
    }
    // ADR-057: an unqualified call to a member of the enclosing scope --
    // `helper()` for `this.helper()`. Skipped for `global.` calls, which
    // explicitly mean global scope.
    const qualifiedName = CalleeNameResolver.scopeQualifiedCandidate(
      name,
      currentScopePath,
      isGlobalCall,
      this.context.program,
    );
    if (qualifiedName !== null) {
      if (this.definedFunctions.has(qualifiedName)) {
        // #1241: the enclosing scope resolved a bare call -- ADR-057's rule
        // firing at a position. Recorded HERE, where the candidate is
        // CONFIRMED, not at `scopeQualifiedCandidate`, which only proposes one:
        // recording the proposal would credit a cell for a name that went on to
        // resolve somewhere else entirely.
        AdrProvenance.record(
          "057",
          line,
          "binds-scope",
          this.declarationOf(qualifiedName),
        );
        return true;
      }
    }

    return false;
  }

  /**
   * Check if a function call is valid (function is defined or external)
   * @param name The function name being called
   * @param writtenName The callee as the author wrote it, for the diagnostic
   * @param span Where the call is written
   * @param currentScopePath Path of the scope enclosing the call; `""` at file scope
   * @param isGlobalCall Whether the call used global. prefix
   */
  public checkFunctionCall(
    name: string | null,
    writtenName: string,
    span: ISourceSpan,
    currentScopePath: string,
    isGlobalCall: boolean = false,
  ): void {
    if (name === null) {
      this.reportUndefined(name, writtenName, span, isGlobalCall);
      return;
    }

    // Check for self-recursion (MISRA C:2012 Rule 17.2)
    if (this.currentFunctionName && name === this.currentFunctionName) {
      this.errors.push({
        code: "E0423",
        functionName: name,
        span,
        declaredAt: BindingSite.ofCName(name, this.context),
        message: `recursive call to '${writtenName}' is forbidden (MISRA C:2012 Rule 17.2)`,
      });
      return;
    }

    // Everything the author wrote themselves, in one group -- see the method.
    if (
      this.resolvesToCnxDefinition(
        name,
        span.line,
        currentScopePath,
        isGlobalCall,
      )
    ) {
      return; // OK - the author's own code
    }

    // ADR-003. THE place this is decided. Below this line the callee is a C or
    // C++ symbol or resolves to nothing at all, so "imported from C/C++" is
    // true by construction rather than by assumption -- which is what the
    // diagnostic's wording claims and what the previous site could not know.
    //
    // It also has to sit above `isStdlibFunction`, or `#include <stdlib.h>`
    // would resolve `malloc` and legalize the heap, and above the E0422 hint
    // below, which otherwise answers an unresolved `malloc` with "available
    // from stdlib.h -- add #include <stdlib.h>": the transpiler directing the
    // author to write the include it then rejects them for (#1306 review).
    if (DynamicAllocation.matches(name)) {
      this.errors.push({
        code: DynamicAllocation.CODE,
        functionName: name,
        span,
        message: DynamicAllocation.message(name),
        helpText: DynamicAllocation.helpText(name),
      });
      return;
    }

    // Check if function is from an included standard library header
    if (this.isStdlibFunction(name)) {
      return; // OK - standard library function
    }

    // Check if function is external (from symbol table)
    if (
      this.isExternalFunction(name, span.line, currentScopePath, isGlobalCall)
    ) {
      return; // OK - external C/C++ function
    }

    this.reportUndefined(name, writtenName, span, isGlobalCall);
  }

  /**
   * E0422 for a call nothing defines. `name` is null for a scope member
   * 3-Declare never declared: no C name exists to look anything up by.
   */
  private reportUndefined(
    name: string | null,
    writtenName: string,
    span: ISourceSpan,
    isGlobalCall: boolean,
  ): void {
    // Not defined - report error with optional hint
    // If the function is local (defined later in this file), it's a
    // define-before-use error regardless of global. prefix
    const isLocalFunction = name !== null && this.allLocalFunctions.has(name);
    // A function this file defines below the call is its own, whatever C
    // library function shares the name: including that library's header
    // would declare the name twice.
    const header =
      name === null || isLocalFunction ? null : this.findStdlibHeader(name);
    const message = this.buildUndefinedFunctionMessage(
      name ?? writtenName,
      writtenName,
      header,
      (isGlobalCall && !isLocalFunction) ||
        (name !== null && this.namesOtherFilesHeaderFunction(name)),
    );

    this.errors.push({
      code: "E0422",
      functionName: name ?? writtenName,
      span,
      // a function this file defines later, or one nothing declares
      ...(isLocalFunction
        ? { declaredAt: BindingSite.ofCName(name, this.context) }
        : { aboutItsPosition: true }),
      message,
    });
  }

  /**
   * Issue #985: Build error message for undefined function calls.
   * Adjusts hint based on whether the call used global. prefix.
   * A cnx error names the call as the author wrote it, never its C name (#2116).
   */
  private buildUndefinedFunctionMessage(
    name: string,
    writtenName: string,
    header: string | null,
    isGlobalCall: boolean,
  ): string {
    if (isGlobalCall && header) {
      return `'${name}' is not declared in any included header; add #include <${header}>`;
    }
    if (isGlobalCall) {
      return `'${name}' is not declared in any included header`;
    }
    let message = `function '${writtenName}' called before definition`;
    if (header) {
      // ADR-010: a C library function is declared by its header's include,
      // and `global.` (ADR-057) settles a name conflict, never an include
      message += `; hint: '${name}' is available from ${header} — add #include <${header}>`;
    }
    return message;
  }

  /**
   * Check if a function is defined externally (from included files)
   * This includes C/C++ headers AND cnx includes.
   *
   * Issue #786: Only considers a function "external" if it's NOT defined
   * in the current file. Functions defined locally are subject to
   * define-before-use checking, even if they exist in the SymbolTable.
   */
  private isExternalFunction(
    name: string,
    line: number,
    currentScopePath: string,
    isGlobalCall: boolean,
  ): boolean {
    // If the function is defined in this file, it's not external
    // (even if it's also in the SymbolTable from symbol collection)
    if (this.allLocalFunctions.has(name)) {
      return false;
    }

    // Looked up by C name, so a bare `helper` never matches `Test__helper`.
    // ADR-057: a bare call inside a scope may name a member of that scope
    // declared in an included file -- the same rule `resolvesToCnxDefinition`
    // applies to this file's members.
    const scoped = CalleeNameResolver.scopeQualifiedCandidate(
      name,
      currentScopePath,
      isGlobalCall,
      this.context.program,
    );
    if (scoped !== null) {
      // ADR-030: this file's own member, defined later, is not external (#786)
      if (this.allLocalFunctions.has(scoped)) {
        return false;
      }
      if (this.namesExternalFunction(scoped)) {
        AdrProvenance.record(
          "057",
          line,
          "binds-scope",
          this.declarationOf(scoped),
        );
        return true;
      }
    }
    if (this.namesExternalFunction(name)) {
      return true;
    }

    // Issue #985 recovery: a function-like MACRO recovered by translation-unit
    // preprocessing (e.g. FreeRTOS pdMS_TO_TICKS). Recovered functions are
    // registered as full symbols (found above by C name); macros have no
    // declaration to parse, so only their name is known. #1881: and only a
    // header this file includes itself defines one it may call.
    if (this.context.program.seesHeaderMacro(this.context.sourceFile, name)) {
      return true;
    }

    return false;
  }

  /**
   * Whether the run-wide table holds a function with this C name. That table
   * holds C/C++ headers' functions, included .cnx files', and also this file's
   * own and its includer's: callers rule out this file's own first (#786), and
   * whether an includer's member is reachable is #1865. #1881: a header's
   * function counts only where its header is included itself.
   */
  private namesExternalFunction(cName: string): boolean {
    return this.context.symbolTable
      .getOverloadsByCName(cName)
      .some(
        (sym) =>
          sym.kind === "function" &&
          this.context.program.seesForeignSymbol(this.context.sourceFile, sym),
      );
  }

  /**
   * #1881: whether a C/C++ header in the run declares this function, though
   * none this file includes itself does. No reordering defines such a call, so
   * it is worded as a missing include, not as a call before definition.
   */
  private namesOtherFilesHeaderFunction(cName: string): boolean {
    if (this.allLocalFunctions.has(cName)) {
      return false;
    }
    return this.context.symbolTable
      .getOverloadsByCName(cName)
      .some(
        (sym) =>
          sym.kind === "function" && sym.sourceLanguage !== ESourceLanguage.Cnx,
      );
  }
}

export default FunctionCallAnalyzer;
