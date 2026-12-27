/** What `FormatJudge` found wrong with how one text is formatted. */
interface IFormatProblem {
  /** What went wrong, and in which layout, in words. */
  readonly what: string;
  /** Whether every token and comment is as it was, and only blanks are not. */
  readonly isLayoutOnly: boolean;
  /** The text in that layout, as the formatter got it. */
  readonly text: string;
  /** What the formatter made of it, or null when it threw. */
  readonly output: string | null;
}

export default IFormatProblem;
