/**
 * Return-Value Use Analyzer (ADR-070, E0708)
 *
 * Rejects a non-void function call used as a bare expression statement, unless
 * the author explicitly discarded it with a cast to void:
 *
 *   next();            // E0708 -- return value discarded
 *   (void) next();     // OK    -- explicitly discarded
 *   u32 v <- next();   // OK    -- used
 *
 * ADR-070 splits discarded returns into two cases. This analyzer owns **Case 2**
 * (the author wrote the call). Case 1 -- calls the transpiler itself emits while
 * lowering string operations -- is codegen, and is cast to void at the single
 * emit site in StringUtils. The two never disagree because neither re-derives
 * the other's decision: an author-written call reaches this analyzer, a
 * transpiler-emitted one never exists at the cnx source level at all.
 *
 * Domain boundary: a callee whose return type cnx cannot resolve is outside
 * the rule, not an exception to it -- you cannot check a return type you cannot
 * see. This is ADR-070's "enforce where resolvable" boundary.
 *
 * `safe_div`/`safe_mod` (ADR-051) are deliberately NOT exempt. An earlier draft
 * of ADR-070 carved them out on the premise that they have "no bound return" at
 * the cnx level; authors bind it constantly (`err <- safe_div(...)`), and the
 * same ADR names "a discarded `safe_div` outcome" as a motivating example of the
 * bug this rule prevents. They are ordinary non-void functions here.
 */

import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TExpression from "../../types/syntax/TExpression";
import type TExpressionOf from "../../types/syntax/TExpressionOf";
import FunctionReference from "./helpers/FunctionReference";
import CCallee from "./helpers/CCallee";
import TypeResolver from "../../utils/TypeResolver";
import TypedefChain from "../../utils/TypedefChain";
import StatementNodes from "../../utils/StatementNodes";
import StdlibFunctions from "./StdlibFunctions";
import WrittenBinding from "../../utils/WrittenBinding";
import type ICCallee from "./types/ICCallee";
import IReturnValueUseError from "./types/IReturnValueUseError";
import type IAnalysisContext from "./types/IAnalysisContext";
import BindingSite from "../../utils/BindingSite";
import type ISourceSite from "../../types/ISourceSite";

class ReturnValueUseAnalyzer {
  /**
   * True when the statement's expression is a cast to void wrapping anything.
   * Uses the existing ADR-017 cast expression -- no new syntax (ADR-070).
   */
  static isVoidCast(expr: TExpression): boolean {
    return expr.kind === "cast" && expr.type.kind === "void";
  }

  /**
   * The call an expression statement is, looking through a non-void cast:
   * `(u8)f();` still discards. A parenthesized call or an operator is not one.
   */
  static asBareCall(expr: TExpression): TExpression | null {
    if (expr.kind === "cast") {
      return ReturnValueUseAnalyzer.asBareCall(expr.operand);
    }
    if (expr.kind !== "postfix") return null;
    return expr.ops.at(-1)?.kind === "call" ? expr : null;
  }

  /**
   * The function whose value an expression statement discards, if any: what
   * the last call of its chain reaches. `make().op()` discards what `op`
   * returns, not `make` (#2473), and `tick()` calls the variable `tick` where
   * one hides the function of that name (ADR-057), so the callee is the one
   * `FunctionReference` found, never one looked up by its spelling.
   */
  private static discardedCallee(
    expr: TExpression,
    context: IAnalysisContext,
  ): { name: string; declaredAt: ISourceSite | undefined } | null {
    if (ReturnValueUseAnalyzer.isVoidCast(expr)) return null;
    const call = ReturnValueUseAnalyzer.asBareCall(expr);
    if (call?.kind !== "postfix") return null;
    const last = FunctionReference.callsIn(call, context).at(-1);
    if (last === undefined) return null;
    if (last.callee !== null) {
      return TypeResolver.getTypeName(last.callee.returnType) === "void"
        ? null
        : {
            name: last.named ? last.callee.fullyQualifiedCName : last.calledAs,
            declaredAt: BindingSite.ofSymbol(last.callee),
          };
    }
    if (last.cCallee !== null) {
      return ReturnValueUseAnalyzer.returnsAValue(last.cCallee, context)
        ? {
            name: last.calledAs,
            declaredAt: last.cCallee.isValue
              ? undefined
              : ReturnValueUseAnalyzer.declarationOf(
                  last.cCallee.name,
                  context,
                ),
          }
        : null;
    }
    const library = ReturnValueUseAnalyzer.libraryFunction(call, context);
    return library === null ? null : { name: library, declaredAt: undefined };
  }

  /**
   * Whether a C function, a C++ method or a C function pointer returns a value,
   * as its header says: of the declarations a call with these arguments may
   * reach, or of all of them where it reaches none
   */
  private static returnsAValue(
    callee: ICCallee,
    context: IAnalysisContext,
  ): boolean {
    const reached = CCallee.reachable(callee);
    return (reached.length > 0 ? reached : callee.signatures).every(
      (signature) =>
        signature.returnType !== null &&
        !TypedefChain.namesVoid(signature.returnType, context.symbolTable),
    );
  }

  /**
   * The function `f(...)` calls where no declaration cnx has read names it, one
   * of cnx's own (`safe_div`) or of C's library, and it returns a value. A
   * name nothing knows is outside the rule's domain, not exempt.
   */
  private static libraryFunction(
    call: TExpressionOf<"postfix">,
    context: IAnalysisContext,
  ): string | null {
    const written = WrittenBinding.ofExpression(call, context);
    if (
      written === null ||
      !WrittenBinding.isForeign(written.binding) ||
      written.ops.length !== 1
    ) {
      return null;
    }
    const builtin = StdlibFunctions.builtinReturnType(written.name);
    const returnsAValue =
      builtin === null
        ? StdlibFunctions.isKnown(written.name) &&
          !StdlibFunctions.returnsVoid(written.name)
        : builtin !== "void";
    return returnsAValue ? written.name : null;
  }

  /**
   * #1402: where the discarded function is declared -- this file, an included
   * `.cnx` file or a C/C++ header this file includes -- for the matrix's
   * relationship. Undefined for a builtin or stdlib function.
   */
  private static declarationOf(
    cName: string,
    context: IAnalysisContext,
  ): ISourceSite | undefined {
    return BindingSite.ofCName(cName, context, "function");
  }

  /** #1991: reads 1.2's syntax, not the parse tree */
  static analyze(
    program: IProgramSyntax,
    context: IAnalysisContext,
  ): IReturnValueUseError[] {
    const errors: IReturnValueUseError[] = [];
    for (const { declaration } of program.members) {
      for (const statement of StatementNodes.in(declaration)) {
        if (statement.kind !== "expression") continue;
        const discarded = ReturnValueUseAnalyzer.discardedCallee(
          statement.expression,
          context,
        );
        if (discarded === null) continue;
        errors.push({
          span: statement.span,
          code: "E0708",
          message: `Return value of non-void function '${discarded.name}' is discarded`,
          helpText: `Use the value, or discard it explicitly: (void) ${discarded.name}(...);`,
          declaredAt: discarded.declaredAt,
        });
      }
    }
    return errors;
  }
}

export default ReturnValueUseAnalyzer;
