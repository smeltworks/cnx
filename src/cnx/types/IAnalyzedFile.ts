import type IClampedBitmapWrites from "./IClampedBitmapWrites";
import type IEvaluations from "./IEvaluations";
import type IValuePositions from "./IValuePositions";
import type IWholeBitmapOperations from "./IWholeBitmapOperations";
import type IProgramSyntax from "./syntax/IProgramSyntax";

/**
 * What the run keeps of one file once 2.1 Analyze is done with it (#1932).
 *
 * Plain data only: 2.2 Plan and 2.3 Render read `program`, and the parse tree
 * and token stream 1.2 produced are released before either begins, so nothing
 * after 2.1 can reach them.
 */
interface IAnalyzedFile {
  readonly program: IProgramSyntax;
  readonly declarationCount: number;
  /**
   * Where 2.1 found each value standing (#1991), which 2.2 plans from; null
   * when 2.1 analyzed nothing (parse-only mode) or stopped on an error
   */
  readonly valuePositions: IValuePositions | null;
  /**
   * ADR-034 (#2583): the writes 2.1 found to a whole bitmap with a field
   * typed by an enum, which 2.2 clamps field by field; null when
   * `valuePositions` is
   */
  readonly clampedBitmapWrites: IClampedBitmapWrites | null;
  /**
   * ADR-034: the file's whole-bitmap operations 2.1 decided, which 2.2
   * computes at each bitmap's width; null when `valuePositions` is
   */
  readonly wholeBitmapOperations: IWholeBitmapOperations | null;
  /**
   * #1754: 2.1's evaluations, the type every operation in the file runs at;
   * null when an error stopped the analysis
   */
  readonly evaluations: IEvaluations | null;
}

export default IAnalyzedFile;
