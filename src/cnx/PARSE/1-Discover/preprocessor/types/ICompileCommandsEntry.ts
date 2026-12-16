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
}

export default ICompileCommandsEntry;
