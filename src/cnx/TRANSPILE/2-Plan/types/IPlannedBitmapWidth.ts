/**
 * ADR-034: the width a whole-bitmap operation's result is at. 2.3 converts
 * the result of each operation it computes to the bitmap's backing type,
 * and masks it to the width where the width is narrower than that type. A
 * `+`, `-` or `*` that saturates at the width is ADR-044's helper instead
 * (`IPlannedBitmapOperation.saturatesAt`).
 */
interface IPlannedBitmapWidth {
  /** The bitmap's backing C type, `uint8_t` */
  readonly cType: string;
  /**
   * The mask that reduces a value to the bitmap's width where the width is
   * narrower than its backing type (`0xFFFFFFU` for a `bitmap24` in a
   * `uint32_t`); null where the conversion to the backing type reduces it
   */
  readonly widthMask: string | null;
}

export default IPlannedBitmapWidth;
