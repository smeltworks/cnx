/**
 * ADR-034: the width a whole-bitmap operation is computed at, wrapping. 2.3
 * converts each operation's result to the bitmap's backing type, and masks
 * it to the width where the width is narrower than that type.
 */
interface IPlannedBitmapWidth {
  /** The bitmap's backing C type, `uint8_t` */
  readonly cType: string;
  /**
   * The mask that reduces a value to the bitmap's width where the width is
   * narrower than its backing type (`0xFFFFFFU` for a `bitmap24` in a
   * `uint32_t`), so a carry out of the top bit is dropped; null where the
   * conversion to the backing type drops it
   */
  readonly widthMask: string | null;
  /**
   * The unsigned C type the operation is computed in before that
   * (`WholeBitmapOperation.computedBits`): `uint32_t`, or `uint64_t` for an
   * operand wider than 32 bits
   */
  readonly computedType: string;
}

export default IPlannedBitmapWidth;
