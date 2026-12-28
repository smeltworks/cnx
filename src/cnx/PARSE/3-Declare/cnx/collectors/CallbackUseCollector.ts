/**
 * ADR-029's per-file half: where one file names what may be a function, in a
 * position a C callback could be expected (#1825).
 *
 * Two shapes, both from #895: a variable declared with an initializer
 * (`PointCallback cb <- my_handler;`) and a call argument
 * (`global.widget_set_flush_cb(w, my_flush);`). Neither is a callback yet --
 * that needs the C header's typedef, and what the name is needs every file's
 * declarations (#1544) and the locals in view (ADR-057) -- so 1.4 decides
 * (`CallbackCompatibility`), and this records only what the file writes.
 *
 * It once read the function from the spelling, and three spellings were read
 * wrongly (#1601): `global.onUp` named nothing, a bare name in a scope named
 * the global and not the scope's own member, and a local named the function
 * it hides.
 *
 * ADR-071 adds one more, which only says a function is used as a callback at
 * all: an assignment whose value names one. A callback's `mut` parameters are
 * part of the type its implementations match, so E0899 does not ask them to
 * be written. A declared type that names a function (ADR-029's
 * function-as-type) is not recorded here: 1.4 settles every declared type,
 * and keeps the ones it settled as a callback (#1601).
 *
 * This walk sat in 2.1 Analyze inside `FunctionCallAnalyzer`, and the
 * orchestrator ran the whole analyzer over every tree, diagnostics discarded,
 * for the map it filled as a side effect.
 */

import type IWrittenName from "../../../../types/IWrittenName";
import type TCallbackUse from "../../../../types/TCallbackUse";
import type TMemberDeclaration from "../../../../types/syntax/TMemberDeclaration";
import type IProgramSyntax from "../../../../types/syntax/IProgramSyntax";
import type TExpression from "../../../../types/syntax/TExpression";
import type TStatement from "../../../../types/syntax/TStatement";
import ExpressionShape from "../../../../utils/ExpressionShape";
import StatementChildren from "../../../../utils/StatementChildren";
import DeclarationParts from "../../../../utils/DeclarationParts";
import ExpressionNodes from "../../../../utils/ExpressionNodes";

class CallbackUseCollector {
  /**
   * @returns every candidate use, in source order
   */
  static collect(program: IProgramSyntax): TCallbackUse[] {
    const uses: TCallbackUse[] = [];
    // Issue #895: every member function of a scope, which may name its
    // siblings as `this.member`.
    for (const { declaration } of program.members) {
      CallbackUseCollector.scanDeclaration(uses, declaration);
    }
    return uses;
  }

  private static scanDeclaration(
    uses: TCallbackUse[],
    declaration: TMemberDeclaration,
  ): void {
    if (declaration.kind === "function") {
      CallbackUseCollector.scanStatements(uses, declaration.body.statements);
    } else if (declaration.kind === "variableDeclaration") {
      CallbackUseCollector.recordInitializer(uses, declaration);
    }
    CallbackUseCollector.scanExpressions(uses, declaration);
  }

  /**
   * Every expression the declaration holds, nested ones included: a call's
   * arguments (`reg(myTick)`, `f(g(myTick))`) and a struct literal's field
   * values (`{tick: myTick}`) may name what fills a callback slot (#2103
   * review), wherever they are written.
   */
  private static scanExpressions(
    uses: TCallbackUse[],
    declaration: TMemberDeclaration,
  ): void {
    for (const part of DeclarationParts.of(declaration)) {
      for (const expr of ExpressionNodes.of(part)) {
        if (expr.kind !== "structInitializer") {
          CallbackUseCollector.recordArguments(uses, expr);
          continue;
        }
        for (const field of expr.fields) {
          const written = CallbackUseCollector.nameWritten(field.value);
          if (written) uses.push({ kind: "assignment", written });
        }
      }
    }
  }

  /**
   * Scan statements, recursing into every statement they hold (#2003).
   */
  private static scanStatements(
    uses: TCallbackUse[],
    statements: readonly TStatement[],
  ): void {
    for (const statement of statements) {
      if (statement.kind === "variableDeclaration") {
        // Check variable declarations for callback assignments
        CallbackUseCollector.recordInitializer(uses, statement);
      } else if (statement.kind === "assignment") {
        const written = CallbackUseCollector.nameWritten(statement.value);
        if (written) uses.push({ kind: "assignment", written });
      } else {
        CallbackUseCollector.scanStatements(
          uses,
          StatementChildren.of(statement),
        );
      }
    }
  }

  /**
   * `PointCallback cb <- my_handler;` -- a declaration whose initializer names
   * what may be a function.
   */
  private static recordInitializer(
    uses: TCallbackUse[],
    varDecl: {
      readonly initializer: TExpression | null;
      readonly type: { readonly text: string };
    },
  ): void {
    if (!varDecl.initializer) return;
    const written = CallbackUseCollector.nameWritten(varDecl.initializer);
    if (!written) return;
    uses.push({
      kind: "initializer",
      written,
      typeName: varDecl.type.text,
    });
  }

  /**
   * Issue #895: `global.widget_set_flush_cb(w, my_flush)` -- a call whose
   * arguments name what may be functions. Whether the callee is a C function
   * and the parameter a function pointer typedef is 1.4's question.
   */
  private static recordArguments(
    uses: TCallbackUse[],
    expr: TExpression,
  ): void {
    const call = CallbackUseCollector.callWritten(expr);
    if (!call) return;
    for (const [argIndex, arg] of call.args.entries()) {
      const written = CallbackUseCollector.nameWritten(arg);
      if (!written) continue;
      uses.push({
        kind: "argument",
        written,
        callee: call.callee,
        argIndex,
      });
    }
  }

  /**
   * The name an expression writes where it may name a function: `my_handler`,
   * `MyScope.handler`, `this.handler`, `global.handler`,
   * `global.MyScope.handler`. Null for an expression that can name none: a
   * literal, a call, a subscript. Which function the name is, or that it is a
   * local or a variable, is the binder's answer in 1.4 (#1601).
   */
  private static nameWritten(expr: TExpression): IWrittenName | null {
    const written = ExpressionShape.writtenName(expr);
    return written?.ops.every((op) => op.kind === "member") ? written : null;
  }

  /**
   * What a call expression calls, as written before its arguments, and those
   * arguments. Null when the expression has no call.
   */
  private static callWritten(
    expr: TExpression,
  ): { callee: IWrittenName; args: readonly TExpression[] } | null {
    if (expr.kind !== "postfix") return null;
    const written = ExpressionShape.writtenName(expr);
    if (written === null) return null;
    const callAt = written.ops.findIndex((op) => op.kind === "call");
    const call = written.ops[callAt];
    if (call?.kind !== "call") return null;
    return {
      callee: { ...written, ops: written.ops.slice(0, callAt) },
      args: call.arguments,
    };
  }
}

export default CallbackUseCollector;
