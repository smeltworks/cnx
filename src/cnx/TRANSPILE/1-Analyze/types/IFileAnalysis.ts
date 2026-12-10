import type IClampedBitmapWrites from "../../../types/IClampedBitmapWrites";
import type ITranspileError from "../../../types/ITranspileError";
import type IValuePositions from "../../../types/IValuePositions";
import type TExpression from "../../../types/syntax/TExpression";
import type IWholeBitmapOperations from "../../../types/IWholeBitmapOperations";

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
  /**
   * ADR-034 (#2583): the writes to a whole bitmap with a field typed by an
   * enum, which 2.2 clamps field by field; null when an error stopped the
   * analysis
   */
  readonly clampedBitmapWrites: IClampedBitmapWrites | null;
  /**
   * ADR-034: the file's whole-bitmap operations, which 2.2 computes at each
   * bitmap's width; null when an error stopped the analysis
   */
  readonly wholeBitmapOperations: IWholeBitmapOperations | null;
}

export default IFileAnalysis;
