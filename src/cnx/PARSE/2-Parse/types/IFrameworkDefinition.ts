/**
 * ADR-015: a function by one of the program's function names that a file
 * the build compiles defines itself, so the framework's calls of the name
 * there are not the program's: the file, and the line of the compile
 * database its entry starts on (ADR-010)
 */
interface IFrameworkDefinition {
  /** The name as C spells it */
  readonly name: string;
  /** The file the build compiles */
  readonly file: string;
  /** The line of the compile database its entry starts on, 1-based */
  readonly line: number;
}

export default IFrameworkDefinition;
