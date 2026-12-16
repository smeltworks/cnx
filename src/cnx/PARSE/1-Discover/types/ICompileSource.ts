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
   * The compiler file the file is read with, the run's own or its
   * counterpart, as cnx judged its entry (ADR-010)
   */
  readonly driver: string;
  /** The entry's arguments for preprocessing its file, its compiler's aside */
  readonly args: readonly string[];
}

export default ICompileSource;
