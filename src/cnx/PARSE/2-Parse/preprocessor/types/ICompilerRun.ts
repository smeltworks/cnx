/** What a compiler's process is given beside its arguments */
interface ICompilerRun {
  /** What it reads on standard input; null for no input */
  readonly content: string | null;
  /** Where it runs */
  readonly cwd: string;
  readonly env?: NodeJS.ProcessEnv;
  /** Milliseconds it may print nothing before it is stopped */
  readonly silence?: number;
}

export default ICompilerRun;
