/**
 * Where the C of a file's scope blocks is written when that is not the file
 * itself (ADR-016, #2275). 1.4 decides each scope's home; 2.2 reads it for
 * the file, with the `#include` lines each home writes for the blocks.
 */
interface IScopeHomePlan {
  /** By scope name: the file whose C holds this file's blocks of the scope */
  readonly homes: ReadonlyMap<string, string>;
  /**
   * The scopes whose blocks in this file are written as two pieces, their
   * storage and their functions, with the storage first. A function names a
   * variable wherever its scope declares it (ADR-016), and C declares before
   * use: the scope's parts are written from more than one file, whose home
   * holds every part's storage ahead of every part's functions, or the file
   * declares storage of the scope below a function of it.
   */
  readonly functionsApart: ReadonlySet<string>;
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
