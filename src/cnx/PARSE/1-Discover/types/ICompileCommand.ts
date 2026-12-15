/**
 * One entry of a compilation database: a file the build compiles, where it
 * compiles it, and how
 */
interface ICompileCommand {
  /** The source file, absolute */
  readonly file: string;
  /** The compilation's working directory, absolute */
  readonly directory: string;
  /** The command, argv[0] the compiler the build ran */
  readonly arguments: readonly string[];
}

export default ICompileCommand;
