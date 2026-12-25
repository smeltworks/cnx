/** One command of an analysis tool, and how the report names it. */
interface IToolCommand {
  /** The tool, as the `FAIL [tool]` line names it. */
  readonly tool: string;
  /** The file it checks, or what the batch is over. */
  readonly file: string;
  /** The program to run. */
  readonly command: string;
  readonly args: readonly string[];
  /** Milliseconds it may run before it is stopped. */
  readonly timeout: number;
}

export default IToolCommand;
