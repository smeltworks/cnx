/**
 * ADR-034: the unsigned type one whole-bitmap operation is computed in, and
 * which of its operands are converted to it. 2.1 decides it once
 * (`WholeBitmapOperation.computedOf`); 2.1's known-bits fold computes in it
 * and 2.2 plans the conversions from it, so neither decides it again.
 */
interface IComputedOperation {
  /** The width of the unsigned type, in bits: 32 or 64 */
  readonly bits: number;
  /**
   * One entry per operand, in source order, a compound's target first:
   * whether 2.3 converts it to the type. A shift's count is not converted,
   * and neither is a float, which C then converts as it would without the
   * cast. An integer of unknown width, such as a C macro cnx cannot read, is
   * converted, the operation computed in 64 bits.
   */
  readonly converted: ReadonlyArray<boolean>;
  /**
   * Every value operand is converted, so the fold knows the type C computes
   * the operation in. When one is not, a float, the fold knows only the
   * operation's exact value on constants.
   */
  readonly complete: boolean;
  /**
   * Per operator of an operation's level: for a shift of the level's first
   * operand, the width its constant amount must stay below, the shifted
   * value's own, as E0873 judges it (`ShiftedWidth`). Null, or no entry --
   * a compound has none -- where the shifted value is the bitmap's: the
   * fold then uses the bitmap's width.
   */
  readonly shiftWidths: ReadonlyArray<number | null>;
}

export default IComputedOperation;
