/** What a run was asked for, as its arguments say it. */
interface ITestRunArguments {
  /** Write the `.expected` files first */
  readonly isUpdate: boolean;
  /** Compile and run nothing */
  readonly isTranspileOnly: boolean;
  /** The folders and the tests to run, absolute: `tests/` when none is given */
  readonly paths: readonly string[];
  /** The options that the runner does not have */
  readonly unknown: readonly string[];
}

export default ITestRunArguments;
