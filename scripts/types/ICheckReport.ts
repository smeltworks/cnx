import type IToolFailure from "./IToolFailure";

/** What one check of `batch-validate.ts` has to say. */
interface ICheckReport {
  /** What fails it. */
  readonly failures: readonly IToolFailure[];
  /** The files it could not analyze and that nobody claims it can. */
  readonly skipped: readonly IToolFailure[];
}

export default ICheckReport;
