import { Token } from "antlr4ng";
import type { CommonTokenStream } from "antlr4ng";
import CompilationWords from "../CompilationWords";

/**
 * A C++ header's compiler attributes, `__attribute__((aligned(4)))` and
 * `__declspec(align(4))`, which the C++ grammar has no rule for. Read as a
 * name and its brackets, one took the place of the declarator beside it, and
 * the member, typedef or class it is written on was lost.
 */
class HeaderAttributes {
  /**
   * Hides each attribute from the parser, as a comment is: C's grammar has a
   * rule for one, and nothing is recorded from it. One without brackets, or
   * whose brackets do not close, is left as it is.
   */
  static hide(stream: CommonTokenStream): void {
    stream.fill();
    const tokens = stream.getTokens();
    let index = 0;
    while (index < tokens.length) {
      const past = HeaderAttributes.pastAttributeAt(tokens, index);
      for (const token of tokens.slice(index, past)) {
        token.channel = Token.HIDDEN_CHANNEL;
      }
      index = Math.max(past, index + 1);
    }
    stream.seek(0);
  }

  /** Where the token after the attribute at `index` is; `index` where none starts */
  private static pastAttributeAt(
    tokens: readonly Token[],
    index: number,
  ): number {
    const isAttribute = CompilationWords.ATTRIBUTES.has(
      tokens[index].text ?? "",
    );
    if (!isAttribute || tokens[index + 1]?.text !== "(") return index;
    let depth = 0;
    for (let at = index + 1; at < tokens.length; at++) {
      if (tokens[at].text === "(") depth++;
      if (tokens[at].text === ")") depth--;
      if (depth === 0) return at + 1;
    }
    return index;
  }
}

export default HeaderAttributes;
