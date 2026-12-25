import { Token } from "antlr4ng";

import type ISourceToken from "../types/ISourceToken";
import type ITextLayout from "../types/ITextLayout";
import SourceTokens from "./SourceTokens";

/**
 * One text, written with other blanks between the same tokens.
 *
 * The four layouts are the four things a gap can be: blanks, a line break,
 * nothing, or a blank line. Two things are the author's to choose, because the
 * formatter reads them, and every layout keeps them: a blank line, and whether
 * a comment stands on the line of the token before it.
 *
 * Behind a directive the line ends in every layout. For the lexer, blanks in
 * front of that break belong to the directive, or to a `//` comment, and a
 * formatter has to take them off. `TALL` has one there, and never more than one:
 * `SourceTokens.takesComment` says why.
 */
class TextLayouts {
  static readonly WIDE: ITextLayout = {
    name: "wide blanks in every gap",
    edge: " \n ",
    blankLine: "\n\t\n",
    lineBreak: "\n ",
    sameLine: "  \t ",
    free: "  \t ",
  };

  static readonly TALL: ITextLayout = {
    name: "a line break in every gap",
    edge: "\n\n\n",
    blankLine: " \n\n\n\n   ",
    lineBreak: " \n   ",
    sameLine: "   ",
    free: "\n   ",
  };

  static readonly TIGHT: ITextLayout = {
    name: "nothing in every gap",
    edge: "",
    blankLine: "\n\n",
    lineBreak: "\n",
    sameLine: " ",
    free: " ",
  };

  static readonly SPACED: ITextLayout = {
    ...TextLayouts.TALL,
    name: "a blank line in every gap",
    free: "\n\n\n",
  };

  /** The layouts that differ only in blanks that mean nothing. */
  static readonly ADDING_NO_BLANK_LINE: readonly ITextLayout[] = [
    TextLayouts.WIDE,
    TextLayouts.TALL,
    TextLayouts.TIGHT,
  ];

  /**
   * Those and `SPACED`. A list breaks when a blank line in it is kept, so this
   * is for a line width at which every list is broken already.
   */
  static readonly ALL: readonly ITextLayout[] = [
    ...TextLayouts.ADDING_NO_BLANK_LINE,
    TextLayouts.SPACED,
  ];

  /** The same tokens with the layout's gaps. Throws when they are not the same. */
  static write(
    tokens: readonly ISourceToken[],
    layout: ITextLayout,
  ): ISourceToken[] {
    const written = tokens.map((token, index) => ({
      ...token,
      gap: TextLayouts.gapBefore(token, tokens[index - 1], layout),
    }));
    const again = SourceTokens.read(SourceTokens.write(written));
    const changed = SourceTokens.difference(tokens, again);
    if (changed === null) return again;
    throw new Error(
      `The check itself is broken: ${layout.name} changes the text (${changed})`,
    );
  }

  /** The first token with the same gap before it in both texts, if any. */
  static sharedGap(
    tokens: readonly ISourceToken[],
    others: readonly ISourceToken[],
  ): ISourceToken | undefined {
    return tokens.find((token, index) => token.gap === others[index]?.gap);
  }

  private static gapBefore(
    token: ISourceToken,
    before: ISourceToken | undefined,
    layout: ITextLayout,
  ): string {
    if (before === undefined || token.type === Token.EOF) return layout.edge;
    const breaks = SourceTokens.lineBreaksBefore(token);
    if (breaks > 1) return layout.blankLine;
    const isAuthors = before.endsLine || token.isComment;
    if (isAuthors && breaks === 1) return layout.lineBreak;
    const gap = isAuthors ? layout.sameLine : layout.free;
    return gap === " " && SourceTokens.canTouch(before, token) ? "" : gap;
  }
}

export default TextLayouts;
