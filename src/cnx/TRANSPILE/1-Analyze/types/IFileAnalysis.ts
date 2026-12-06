import type ITranspileError from "../../../types/ITranspileError";
import type IValuePositions from "../../../types/IValuePositions";
import type TExpression from "../../../types/syntax/TExpression";

/** What 2.1 finds in one file, and the value positions it hands on (#1991) */
interface IFileAnalysis {
  readonly errors: ITranspileError[];
  /** Where each value stands; null when an error stopped the analysis */
  readonly valuePositions: IValuePositions | null;
  /**
   * ADR-034 (#2583): each value known only at run time written to a whole
   * bitmap with a field typed by an enum, and the bitmap's C name, which 2.2
   * clamps field by field; null when an error stopped the analysis
   */
  readonly clampedBitmapWrites: ReadonlyMap<TExpression, string> | null;
}

export default IFileAnalysis;
