import { Token } from "antlr4ng";
import type { CommonTokenStream } from "antlr4ng";
import CompilationWords from "../CompilationWords";

/**
 * A C++ header's compiler attributes, `__attribute__((aligned(4)))` and
 * `__declspec(align(4))`, which the C++ grammar has no rule for. Read as a
 * name and its brackets, one took the place of the declarator beside it, and
 * the member, typedef or class it is written on was lost. So was a function
 * or variable with an assembler label behind it, `int first(void)
 * asm("real_first");`, which the grammar has no rule for either.
 */
class HeaderAttributes {
  /**
   * Hides each attribute and each assembler label from the parser, as a
   * comment is: C's grammar has a rule for one, and nothing is recorded from
   * it. One without brackets, or whose brackets do not close, is left as it
   * is. So is assembly that is a statement or a declaration of its own,
   * `asm("nop");`, which the grammar reads.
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
    const isHidden =
      CompilationWords.ATTRIBUTES.has(
        HeaderAttributes.spellingAt(tokens, index),
      ) || HeaderAttributes.isAssemblerLabelAt(tokens, index);
    if (!isHidden || HeaderAttributes.spellingAt(tokens, index + 1) !== "(") {
      return index;
    }
    let depth = 0;
    for (let at = index + 1; at < tokens.length; at++) {
      if (tokens[at].text === "(") depth++;
      if (tokens[at].text === ")") depth--;
      if (depth === 0) return at + 1;
    }
    return index;
  }

  /**
   * Whether the word at `index` starts the assembler label of a declarator.
   * A label stands behind what it names. Assembly of its own starts the
   * header, or stands behind the mark that ends what is in front of it.
   */
  private static isAssemblerLabelAt(
    tokens: readonly Token[],
    index: number,
  ): boolean {
    const word = HeaderAttributes.spellingAt(tokens, index);
    if (!CompilationWords.ASSEMBLY.has(word)) return false;
    let inFront = index - 1;
    while (inFront >= 0 && tokens[inFront].channel !== Token.DEFAULT_CHANNEL) {
      inFront--;
    }
    const spellingInFront = HeaderAttributes.spellingAt(tokens, inFront);
    return (
      spellingInFront !== "" &&
      !CompilationWords.DECLARATION_BOUNDS.has(spellingInFront)
    );
  }

  /** How the token at `index` is spelled; "" where the header has no token */
  private static spellingAt(tokens: readonly Token[], index: number): string {
    return tokens[index]?.text ?? "";
  }
}

export default HeaderAttributes;
