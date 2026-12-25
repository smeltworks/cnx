/** What a tool left behind when it ended. */
interface IToolResult {
  /**
   * The exit status, or null when it did not end by itself. What it printed is
   * then cut off and answers nothing, however much of it there is.
   */
  readonly status: number | null;
  /** The signal that ended it, when one did */
  readonly signal: string | null;
  /** How it ended, in words */
  readonly end: string;
  /** Whether there is no such program */
  readonly isMissing: boolean;
  readonly stdout: string;
  readonly stderr: string;
}

export default IToolResult;
