import type TAnalysisTool from "./TAnalysisTool";

/** What a run of `validate:c` was asked for. */
interface IValidateOptions {
  /** The checks to run, in the order their reports are printed in. */
  readonly tools: readonly TAnalysisTool[];
  /** MISRA analyzes every file, whatever it remembers (`MisraRun`). */
  readonly full: boolean;
}

export default IValidateOptions;
