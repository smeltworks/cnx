import type ICompileCommand from "./ICompileCommand";

/**
 * ADR-015: a C or C++ file the compile database builds, which a framework's
 * calls into the program can be read from, with its text. A file the run
 * generates is never one.
 */
interface ICompileSource extends ICompileCommand {
  /** Null for a file that cannot be read, which may call anything */
  readonly text: string | null;
  /**
   * The trusted compiler the file is read with, as `BuildDriver` chooses it:
   * the run's own or its counterpart. Null when the build compiles it with
   * another, which the reader runs no more than it reads the file.
   */
  readonly driver: string | null;
}

export default ICompileSource;
