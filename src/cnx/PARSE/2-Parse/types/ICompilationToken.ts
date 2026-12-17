/** ADR-015: one token of a preprocessed compilation, and the file it comes from */
interface ICompilationToken {
  readonly text: string;
  /** True for a name: a keyword or an identifier */
  readonly name: boolean;
  readonly file: string;
}

export default ICompilationToken;
