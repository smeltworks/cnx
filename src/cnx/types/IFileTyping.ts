import type IClampedBitmapWrites from "./IClampedBitmapWrites";
import type IEvaluations from "./IEvaluations";
import type IValuePositions from "./IValuePositions";
import type TExpression from "./syntax/TExpression";
import type IWholeBitmapOperations from "./IWholeBitmapOperations";

/**
 * #1754 review: a file's 2.1 typing, handed to 2.2 and on to 2.3 as one
 * record. 2.1 decides every part of it after its walk of the file, and an
 * error that stops the analysis leaves the whole record out, so no part is
 * there without the others. A later typing artifact is one field here.
 */
interface IFileTyping {
  /** Where each value stands (#1991), which 2.2 plans from */
  readonly valuePositions: IValuePositions;
  /** The type every operation runs at, decided once (#1754) */
  readonly evaluations: IEvaluations;
  /**
   * Each subscript length that folds, folded once: 2.2 and 2.3 read it and
   * never fold a length again (third review of #2604)
   */
  readonly subscriptWidths: ReadonlyMap<TExpression, number>;
  /** ADR-034: the whole-bitmap operations, computed at each bitmap's width */
  readonly wholeBitmapOperations: IWholeBitmapOperations;
  /**
   * ADR-034 (#2583): the writes to a whole bitmap with a field typed by an
   * enum, which 2.2 clamps field by field
   */
  readonly clampedBitmapWrites: IClampedBitmapWrites;
  /**
   * #1498: each value the one type check judged of its place's own type,
   * keyed as it lands -- inside parentheses, and each arm of a conditional.
   * 2.2 reads it and never compares two types again (#2622).
   */
  readonly sameTypeValues: ReadonlySet<TExpression>;
}

export default IFileTyping;
