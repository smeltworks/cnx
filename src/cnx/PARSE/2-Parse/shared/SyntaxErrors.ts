import { ErrorNode } from "antlr4ng";
import type { ParseTree } from "antlr4ng";

/**
 * Whether the parser met a syntax error inside a rule of a header and read
 * on. A header may hold a spelling its grammar does not know, and the rule
 * then holds what recovery kept of it: of `int f(__typeof__(int) a, int b)`,
 * no parameter. What recovery skipped or supplied stays in the tree as an
 * error token.
 */
class SyntaxErrors {
  static within(tree: ParseTree): boolean {
    if (tree instanceof ErrorNode) return true;
    for (let index = 0; index < tree.getChildCount(); index++) {
      const child = tree.getChild(index);
      if (child !== null && SyntaxErrors.within(child)) return true;
    }
    return false;
  }
}

export default SyntaxErrors;
