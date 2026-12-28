/**
 * The declaration a written spelling reaches, past any scope names it is
 * qualified by: `S.x`, `global.S.x` and `this.Inner.x` reach the member `x`,
 * where Program's binder answers only the head (`S`, a scope). ADR-071's
 * read-only rule asks about the member, so a write through `S.x` from outside
 * the scope is one to `S__x`, not to nothing.
 */

import ExpressionShape from "./ExpressionShape";
import type TChainRoot from "../types/TChainRoot";
import type TExpression from "../types/syntax/TExpression";
import type TPostfixOpSyntax from "../types/syntax/TPostfixOpSyntax";
import type TSymbol from "../types/symbols/TSymbol";
import type TValueBinding from "../types/TValueBinding";
import type IBinderContext from "../types/IBinderContext";
import type IFunctionSymbol from "../types/symbols/IFunctionSymbol";
import type IWrittenName from "../types/IWrittenName";
import type IWrittenBinding from "../types/IWrittenBinding";

class WrittenBinding {
  /** `K`, `(K)`, `(cfg).x`, `table[0]`, `this.K`, `S.x`, `global.cfg.x`; null for anything else */
  static ofExpression(
    expr: TExpression,
    context: IBinderContext,
  ): IWrittenBinding | null {
    const view = WrittenBinding.nameChain(expr);
    if (view === null) return null;
    if (view.primary.kind === "identifier") {
      return WrittenBinding.of(
        null,
        view.primary.name,
        view.ops,
        expr.span,
        context,
      );
    }
    const first = view.ops[0];
    if (view.primary.kind !== "root" || first?.kind !== "member") return null;
    return WrittenBinding.of(
      view.primary.root,
      first.name,
      view.ops.slice(1),
      expr.span,
      context,
    );
  }

  /**
   * The chain an expression writes, through brackets: `((a))` is `a` and
   * `(cfg.inner).v` is `cfg.inner.v`. Only this binding lookup flattens a
   * bracketed head into one chain; the syntax keeps its nodes (#1203 review).
   */
  private static nameChain(expr: TExpression): {
    readonly primary: TExpression;
    readonly ops: readonly TPostfixOpSyntax[];
  } | null {
    const view = ExpressionShape.postfixView(
      ExpressionShape.unparenthesized(expr),
    );
    if (view?.primary.kind !== "parenthesized") return view;
    const head = WrittenBinding.nameChain(view.primary);
    return head === null
      ? null
      : { primary: head.primary, ops: [...head.ops, ...view.ops] };
  }

  static of(
    root: TChainRoot,
    name: string,
    ops: readonly TPostfixOpSyntax[],
    at: { line: number; column: number },
    context: IBinderContext,
  ): IWrittenBinding {
    const program = context.program;
    let binding = program.bindValue(context.sourceFile, root, name, at);
    let memberName = name;
    let rest = ops;
    while (binding?.kind === "scope" && rest[0]?.kind === "member") {
      memberName = rest[0].name;
      rest = rest.slice(1);
      binding = WrittenBinding.ofMember(
        program.memberOf(context.sourceFile, binding.scopePath, memberName),
      );
    }
    return { binding, name: memberName, ops: rest };
  }

  /**
   * The cnx function a written name is, with nothing after it: `onUp`,
   * `this.handler`, `global.onUp`, `S.handler`. Null for anything else: a
   * variable, one of callback type included, or a name with more written
   * after it. The one rule for it. 1.4 asks it of each name 1.3 recorded, for
   * the callbacks of the program, and 2.1 of each expression it analyzes
   * (#1601).
   */
  static functionNamed(
    written: IWrittenName,
    context: IBinderContext,
  ): IFunctionSymbol | null {
    const reached = WrittenBinding.of(
      written.root,
      written.name,
      written.ops,
      written.at,
      context,
    );
    return reached.binding?.kind === "function" && reached.ops.length === 0
      ? reached.binding.symbol
      : null;
  }

  /**
   * Not a cnx declaration: a header's name, or one nothing declares. Any cnx
   * declaration a name binds to hides the header's of that name (ADR-057).
   */
  static isForeign(binding: TValueBinding | null): boolean {
    return binding === null || binding.kind === "foreign";
  }

  /** What a scope's member is, as the binder answers for one written bare */
  private static ofMember(symbol: TSymbol | undefined): TValueBinding | null {
    switch (symbol?.kind) {
      case "variable":
        return { kind: "variable", symbol };
      case "function":
        return { kind: "function", symbol };
      case "scope":
        return { kind: "scope", scopePath: symbol.cnxScopedName };
      default:
        return null;
    }
  }
}

export default WrittenBinding;
