import type IScopeBlocks from "./IScopeBlocks";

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
   * The file's blocks of each scope whose home that is, in the order the
   * file declares them. The home writes each scope once, from every part.
   */
  readonly scopes: readonly IScopeBlocks[];
}

export default IMovedScopePart;
