/** What `FormatJudge` found wrong with how one text is formatted. */
interface IFormatProblem {
  /** The name of the layout the text was written in. */
  readonly layout: string;
  readonly what: string;
  /** The text in that layout, as the formatter got it. */
  readonly text: string;
  /** What the formatter made of it, or nothing when it threw. */
  readonly output: string;
}

export default IFormatProblem;
