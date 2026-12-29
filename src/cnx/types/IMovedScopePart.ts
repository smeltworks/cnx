/**
 * The C of the blocks of scopes a file declares as a later part: written by
 * that file's render, and placed in the C of the scope's home (ADR-016, #2275)
 */
interface IMovedScopePart {
  /** The source file whose C holds the scope */
  readonly home: string;
  /** The blocks' C, in the order the file declares them */
  readonly code: string;
}

export default IMovedScopePart;
