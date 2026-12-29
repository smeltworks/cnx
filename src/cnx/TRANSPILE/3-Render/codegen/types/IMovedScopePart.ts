/**
 * The C of the blocks of scopes a file declares as a later part, written by
 * that file's render for the file whose C holds the scope (ADR-016, #2275)
 */
interface IMovedScopePart {
  /** The source file whose C holds the scope */
  readonly home: string;
  /** The `#include` lines the home writes for these blocks, spelled from where its C is written */
  readonly includes: readonly string[];
  /**
   * The blocks' C but for their functions, in the order the file declares
   * them. The home writes it ahead of the functions of every part: a function
   * names a variable that any part of the scope declares.
   */
  readonly storage: readonly string[];
  /** The blocks' functions, in the order the file declares them */
  readonly functions: readonly string[];
}

export default IMovedScopePart;
