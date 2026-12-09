/**
 * ADR-034 (#2583): a value known only at run time written to a whole bitmap,
 * or a compound assignment's result, clamped field by field to each
 * enum-typed field's nearest member. 2.3 passes the value through `helper`
 * once per field, so the value is evaluated once.
 */
interface IPlannedBitmapClamp {
  /** The helper for the bitmap's backing type, `cnx_clamp_enum_field_u8` */
  readonly helper: string;
  /** The bitmap's backing C type, `uint8_t`: a compound result is cast to it */
  readonly cType: string;
  /**
   * The mask that reduces a value to the bitmap's width where the width is
   * narrower than its backing type (`0xFFFFFFU` for a `bitmap24` in a
   * `uint32_t`), so a carry out of the top bit is dropped; null where the
   * conversion to the backing type drops it
   */
  readonly widthMask: string | null;
  /**
   * Each enum-typed field a value can hold a non-member in, from the lowest
   * bit up: its mask at bit 0, and its offset, each a `U` literal (`0x3U`,
   * `2U`), and its enum's run table and the table's length. A field whose
   * enum has no gap, runs from 0 and fills it is never clamped, so it is not
   * here.
   */
  readonly fields: readonly {
    readonly mask: string;
    readonly offset: string;
    readonly runs: string;
    readonly length: string;
  }[];
}

export default IPlannedBitmapClamp;
