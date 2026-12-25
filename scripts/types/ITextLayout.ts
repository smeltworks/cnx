/**
 * What one layout writes between two tokens. A single blank means as little as
 * the two tokens need to stay two.
 */
interface ITextLayout {
  /** How a message names it. */
  readonly name: string;
  /** In front of the first token, and behind the last. */
  readonly edge: string;
  /** Where the text has a blank line. */
  readonly blankLine: string;
  /** Behind a directive or `//`, and in front of a comment on its own line. */
  readonly lineBreak: string;
  /** In front of a comment on the line of the token before it. */
  readonly sameLine: string;
  /** Everywhere else. */
  readonly free: string;
}

export default ITextLayout;
