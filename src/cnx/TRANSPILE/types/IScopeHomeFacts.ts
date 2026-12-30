/**
 * What 2.2 reads to plan a file's scope blocks whose C another file holds
 * (ADR-016, #2275): 1.4's homes for the scopes the file declares a later part
 * of, and where 1.1 writes the files involved.
 */
interface IScopeHomeFacts {
  /** By scope name: the home, where it is another file this run writes */
  readonly homes: ReadonlyMap<string, string>;
  /**
   * The scopes the file declares a part of whose blocks are written as
   * storage, then functions: a scope this run writes from more than one
   * file, whose home holds the storage of every part ahead of the functions
   * of every part, and a scope in which the file declares storage below a
   * function. A function names a variable wherever its scope declares it.
   */
  readonly functionsApart: ReadonlySet<string>;
  /** By home: the directory its C is written in */
  readonly sourceDirectories: ReadonlyMap<string, string>;
  /** The directory this file's own C is written in */
  readonly ownSourceDirectory: string;
  /**
   * The `#include` of the header of each file that declares a later part of
   * a scope this file declares a part of, as this file's C writes it. The
   * file names those parts' variables with no include of its own (ADR-016).
   */
  readonly laterPartHeaders: readonly string[];
  /** Where this file's header is written, or null when it writes none */
  readonly ownHeader: string | null;
  /**
   * The file's place in the order 1.1 reached the run's files, which is the
   * order a home holds its later parts in. A file the order does not list
   * follows those it lists.
   */
  readonly reachPosition: number;
}

export default IScopeHomeFacts;
