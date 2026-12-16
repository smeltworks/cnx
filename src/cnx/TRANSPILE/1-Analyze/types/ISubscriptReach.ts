import type IConstantEnvironment from "../../../utils/types/IConstantEnvironment";
import type IAnalysisContext from "./IAnalysisContext";

/** How one subscript of a chain is walked (`VariableParts.reach`) */
interface ISubscriptReach {
  /** Whether it reaches every element, bit or character, as a loop that writes them all does */
  readonly every: boolean;
  readonly context: IAnalysisContext;
  /** The constants the file sees, for a start or a width that folds */
  readonly env: IConstantEnvironment;
}

export default ISubscriptReach;
