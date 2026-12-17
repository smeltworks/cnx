/**
 * Return-Path Analyzer
 * ADR-067 / Issue #1040: reject a non-void function that can reach the end of
 * its body without returning a value (undefined behavior in C).
 *
 * The analysis is intentionally strict and conservative (sound): it never
 * accepts a function that might fall through, and it does not attempt to prove
 * that loops are infinite or that a switch over an enum is exhaustive. Where it
 * cannot prove a return, an explicit `return <value>` is required.
 *
 * cnx has no break/continue (ADR-026), so loop bodies have no early
 * structural exits to reason about.
 */

import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type ISourceSpan from "../../types/ISourceSpan";
import type IFunctionDeclarationSyntax from "../../types/syntax/IFunctionDeclarationSyntax";
import type TStatement from "../../types/syntax/TStatement";
import IReturnPathError from "./types/IReturnPathError";
import Termination from "./helpers/Termination";

/**
 * Whether `statements` return a value before control passes beyond them: the
 * structure is Termination's, and a bare `return;` returns no value, so it
 * does not satisfy a non-void function
 */
function statementsDefinitelyReturn(
  statements: readonly TStatement[],
): boolean {
  return Termination.anyTerminal(
    statements,
    (statement) => statement.value !== null,
  );
}

/** Every function the file declares, top-level and scope members alike */
function functionsOf(program: IProgramSyntax): IFunctionDeclarationSyntax[] {
  const functions: IFunctionDeclarationSyntax[] = [];
  for (const { declaration } of program.members) {
    if (declaration.kind === "function") functions.push(declaration);
  }
  return functions;
}

/**
 * Analyzer for missing return paths (ADR-067).
 */
class ReturnPathAnalyzer {
  private errors: IReturnPathError[] = [];

  public analyze(program: IProgramSyntax): IReturnPathError[] {
    this.errors = [];
    for (const fn of functionsOf(program)) {
      // Void functions are allowed to fall off the end.
      if (fn.returnType.kind === "void") continue;
      if (statementsDefinitelyReturn(fn.body.statements)) continue;
      this.addError(fn.name, fn.nameSpan);
    }
    return this.errors;
  }

  public addError(functionName: string, span: ISourceSpan): void {
    this.errors.push({
      code: "E0704",
      functionName,
      span,
      message: `Non-void function '${functionName}' must return a value on all paths`,
      helpText:
        "Add an explicit 'return <value>;' so every control-flow path returns a value",
    });
  }
}

export default ReturnPathAnalyzer;
