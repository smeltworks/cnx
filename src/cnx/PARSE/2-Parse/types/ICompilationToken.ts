/** ADR-015: one token of a preprocessed compilation, and the file it comes from */
interface ICompilationToken {
  readonly text: string;
  /** True for a name: a keyword or an identifier */
  readonly name: boolean;
  /**
   * True for a token written right after the one before it, with no space
   * or comment between, as the second `=` of `==` is, and for each token
   * but the first an alternative spelling, as `or` is, makes; false after
   * such a spelling, which is a token of its own
   */
  readonly touchesPrevious: boolean;
  readonly file: string;
}

export default ICompilationToken;
