import { CharStream, Token } from "antlr4ng";

import { CnxLexer } from "../../src/cnx/PARSE/2-Parse/grammar/CnxLexer";
import { CnxParser } from "../../src/cnx/PARSE/2-Parse/grammar/CnxParser";
import type ISourceToken from "../types/ISourceToken";

/**
 * A cnx text as the check compares it: every token and every comment, and
 * apart from them the blanks between, which are layout.
 */
class SourceTokens {
  /** How many tokens a message shows in front of the one it is about. */
  private static readonly CONTEXT = 5;

  /** Every token in order; the last one is the end of the file. */
  static read(text: string): ISourceToken[] {
    const lexer = new CnxLexer(CharStream.fromString(text));
    lexer.removeErrorListeners();
    // The lexer counts code points, and a string counts an emoji as two.
    const characters = Array.from(text);
    let end = 0;
    const gapBefore = (start: number): string => {
      const gap = characters.slice(end, start).join("");
      if (gap.trim() === "") return gap;
      throw new Error(`cnx cannot read ${JSON.stringify(gap.trim())}`);
    };
    const tokens = lexer.getAllTokens().map((token): ISourceToken => {
      const written = token.text ?? "";
      const endsLine = written.startsWith("//") || written.startsWith("#");
      const kept = endsLine
        ? SourceTokens.withoutBlanksBehind(written)
        : written;
      const gap = gapBefore(token.start);
      end = token.stop + 1 - (written.length - kept.length);
      const isComment = token.channel !== Token.DEFAULT_CHANNEL;
      return {
        type: token.type,
        text: kept,
        gap,
        line: token.line,
        isComment,
        endsLine,
      };
    });
    const gap = gapBefore(characters.length);
    const line = text.split("\n").length;
    tokens.push({
      type: Token.EOF,
      text: "",
      gap,
      line,
      isComment: false,
      endsLine: false,
    });
    return tokens;
  }

  /** The text `read` reads these from. */
  static write(tokens: readonly ISourceToken[]): string {
    return tokens.map((token) => token.gap + token.text).join("");
  }

  /** The first token `actual` has otherwise than `expected`, in words, or null. */
  static difference(
    expected: readonly ISourceToken[],
    actual: readonly ISourceToken[],
  ): string | null {
    const at = expected.findIndex(
      (token, index) => !SourceTokens.isSame(token, actual[index]),
    );
    if (at === -1) return null;
    const wanted = expected[at];
    const found = actual[at];
    const named = found?.text === wanted.text;
    const before = expected
      .slice(Math.max(0, at - SourceTokens.CONTEXT), at)
      .map((token) => token.text)
      .join(" ");
    return (
      `line ${wanted.line}: expected ${SourceTokens.name(wanted, named)}, ` +
      `found ${SourceTokens.name(found, named)}, after \`${before}\``
    );
  }

  /** 0 on one line, 1 with a line break between them, more with a blank line. */
  static lineBreaksBefore(token: ISourceToken): number {
    return token.gap.split("\n").length - 1;
  }

  /**
   * For every comment, whether it is on the line where the code before it ends.
   * Behind a comment that starts a line none is, as that line has no code yet.
   */
  static besideCode(tokens: readonly ISourceToken[]): boolean[] {
    let isBeside = false;
    return tokens.map(({ isComment, gap }) => {
      isBeside = isComment ? isBeside && !gap.includes("\n") : true;
      return isBeside;
    });
  }

  /** What a message calls a token. */
  static name(token: ISourceToken | undefined, withKind = false): string {
    if (token === undefined || token.type === Token.EOF) {
      return "the end of the file";
    }
    const kind = withKind ? ` (${CnxParser.symbolicNames[token.type]})` : "";
    return `\`${token.text}\`${kind}`;
  }

  /** Whether two tokens are still read as those two with nothing between them. */
  static canTouch(left: ISourceToken, right: ISourceToken): boolean {
    const [first, second] = SourceTokens.read(left.text + right.text);
    return (
      SourceTokens.isSame(left, first) && SourceTokens.isSame(right, second)
    );
  }

  /**
   * Whether a comment may follow a token on its line. None may follow a define.
   *
   * cnx takes all that stands behind the name of a define for its value, be it
   * a comment or only a second blank, and it rejects a value (E0502). Whether
   * `#define FAST // why` should be accepted is not decided. Until it is, the
   * check writes no comment there, and no layout has more than one blank in
   * front of a line break.
   */
  static takesComment(token: ISourceToken | undefined): boolean {
    return !token?.text.startsWith("#define");
  }

  private static isSame(token: ISourceToken, other?: ISourceToken): boolean {
    return token.type === other?.type && token.text === other.text;
  }

  private static withoutBlanksBehind(text: string): string {
    let end = text.length;
    while (text[end - 1] === " " || text[end - 1] === "\t") end -= 1;
    return text.slice(0, end);
  }
}

export default SourceTokens;
