/**
 * ADR-030's per-file half: what each declaration of one file calls, as
 * written.
 *
 * Which function a callee is needs every file's declarations and the locals in
 * view where it is written (ADR-057), and whether a chain of calls leads back
 * to its start needs every file's calls. So 1.4 decides both (`CallGraph`),
 * and this records only what the file writes.
 */

import type IWrittenCalls from "../../../../types/IWrittenCalls";
import type IWrittenName from "../../../../types/IWrittenName";
import type IProgramSyntax from "../../../../types/syntax/IProgramSyntax";
import type TMemberDeclaration from "../../../../types/syntax/TMemberDeclaration";
import DeclarationParts from "../../../../utils/DeclarationParts";
import ExpressionNodes from "../../../../utils/ExpressionNodes";
import ExpressionShape from "../../../../utils/ExpressionShape";

class FunctionCallCollector {
  /**
   * @param scopePathOf the path of a scope this file declares, by name
   * @returns one entry per declaration that writes a call, in source order
   */
  static collect(
    program: IProgramSyntax,
    scopePathOf: (scopeName: string) => string,
  ): IWrittenCalls[] {
    const calls: IWrittenCalls[] = [];
    for (const { declaration, scope } of program.members) {
      const callees = FunctionCallCollector.calleesOf(declaration);
      if (callees.length === 0) continue;
      calls.push({
        scopePath: scope === null ? "" : scopePathOf(scope),
        inFunction: declaration.kind === "function" ? declaration.name : null,
        callees,
      });
    }
    return calls;
  }

  /**
   * Each call the declaration writes whose callee is a name: `f(...)`,
   * `this.f(...)`, `S.f(...)`. A call through a value (`table[0](...)`,
   * `make().run(...)`) names no function.
   */
  private static calleesOf(declaration: TMemberDeclaration): IWrittenName[] {
    const callees: IWrittenName[] = [];
    for (const part of DeclarationParts.of(declaration)) {
      for (const node of ExpressionNodes.of(part)) {
        const callee = ExpressionShape.writtenCall(node)?.callee;
        if (callee?.ops.every((op) => op.kind === "member")) {
          callees.push(callee);
        }
      }
    }
    return callees;
  }
}

export default FunctionCallCollector;
