/**
 * What a C analysis tool found in one file, or why it could not analyze it, as
 * `batch-validate.ts` prints it. `ICheckReport` says whether that fails the
 * check.
 */
interface IToolFailure {
  /** The tool, as the `FAIL [tool]` or `SKIP [tool]` line names it. */
  readonly tool: string;
  /** The file the failure is in, or what the batch was over. */
  readonly file: string;
  /** What the tool printed; the report shows its first lines. */
  readonly message: string;
}

export default IToolFailure;
