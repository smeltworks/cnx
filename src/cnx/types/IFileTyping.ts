import type IClampedBitmapWrites from "./IClampedBitmapWrites";
import type IEvaluations from "./IEvaluations";
import type IFunctionForwarding from "./IFunctionForwarding";
import type IHeldCPointer from "./IHeldCPointer";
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
  /**
   * #2776 review: each argument's C pointer, as 2.1 decided it once -- its C
   * type and depth, or null for a value C holds as no pointer -- keyed as it
   * is written inside its parentheses. E0895 and 2.2's `&` both read it, so
   * `&` is taken only where E0895 found the pointer one.
   */
  readonly heldCPointers: ReadonlyMap<TExpression, IHeldCPointer | null>;
  /**
   * ADR-029: each function that lands in a place whose C function type
   * spells a number another way than its own, keyed as it lands, with the
   * function cnx writes in the place's type to call it. 2.1 decides it with
   * the E0879 it stands in for; 2.2 names that function and 2.3 writes its
   * name where the value stands.
   */
  readonly forwardedFunctions: ReadonlyMap<TExpression, IFunctionForwarding>;
  /**
   * ADR-029: each name a C++ run's overloads share that stands where C++
   * picks no function by its place -- an operand of `==` or `!=`, an arm of
   * `?:` -- with the C type that picks the one its place takes: a pointer to
   * the place's function type. 2.1 decides it with the E0879 that judges the
   * name, and 2.3 casts the name to it.
   */
  readonly pickedOverloads: ReadonlyMap<TExpression, string>;
}

export default IFileTyping;
