/** A comment, lifted off the HIDDEN channel (ADR-043). */
interface IComment {
  /** Verbatim source text, never reflowed. */
  value: string;
  /** True for a block comment; a line comment runs to the end of its line. */
  block: boolean;
  /** A blank line stood directly above the comment. */
  blankLineAbove: boolean;
}

export default IComment;
