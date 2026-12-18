import type ICodeGenSymbols from "../../../../types/ICodeGenSymbols";
import type IProgram from "../../../../types/IProgram";
import type IHeaderSetup from "../../../types/IHeaderSetup";
import type TranspileState from "../../../TranspileState";

/**
 * What `HeaderEmissionCapture.capture` reads for one file: the plan's `header`
 * (`PlanOptions.of` fills it in 2.2), the run's artifacts, and the file's warm
 * per-file state, handed in by `CodeGenWalker.captureHeader` rather than
 * reached for.
 */
interface IHeaderEmissionRequest extends IHeaderSetup {
  readonly sourcePath: string;
  readonly program: IProgram;
  /** The view `generate()` received, so the `.h` and the `.c` share one */
  readonly typeInput: ICodeGenSymbols;
  readonly state: TranspileState;
}

export default IHeaderEmissionRequest;
