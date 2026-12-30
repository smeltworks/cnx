/**
 * ADR-030's per-file half for a scope's variables: the names each one's
 * declaration writes, in its initializer, its array sizes and the arguments
 * of its constructor.
 *
 * A scope declares its variables in any order (ADR-016, #2275), so one may be
 * declared from another that is declared below it. Which declaration a name
 * is needs every file's declarations (ADR-057), and whether a chain of them
 * leads back to its start needs every variable's names. So 1.4 decides both
 * (`VariableNeeds`), and this records only what the file writes.
 */

import type IVariableReads from "../../../../types/IVariableReads";
import type IWrittenName from "../../../../types/IWrittenName";
import type IProgramSyntax from "../../../../types/syntax/IProgramSyntax";
import type TMemberDeclaration from "../../../../types/syntax/TMemberDeclaration";
import DeclarationParts from "../../../../utils/DeclarationParts";
import ExpressionNodes from "../../../../utils/ExpressionNodes";
import ExpressionShape from "../../../../utils/ExpressionShape";

class VariableReadCollector {
  /**
   * @param scopePathOf the path of a scope this file declares, by name
   * @returns one entry per scope variable whose declaration writes a name,
   *   in source order
   */
  static collect(
    program: IProgramSyntax,
    scopePathOf: (scopeName: string) => string,
  ): IVariableReads[] {
    const reads: IVariableReads[] = [];
    for (const { declaration, scope } of program.members) {
      if (
        scope === null ||
        (declaration.kind !== "variableDeclaration" &&
          declaration.kind !== "constructorDeclaration")
      ) {
        continue;
      }
      const names = VariableReadCollector.namesOf(declaration);
      if (names.length === 0) continue;
      reads.push({
        scopePath: scopePathOf(scope),
        variable: declaration.name,
        names,
      });
    }
    return reads;
  }

  /**
   * Each name the declaration's initializer and sizes start from, once: a
   * name that goes on (`buffer.type_element_count`) is an expression, and so
   * is its first word, and both start where the name is written. The
   * arguments of a C++ constructor are names too (`Widget w(size);`).
   */
  private static namesOf(declaration: TMemberDeclaration): IWrittenName[] {
    const names: IWrittenName[] = [];
    const places = new Set<string>();
    for (const part of DeclarationParts.of(declaration)) {
      for (const node of ExpressionNodes.of(part)) {
        const written = ExpressionShape.writtenName(node);
        if (written === null) continue;
        const place = `${written.at.line}:${written.at.column}`;
        if (places.has(place)) continue;
        places.add(place);
        names.push(written);
      }
    }
    if (declaration.kind === "constructorDeclaration") {
      for (const argument of declaration.arguments) {
        names.push({
          root: null,
          name: argument.name,
          ops: [],
          at: { line: argument.span.line, column: argument.span.column },
        });
      }
    }
    return names;
  }
}

export default VariableReadCollector;
