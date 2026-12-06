import type ITranspileError from "../../../types/ITranspileError";
import type IValuePositions from "../../../types/IValuePositions";
import type TExpression from "../../../types/syntax/TExpression";

/** What 2.1 finds in one file, and the value positions it hands on (#1991) */
interface IFileAnalysis {
  readonly errors: ITranspileError[];
  /** Where each value stands; null when an error stopped the analysis */
  readonly valuePositions: IValuePositions | null;
  /**
   * Each subscript length that folds, folded once (`SubscriptWidth.ofProgram`,
   * third review of #2604); null when an error stopped the analysis
   */
  readonly subscriptWidths: ReadonlyMap<TExpression, number> | null;
}

export default IFileAnalysis;
