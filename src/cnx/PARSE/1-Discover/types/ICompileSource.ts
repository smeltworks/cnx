import type ICompileCommand from "./ICompileCommand";

/**
 * ADR-015: a C or C++ file the compile database builds, which a framework's
 * calls into the program can be read from, with its text. cnx's own output is
 * never one.
 */
interface ICompileSource extends ICompileCommand {
  readonly text: string;
}

export default ICompileSource;
