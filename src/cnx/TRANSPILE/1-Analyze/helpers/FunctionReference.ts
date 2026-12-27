/**
 * Which cnx function an expression reaches: the one each call of a chain
 * calls, the one a name is without a call, and the ones a written type may
 * name (ADR-029 makes a function a type).
 *
 * No answer about an expression looks its spelling up by C name. A local, a
 * parameter, a member or a global hides a function of its name (ADR-057), so
 * what a name is has one answer, the binder's (`WrittenBinding`), and which
 * function a call reaches has one too: the typer's step, which 2.2 writes the
 * call's arguments for. Looked up by name, a variable was taken for the
 * function that shares its name, and a callback called through it was judged
 * as that function.
 */

import type IOperandType from "../../../types/IOperandType";
import type IProgram from "../../../types/IProgram";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type TExpression from "../../../types/syntax/TExpression";
import type TExpressionOf from "../../../types/syntax/TExpressionOf";
import CallParameter from "../../../utils/CallParameter";
import VisibleMembers from "../../../utils/VisibleMembers";
import ExpressionShape from "../../../utils/ExpressionShape";
import TypeText from "../../../utils/TypeText";
import invariant from "../../../utils/invariant";
import CalleeNameResolver from "./CalleeNameResolver";
import CCallee from "./CCallee";
import ScopeCandidates from "./ScopeCandidates";
import WrittenBinding from "./WrittenBinding";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IChainCall from "../types/IChainCall";

class FunctionReference {
  /**
   * The C names a TYPE spelling as written in a declaration may denote, most
   * specific first (ADR-057: the enclosing scope's member, then the name as
   * written): `onDown`, `this.handler`, `global.onDown`, `S.handler`, or the C
   * name a struct field's type is recorded under. An array spelling names its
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
          : program.memberOf(sourceFile, scopePath, text.slice("this.".length));
      return member === undefined ? [] : [member.fullyQualifiedCName];
    }
    if (text.startsWith("global.")) {
      return [text.slice("global.".length)];
    }
    if (text.includes(".")) {
      // #2116: 1.3 spelled every written `Scope.T` / `Ns.T` once
      return [program.qualifiedTypeName(sourceFile, text)];
    }
    return ScopeCandidates.forRoot(
      null,
      CalleeNameResolver.scopeQualifiedCandidate(
        text,
        scopePath,
        false,
        VisibleMembers.of({ program, sourceFile }),
      ),
      [text],
    );
  }

  /**
   * The function the call at `callAt` reaches: one named (`f(...)`,
   * `S.f(...)`), or the function type of the callback it calls through
   * (`h.onPoke(...)`, `cb(...)`), whose parameters ADR-029 makes those of the
   * named function. Null for a C function, or one nothing declares.
   */
  static ofCall(
    chain: TExpressionOf<"postfix">,
    callAt: number,
    context: IAnalysisContext,
  ): IFunctionSymbol | null {
    return FunctionReference.reachedAt(chain, callAt, context)?.callee ?? null;
  }

  /**
   * Each call in `chain`, the function it reaches, and how a diagnostic names
   * that function: its own name when the chain names it (`S.f(...)`), else
   * the chain as written before the call (`h.cb`, `make().op`), not the
   * callback's type (#2473)
   */
  static callsIn(
    chain: TExpressionOf<"postfix">,
    context: IAnalysisContext,
  ): IChainCall[] {
    return chain.ops.flatMap((op, callAt) => {
      if (op.kind !== "call") return [];
      const reached = FunctionReference.reachedAt(chain, callAt, context);
      return [
        {
          callAt,
          call: op,
          callee: reached?.callee ?? null,
          named: reached?.named === true,
          calledAs:
            reached?.named === true
              ? reached.callee.name
              : ExpressionShape.writtenThrough(chain, callAt),
          cCallee: CCallee.ofCallAt(chain, callAt, context),
        },
      ];
    });
  }

  /**
   * The function the call at `callAt` reaches, and whether the chain names it:
   * the callee the typer's step names, or else the function that is the type
   * of the value called
   */
  private static reachedAt(
    chain: TExpressionOf<"postfix">,
    callAt: number,
    context: IAnalysisContext,
  ): { callee: IFunctionSymbol; named: boolean } | null {
    const step = CallParameter.stepAt(chain, callAt, context);
    if (step === null) return null;
    const named =
      step.callee === null
        ? undefined
        : context.program.symbolByCName(step.callee);
    if (named?.kind === "function") return { callee: named, named: true };
    const typed =
      step.before === null
        ? null
        : FunctionReference.ofCallbackType(step.before, context);
    return typed === null ? null : { callee: typed, named: false };
  }

  /**
   * The function an expression NAMES without calling it -- `onUp`,
   * `this.handler`, `global.onUp`, `S.handler` -- or null for anything else:
   * a variable, one of callback type included, a call, a subscript, an
   * expression. A name in brackets is the bracketed node's, not theirs, so a
   * walk over every node finds each name once.
   */
  static ofValue(
    expression: TExpression,
    context: IAnalysisContext,
  ): IFunctionSymbol | null {
    const head = ExpressionShape.headOf(expression);
    if (head.identifier === null) return null;
    const written = WrittenBinding.of(
      head.root,
      head.identifier.name,
      head.ops.slice(head.opsConsumed),
      expression.span,
      context,
    );
    return written.binding?.kind === "function" && written.ops.length === 0
      ? written.binding.symbol
      : null;
  }

  /**
   * The function a value's callback type is, by the C name 1.4 settled it
   * under (#1984); null for a value of any other type. Its name is never
   * looked up again from the scope the value is used in, which may declare
   * another function of that name.
   */
  static ofCallbackType(
    type: Pick<IOperandType, "callbackTypeName">,
    context: Pick<IAnalysisContext, "program">,
  ): IFunctionSymbol | null {
    if (type.callbackTypeName === null) return null;
    const definer = context.program.symbolByCName(type.callbackTypeName);
    invariant(
      definer?.kind === "function",
      `1.4 settled callback type '${type.callbackTypeName}' as the function defining it`,
    );
    return definer;
  }

  /** The symbol's C name -- the identity ADR-029's nominal rule compares. */
  static cNameOf(symbol: IFunctionSymbol): string {
    return symbol.fullyQualifiedCName;
  }
}

export default FunctionReference;
