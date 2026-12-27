/** Where a run writes its lines. `console` is one. */
interface ITestOutput {
  /** A problem of a test, and the last line, which counts them */
  log(line: string): void;
  /** Why the run did not start */
  error(line: string): void;
}

export default ITestOutput;
