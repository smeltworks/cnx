/**
 * An assignment, rendered: its C, and the comment lines it carries above it
 * (ADR-072 Part 2: a `w0c` store's note). The store composes a note once and
 * hands it over beside the code; a statement puts it above itself, and a
 * `for` header above the loop. Neither takes it back apart (third review of
 * #2604).
 */
interface IRenderedAssignment {
  /** Comment lines, each a complete comment, above the assignment */
  readonly notes: readonly string[];
  /** The assignment's C */
  readonly code: string;
}

export default IRenderedAssignment;
