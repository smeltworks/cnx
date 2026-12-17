import type TMacroExpansion from "../../types/TMacroExpansion";
import CTokenSource from "../../utils/CTokenSource";

/**
 * A string or character literal, a comment, a directive with its continued
 * lines, a number, or a name: only a name is counted, and the rest are
 * matched so that nothing inside them is
 */
const TOKEN = CTokenSource.anyOf(
  [
    CTokenSource.STRING_LITERAL,
    CTokenSource.CHARACTER_CONSTANT,
    CTokenSource.BLOCK_COMMENT,
    CTokenSource.LINE_COMMENT,
    // A directive, with its continued lines
    String.raw`^[ \t]*#(?:[^\n\\]|\\[\s\S])*`,
    CTokenSource.PP_NUMBER,
    CTokenSource.NAME,
  ],
  "gm",
);

/**
 * Devin, #2746: which names a compile expanded in a header's own code, from
 * the code as written and as that compile expanded it. A macro in force where
 * the header writes its name leaves no trace of it, so a name the expanded
 * code holds as often as the written code does was expanded nowhere.
 */
class MacroExpansions {
  /**
   * Each name `expanded` holds a different number of times than `written`
   * does, outside directives, comments and literals: none, so expanded at
   * every use, or some other number
   */
  static of(
    written: string,
    expanded: string,
  ): ReadonlyMap<string, TMacroExpansion> {
    const before = MacroExpansions.names(written);
    const after = MacroExpansions.names(expanded);
    const changed = new Map<string, TMacroExpansion>();
    for (const name of new Set([...before.keys(), ...after.keys()])) {
      const now = after.get(name) ?? 0;
      if (now !== (before.get(name) ?? 0)) {
        changed.set(name, now === 0 ? "everywhere" : "in-part");
      }
    }
    return changed;
  }

  /** How many times `code` writes each name */
  private static names(code: string): ReadonlyMap<string, number> {
    const counts = new Map<string, number>();
    for (const match of code.replaceAll("\r\n", "\n").matchAll(TOKEN)) {
      const name = match[1];
      if (name !== undefined) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return counts;
  }
}

export default MacroExpansions;
