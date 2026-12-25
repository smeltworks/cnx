/**
 * Which cnx function a spelling denotes.
 *
 * #1322. Three questions in pass 2.1 end at the program's symbol for one
 * function: "what does this call target?" (E0900's callee, E0708's), "which
 * function is this VALUE?" (a function placed into a callback-typed slot,
 * ADR-029) and "which function does this TYPE name?" (the slot itself, whose
 * declared type is a function under ADR-029's function-as-type rule). All
 * three start from the same spellings -- `f`, `this.f`, `global.f`,
 * `Scope.f` -- and `CalleeNameResolver` owns turning a spelling into a
 * candidate name. What this class owns is the LOOKUP: which candidates are
 * tried, in which order, against the program.
 *
 * ## The order is the decision
 *
 * ADR-057: a bare `f` is the local or the variable `f` where one is visible,
 * which the program's binder answers (`WrittenBinding`), so it names no
 * function there: `fill(mut u32 name)` beside a function `name` writes its
 * parameter. Otherwise, inside a scope, it means the scope's own `f` when one
 * exists, and the global `f` otherwise -- codegen emits `S__f()` for a bare
 * `f()` inside `S` whichever of the two is declared. Before this class, two
 * analyzers held that order independently and one held it backwards: the
 * ADR-070 check asked "is the GLOBAL `f` non-void?" first and fell back to the
 * scope's, so with a global `u8 f()` beside a scope's `void f()` it rejected
 * a bare `f();` that codegen lowered to the void call. `candidates` is now the
 * one place the order is written, and every lookup walks it.
 */

import type IProgram from "../../../types/IProgram";
import IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type TExpression from "../../../types/syntax/TExpression";
import type TExpressionOf from "../../../types/syntax/TExpressionOf";
import OperandTyper from "../../../utils/OperandTyper";
import ExpressionShape from "../../../utils/ExpressionShape";
import TypeText from "../../../utils/TypeText";
import CalleeNameResolver from "./CalleeNameResolver";
import CCallee from "./CCallee";
import ScopeCandidates from "./ScopeCandidates";
import BoundDeclaration from "./BoundDeclaration";
import WrittenBinding from "./WrittenBinding";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IChainCall from "../types/IChainCall";

class FunctionReference {
  /**
   * The C names a resolved spelling may denote, most specific first: the
   * enclosing scope's member (ADR-057), then the name as resolved. A
   * `global.`-qualified or already-qualified name has one candidate.
   */
  static candidates(
    resolvedName: string,
    scopePath: string,
    isGlobalCall: boolean,
    program: Pick<IProgram, "memberOf">,
  ): string[] {
    // `scopeQualifiedCandidate` already returns null for a `global.` call, so
    // the root passed here is null: the search order is what differs, and it is
    // decided in one place.
    const scoped = CalleeNameResolver.scopeQualifiedCandidate(
      resolvedName,
      scopePath,
      isGlobalCall,
      program,
    );
    return ScopeCandidates.forRoot(null, scoped, [resolvedName]);
  }

  /**
   * The candidates for a TYPE spelling as written in a declaration:
   * `onDown`, `this.handler`, `global.onDown`, `S.handler`, or the C name a
   * struct field's type is recorded under. An array spelling names its
   * element type.
   */
  static candidatesForTypeText(
    typeText: string,
    scopePath: string,
    sourceFile: string,
    program: Pick<IProgram, "memberOf" | "qualifiedTypeName">,
  ): string[] {
    const text = TypeText.withoutDimensions(typeText);
    if (text.startsWith("this.")) {
      const member =
        scopePath === ""
          ? undefined
          : program.memberOf(scopePath, text.slice("this.".length));
      return member === undefined ? [] : [member.fullyQualifiedCName];
    }
    if (text.startsWith("global.")) {
      return [text.slice("global.".length)];
    }
    if (text.includes(".")) {
      // #2116: 1.3 spelled every written `Scope.T` / `Ns.T` once
      return [program.qualifiedTypeName(sourceFile, text)];
    }
    return FunctionReference.candidates(text, scopePath, false, program);
  }

  /**
   * The function a call chain targets, or null: a foreign function, a call
   * through a value (`p.handler(5)`, or `cb(5)` where a function has the
   * parameter's name too), or a name the program does not declare.
   */
  static ofCallChain(
    chain: TExpression,
    scopePath: string,
    context: IAnalysisContext,
  ): IFunctionSymbol | null {
    const resolved = CalleeNameResolver.resolveDetailed(
      chain,
      scopePath,
      (name) => context.symbols.knownScopes.has(name),
      context.program,
    );
    if (resolved === null) return null;
    const named = FunctionReference.lookup(
      FunctionReference.candidates(
        resolved.name,
        scopePath,
        resolved.isGlobalCall,
        context.program,
      ),
      context,
    );
    // The binder is asked only once a function was found
    return named === null || WrittenBinding.reachesValue(chain, context)
      ? null
      : named;
  }

