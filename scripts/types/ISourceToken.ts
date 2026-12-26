/** One token of a cnx text, comments included, as `SourceTokens` reads it. */
interface ISourceToken {
  readonly type: number;
  /** As written, less the blanks a line's end hides. The file's end has none. */
  readonly text: string;
  /** Every blank and line break between the token before it and this one. */
  readonly gap: string;
  readonly line: number;
  readonly isComment: boolean;
  /**
   * A directive, a comment on its line, or a `//` comment: formatted, code
   * behind it starts a line.
   */
  readonly endsLine: boolean;
}

export default ISourceToken;
