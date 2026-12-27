/** Where and how a tool runs. What is left out is as for this process. */
interface IToolOptions {
  readonly cwd?: string;
  readonly env?: NodeJS.ProcessEnv;
  /** Whether a shell starts it, as Windows needs for npm's `.cmd` file */
  readonly shell?: boolean;
}

export default IToolOptions;
