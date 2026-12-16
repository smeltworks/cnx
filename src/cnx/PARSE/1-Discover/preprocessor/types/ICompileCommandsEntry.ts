/**
 * One compile_commands.json entry, its shape checked
 * (`CompileCommandsShape`): a file and its command, as clang's
 * specification writes it, `command` or `arguments`
 */
interface ICompileCommandsEntry {
  readonly directory?: string;
  readonly file: string;
  readonly command?: string;
  readonly arguments?: readonly string[];
  /** The line of the database its entry starts on, 1-based */
  readonly line: number;
  /** The column on that line its entry starts at, 0-based */
  readonly column: number;
}

export default ICompileCommandsEntry;
