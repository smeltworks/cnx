/**
 * A line splice in a comment's text: a backslash at the end of a line, which
 * makes C read the line below as a part of the same line
 */
interface ILineSplice {
  /** How the backslash is written: `\`, or the trigraph `??/` */
  spelling: string;
  /** The offset of the first character of the line below */
  nextLine: number;
}

export default ILineSplice;
