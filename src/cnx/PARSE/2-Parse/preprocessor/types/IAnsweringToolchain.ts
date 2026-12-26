import type IToolchain from "./IToolchain";

/**
 * A toolchain one run reads with, which says what its compiler answers about
 * itself. The first call of each may start the compiler, so 1.2 makes it where
 * reading a header needs the answer, and not before. A run has one answer to
 * each: the one given then.
 */
interface IAnsweringToolchain extends IToolchain {
  /** The first line its `--version` prints, or null when it prints none */
  readonly version: () => string | null;

  /** The directories it searches by default, in order */
  readonly defaultIncludePaths: () => readonly string[];

  /**
   * The flags that make it list a header found through a directory searched
   * for an empty file as the path it opened. gcc shortens it, which would hide
   * a name climbing out of its root to a real file
   * (`MissingHeaderStandIns.throughRoot`). None when it lists that path as it
   * is, and null when it did not say which it does. It is asked in the
   * directory it will run in, null for this process's own: a wrapper may choose
   * the compiler by that.
   */
  readonly openedPathFlags: (
    directory: string | null,
  ) => readonly string[] | null;
}

export default IAnsweringToolchain;
