/** One failure a C analysis tool reports, as `batch-validate.ts` prints it. */
interface IToolFailure {
  /** The tool, as the `FAIL [tool]` line names it. */
  readonly tool: string;
  /** The file the failure is in, or what the batch was over. */
  readonly file: string;
  /** What the tool printed; the report shows its first lines. */
  readonly message: string;
}

export default IToolFailure;