  /**
   * The function a call reaches: one named (`f(...)`, `S.f(...)`), or the
   * function type of the callback it calls through (`h.onPoke(...)`,
   * `cb(...)`), whose parameters ADR-029 makes those of the named function.
   */
  static ofCall(
    chain: TExpressionOf<"postfix">,
    scopePath: string,
    context: IAnalysisContext,
    callAt: number = chain.ops.findIndex((op) => op.kind === "call"),
  ): IFunctionSymbol | null {
    return (
      FunctionReference.resolveAt(chain, scopePath, context, callAt)?.callee ??
      null
    );
  }

  /**
   * Each call in `chain`, the function it reaches, and how a diagnostic names
   * that function: its own name when the chain names it (`S.f(...)`), else
   * the chain as written before the call (`h.cb`, `make().op`), not the
   * callback's type (#2473)
   */
  static callsIn(
    chain: TExpressionOf<"postfix">,
    scopePath: string,
    context: IAnalysisContext,
  ): IChainCall[] {
    return chain.ops.flatMap((op, callAt) => {
      if (op.kind !== "call") return [];
      const resolved = FunctionReference.resolveAt(
        chain,
        scopePath,
        context,
        callAt,
      );
      return [
        {
          callAt,
          call: op,
          callee: resolved?.callee ?? null,
          named: resolved?.named === true,
          calledAs:
            resolved?.named === true
              ? resolved.callee.name
              : ExpressionShape.writtenThrough(chain, callAt),
          cCallee: CCallee.ofCallAt(chain, callAt, context),
        },
      ];
    });
  }

  /** The function the call at `callAt` reaches, and whether the chain names it */
  private static resolveAt(
    chain: TExpressionOf<"postfix">,
    scopePath: string,
    context: IAnalysisContext,
    callAt: number,
  ): { callee: IFunctionSymbol; named: boolean } | null {
    if (callAt < 0) return null;
    // Only the chain's first call is named; a later one calls what the chain
    // before it gives (`make().op(...)`)
    if (callAt === chain.ops.findIndex((op) => op.kind === "call")) {
      const named = FunctionReference.ofCallChain(chain, scopePath, context);
      if (named !== null) return { callee: named, named: true };
    }
    const target: TExpression =
      callAt === 0
        ? chain.primary
        : { ...chain, ops: chain.ops.slice(0, callAt) };
    const typeName = OperandTyper.typeOf(target, context)?.typeName;
    if (typeName === undefined || typeName === null) return null;
    // A header's function is typed by its own name, which is no cnx type:
    // `global.take` is not the `take` of the scope it is called in
    const binding = WrittenBinding.ofExpression(target, context)?.binding;
    if (binding?.kind === "foreign" && binding.name === typeName) return null;
    const callee = FunctionReference.ofTypeText(typeName, scopePath, context);
    return callee === null ? null : { callee, named: false };
  }

  /**
   * The function an expression NAMES without calling it -- `onUp`,
   * `this.handler`, `global.onUp`, `S.handler` -- or null for anything else:
   * a value, one that has a function's name included, a call, a subscript, an
   * expression.
   */
  static ofValue(
    expression: TExpression,
    scopePath: string,
    context: IAnalysisContext,
  ): IFunctionSymbol | null {
    const primary =
      expression.kind === "postfix" ? expression.primary : expression;
    const ops = expression.kind === "postfix" ? expression.ops : [];
    if (ops.some((op) => op.kind !== "member")) return null;
    const base = CalleeNameResolver.baseName(primary);
    if (base === null) return null;
    let name = base;
    for (const op of ops) {
      const next = CalleeNameResolver.resolveMemberAccess(
        name,
        op.kind === "member" ? op.name : "",
        scopePath,
        (name) => context.symbols.knownScopes.has(name),
        context.program,
      );
      if (next === null || next.resolvedName === null) return null;
      name = next.resolvedName;
    }
    if (name === "this" || name === "global") return null;
    const candidates = FunctionReference.candidates(
      name,
      scopePath,
      base === "global",
      context.program,
    );
    const named = FunctionReference.lookup(candidates, context);
    if (named === null) return null;
    const binding =
      WrittenBinding.ofExpression(expression, context)?.binding ?? null;
    if (BoundDeclaration.of(binding) !== null) return null;
    // A type binds no value, and the enclosing scope's still hides a file's
    // function of its name: `Mode.ON`
    return binding === null && named.fullyQualifiedCName !== candidates[0]
      ? null
      : named;
  }

  /** The function a declared TYPE names, or null when the type is not one. */
  static ofTypeText(
    typeText: string,
    scopePath: string,
    context: IAnalysisContext,
  ): IFunctionSymbol | null {
    return FunctionReference.lookup(
      FunctionReference.candidatesForTypeText(
        typeText,
        scopePath,
        context.sourceFile,
        context.program,
      ),
      context,
    );
  }

  /** The symbol's C name -- the identity ADR-029's nominal rule compares. */
  static cNameOf(symbol: IFunctionSymbol): string {
    return symbol.fullyQualifiedCName;
  }

  private static lookup(
    candidates: readonly string[],
    context: IAnalysisContext,
  ): IFunctionSymbol | null {
    const program = context.program;
    for (const cName of candidates) {
      const symbol = program.symbolByCName(cName);
      if (symbol?.kind === "function") return symbol;
    }
    return null;
  }
}

export default FunctionReference;
