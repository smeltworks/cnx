/**
 * Where the C of a file's scope blocks is written when that is not the file
 * itself (ADR-016, #2275). 1.4 decides each scope's home; 2.2 reads it for
 * the file, with the `#include` lines each home writes for the blocks.
 */
interface IScopeHomePlan {
  /** By scope name: the file whose C holds this file's blocks of the scope */
  readonly homes: ReadonlyMap<string, string>;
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
