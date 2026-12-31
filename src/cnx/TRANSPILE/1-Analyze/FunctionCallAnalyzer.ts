/**
 * Function Call Analyzer
 * Reports where a call may not reach its function (ADR-030): E0422 for a call
 * above the definition, E0423 for a call that leads back to its own function.
 *
 * Which cnx function a call names, and both of those facts about it, are
 * 1.4's (`IProgram.callAt`), settled once with the binder the C is written
 * from. This analyzer reports them, and decides only what is left: a call
 * that names no cnx function is a built-in's, a header's, or nothing's.
 */

import ChainText from "./helpers/ChainText";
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
import AdrProvenance from "../../instrumentation/AdrProvenance";
import DynamicAllocation from "./DynamicAllocation";
import StdlibFunctions from "./StdlibFunctions";
import CalleeNameResolver from "./helpers/CalleeNameResolver";
import IncludeDirective from "./helpers/IncludeDirective";
import WrittenBinding from "../../utils/WrittenBinding";
import type IAnalysisContext from "./types/IAnalysisContext";
import type TSymbol from "../../types/symbols/TSymbol";
import type IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import type ICallSite from "../../types/ICallSite";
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
 * #1991: walks 1.2's syntax, not the parse tree, in source order. Which cnx
 * function a call names, and whether it is defined where the call may reach
 * it (ADR-030), is 1.4's answer for the call's position. A callable variable
 * (ADR-040) is bound where it is called, not collected here (#2005).
 */
class FunctionCallWalk {
  constructor(private readonly analyzer: FunctionCallAnalyzer) {}

  declaration(declaration: TMemberDeclaration, scope: string): void {
    for (const part of DeclarationParts.of(declaration)) this.part(part, scope);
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
    const view = ExpressionShape.callView(expr);
    if (view === null) return;
    const baseName = CalleeNameResolver.baseName(view.primary);
    if (!baseName) return;
    if (this.analyzer.callsCallableValue(expr)) return;
    if (this.analyzer.rejectsVariable(expr)) return;
    if (this.analyzer.callsMemberOfValue(expr)) return;
    const target = CalleeNameResolver.resolveCallTarget(
      view.ops,
      baseName,
      scope,
      (name) => this.analyzer.isScope(name),
      (scopePath, name) => this.analyzer.memberOf(scopePath, name),
    );
    if (!target.foundCall) return;
    this.analyzer.checkFunctionCall(
      target.resolvedName,
      target.writtenName,
      expr.span,
      target.isGlobalCall,
    );
  }
}

/**
 * Reports the calls of one file that reach no definition, or their own
 * function
 */
class FunctionCallAnalyzer {
  private errors: IFunctionCallError[] = [];

  /** Known scopes (for Scope.member -> Scope_member resolution) */
  private knownScopes: Set<string> = new Set();

  /** Included headers (for stdlib function lookup) */
  private includedHeaders: Set<string> = new Set();

  /** #1456: the 2.1 context is the one channel to the symbol table (#1659). */
  public constructor(private readonly context: IAnalysisContext) {}

  /**
   * Analyze a parsed program for function call errors
   * @param tree The parsed program AST
   * @param program 1.2's syntax for the same file
   * @returns Array of function call errors
   */
  public analyze(program: IProgramSyntax): IFunctionCallError[] {
    this.errors = [];
    this.knownScopes = new Set();
    this.includedHeaders = new Set();

    // First pass: collect scope names and includes
    this.collectScopes(program);
    this.collectIncludes(program);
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
   * The symbol 3-Declare made for `name` in `scope` ("" for file scope), so a
   * site reads its `fullyQualifiedCName` instead of encoding one (#2116).
   */
  public memberOf(scope: string, name: string): TSymbol | undefined {
    return this.context.program.memberOf(
      this.context.sourceFile,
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
   * Whether the call is of a member of a value, `motor.get()` where `motor`
   * is a local, a parameter or a variable. A value hides a scope of its name
   * (ADR-057), so the call names no function, and what a value's members are
   * is the member rules' to say (ADR-058).
   */
  public callsMemberOfValue(
    expr: Extract<TExpression, { kind: "postfix" }>,
  ): boolean {
    const written = WrittenBinding.ofExpression(expr, this.context);
    const binding = written?.binding ?? null;
    return (
      (binding?.kind === "local" || binding?.kind === "variable") &&
      written?.ops[0]?.kind === "member"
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
   * Check if a function name is a known scope
   */
  public isScope(name: string): boolean {
    return this.knownScopes.has(name);
  }

  /**
   * Check if a function call is valid (function is defined or external)
   * @param name The function name being called
   * @param writtenName The callee as the author wrote it, for the diagnostic
   * @param span Where the call is written
   * @param isGlobalCall Whether the call used global. prefix
   */
  public checkFunctionCall(
    name: string | null,
    writtenName: string,
    span: ISourceSpan,
    isGlobalCall: boolean = false,
  ): void {
    // ADR-030: 1.4 settled every call that reaches a cnx function, once, with
    // the binder the C is written from. Asked first, so the function a
    // diagnostic is about and the function the C calls are one (#2909).
    const settled = this.context.program.callAt(this.context.sourceFile, span);
    if (settled !== null) {
      this.checkSettledCall(settled, name, writtenName, span, isGlobalCall);
      return;
    }

    if (name === null) {
      this.reportUndefined(name, writtenName, span, isGlobalCall, null);
      return;
    }

    // A cnx function was settled above, and a built-in is cnx's own.
    if (CNX_BUILTINS.has(name)) {
      return;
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

    if (this.isHeaderFunction(name)) {
      return; // OK - a C/C++ function of a header this file sees
    }

    this.reportUndefined(name, writtenName, span, isGlobalCall, null);
  }

  /**
   * A call to a cnx function, as 1.4 settled it (`ICallSite`): E0423 where it
   * leads back to the function it is written in, E0422 where the callee is
   * defined below it and is no function of the scope the call is written in.
   */
  private checkSettledCall(
    call: ICallSite,
    name: string | null,
    writtenName: string,
    span: ISourceSpan,
    isGlobalCall: boolean,
  ): void {
    const cName = call.callee.fullyQualifiedCName;
    if (call.cycle !== null) {
      this.errors.push({
        code: "E0423",
        functionName: cName,
        span,
        declaredAt: BindingSite.ofSymbol(call.callee),
        message: `recursive call to '${writtenName}' is forbidden${FunctionCallAnalyzer.chainText(call.cycle)} (MISRA C:2012 Rule 17.2)`,
      });
      return;
    }
    if (call.beforeDefinition) {
      this.reportUndefined(cName, writtenName, span, isGlobalCall, call.callee);
      return;
    }
    // #1241: a bare name the enclosing scope resolved -- ADR-057's rule firing
    // at a position. A spelling that states its scope is the C name already.
    if (name !== cName && call.callee.scopePath !== "") {
      AdrProvenance.record(
        "057",
        span.line,
        "binds-scope",
        BindingSite.ofSymbol(call.callee),
      );
    }
  }

  /**
   * How a recursive call leads back to its function, for the diagnostic: the
   * functions after the callee, as the author names them (#2116). Nothing for
   * a function that calls itself.
   */
  private static chainText(cycle: ReadonlyArray<IFunctionSymbol>): string {
    if (cycle.length < 2) return "";
    return `: ${ChainText.of(
      cycle.map((fn) => fn.cnxScopedName),
      "calls",
    )}`;
  }

  /**
   * E0422 for a call that reaches no definition. `callee` is the cnx function
   * 1.4 settled the call to, defined below the call or in a later part of its
   * scope; null where the call names no cnx function. `name` is null for a
   * scope member 3-Declare never declared: no C name exists to look anything
   * up by.
   */
  private reportUndefined(
    name: string | null,
    writtenName: string,
    span: ISourceSpan,
    isGlobalCall: boolean,
    callee: IFunctionSymbol | null,
  ): void {
    // A cnx function is the author's own, whatever C library function shares
    // its name: including that library's header would declare the name twice.
    const header =
      name === null || callee !== null ? null : this.findStdlibHeader(name);
    const message = this.buildUndefinedFunctionMessage(
      name ?? writtenName,
      writtenName,
      header,
      callee === null &&
        (isGlobalCall ||
          (name !== null && this.namesOtherFilesHeaderFunction(name))),
    );

    this.errors.push({
      code: "E0422",
      functionName: name ?? writtenName,
      span,
      // a cnx function the call cannot reach, or a name nothing declares
      ...(callee === null
        ? { aboutItsPosition: true }
        : { declaredAt: BindingSite.ofSymbol(callee) }),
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
   * Whether a header this file sees declares the function, by its C name. A
   * cnx function is no answer here: 1.4 settled every call that names one
   * (`IProgram.callAt`), so a call that reaches this far names none, whatever
   * cnx function has the name elsewhere (ADR-057, #2909).
   */
  private isHeaderFunction(name: string): boolean {
    const declared = this.context.symbolTable
      .getOverloadsByCName(name)
      .some(
        (sym) =>
          sym.kind === "function" &&
          sym.sourceLanguage !== ESourceLanguage.Cnx &&
          this.context.program.seesSymbol(this.context.sourceFile, sym),
      );
    // Issue #985 recovery: a function-like MACRO recovered by translation-unit
    // preprocessing (e.g. FreeRTOS pdMS_TO_TICKS). Recovered functions are
    // registered as full symbols (found above by C name); macros have no
    // declaration to parse, so only their name is known. #1881: and only a
    // header this file includes itself defines one it may call.
    return (
      declared ||
      this.context.program.seesHeaderMacro(this.context.sourceFile, name)
    );
  }

  /**
   * #1881: whether a C/C++ header in the run declares this function, though
   * none this file includes itself does. No reordering defines such a call, so
   * it is worded as a missing include, not as a call before definition.
   */
  private namesOtherFilesHeaderFunction(cName: string): boolean {
    return this.context.symbolTable
      .getOverloadsByCName(cName)
      .some(
        (sym) =>
          sym.kind === "function" && sym.sourceLanguage !== ESourceLanguage.Cnx,
      );
  }
}

export default FunctionCallAnalyzer;
