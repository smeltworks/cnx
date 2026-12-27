/**
 * How a run of the test runner ended, for the tests of the runner. It is
 * beside the tests, as `npx knip` fails on a file in `scripts/types/` that
 * only tests import.
 */
interface ITestRunEnd {
  /** The exit code */
  readonly code: number;
  /** What it wrote for its reader: a problem each, and the last line */
  readonly log: readonly string[];
  /** Why it did not start */
  readonly errors: readonly string[];
}

export default ITestRunEnd;
