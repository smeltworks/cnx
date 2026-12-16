import type IFolderCompiler from "./IFolderCompiler";

/**
 * One of the compilers a bare name was found as when none was chosen, with
 * the first line its `--version` prints, or null when it printed none
 */
interface ICompilerCandidate extends IFolderCompiler {
  readonly version: string | null;
}

export default ICompilerCandidate;
