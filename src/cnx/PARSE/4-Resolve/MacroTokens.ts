import CTokenSource from "../../utils/CTokenSource";

/**
 * Each name of a text in group 1, in group 2 each token that parts it or
 * joins two (a bracket, a comma, `##`, `...`), and any other token
 */
const TOKEN = CTokenSource.anyOf(
  [
    CTokenSource.STRING_LITERAL,
    CTokenSource.CHARACTER_CONSTANT,
    CTokenSource.PP_NUMBER,
    CTokenSource.NAME,
    String.raw`([()[\]{},]|##|\.\.\.)`,
    String.raw`\S`,
  ],
  "g",
);

/** The preprocessing tokens of a macro's text, or of a header's parameter list */
class MacroTokens {
  static of(text: string): RegExpExecArray[] {
    return [...text.matchAll(TOKEN)];
  }
}

export default MacroTokens;
