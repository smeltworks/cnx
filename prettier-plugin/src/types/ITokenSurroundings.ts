import IComment from "./IComment";

/**
 * What the source had around one token: the comments and the line breaks that a
 * layout has to keep.
 *
 * The parser records it once, from the original token stream. Prettier's own
 * comment attachment looks for newlines in the *current* text instead, so once
 * a line is reflowed its verdict can flip, and a block comment moved from one
 * side of a `+` to the other on every run.
 */
interface ITokenSurroundings {
  /** Comments on lines of their own above the token. */
  leading: IComment[];
  /** Comments on the line where the token ends. */
  trailing: IComment[];
  /** A blank line stood directly above the token, below its leading comments. */
  blankLineAbove: boolean;
  /**
   * This token opens the file.
   *
   * A leading comment is rendered on its own line, which means emitting a break
   * before it. At the very start of a file there is nothing to break from, and
   * doing it anyway opens every commented file with a blank line.
   */
  atFileStart: boolean;
}

export default ITokenSurroundings;
