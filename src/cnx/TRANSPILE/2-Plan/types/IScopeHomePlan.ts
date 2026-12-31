/**
 * Where the C of a file's scope blocks is written when that is not the file
 * itself (ADR-016, #2275). 1.4 decides each scope's home; 2.2 reads it for
 * the file, with the `#include` lines each home writes for the blocks.
 */
interface IScopeHomePlan {
  /** By scope name: the file whose C holds this file's blocks of the scope */
  readonly homes: ReadonlyMap<string, string>;
  /**
   * The places, in the file's declarations, of the last block of each scope
   * the file's C holds whole: the scope is written there, once, from every
   * block of it. A scope the run writes from another file too has no such
   * block. Its home writes it after the home's other declarations.
   */
  readonly lastBlocks: ReadonlySet<number>;
  /**
   * The `#include` lines this file's own C writes for the headers of the
   * later parts of its scopes, whose variables the file names (ADR-016)
   */
  readonly laterPartHeaders: readonly string[];
  /**
   * By home: this file's `#include`s and its own header, spelled from where
   * the home's C is written
   */
  readonly includes: ReadonlyMap<string, readonly string[]>;
  /**
   * The file's place in the order 1.1 reached the run's files: a home holds
   * its later parts in that order
   */
  readonly reachPosition: number;
}

export default IScopeHomePlan;
