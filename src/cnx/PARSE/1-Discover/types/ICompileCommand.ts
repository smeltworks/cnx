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
  /** Which entry of the compile database it is, 1-based */
  readonly entry: number;
  /** The line of the compile database its entry starts on, 1-based */
  readonly line: number;
  /** The column on that line its entry starts at, 0-based */
  readonly column: number;
}

export default ICompileCommand;
