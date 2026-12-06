/**
 * ADR-034 (#2583): a value known only at run time written to a whole bitmap,
 * or a compound assignment's result, clamped field by field into each enum-typed field's enum (owner ruling,
 * 2026-12-05). 2.3 passes the value through `helper` once per field, so the
 * value is evaluated once.
 */
interface IPlannedBitmapClamp {
  /** The helper for the bitmap's backing type, `cnx_clamp_enum_field_u8` */
  readonly helper: string;
  /** The bitmap's backing C type, `uint8_t`: a compound result is cast to it */
  readonly cType: string;
  /**
   * Each enum-typed field a value can hold a non-member in, from the lowest
   * bit up: its mask and its enum's lowest and highest members, each in
   * place and spelled as a `U` literal (`0xCU`, `0x0U`, `0x8U`). A field
   * whose enum runs from 0 and fills it is never clamped, so it is not here.
   */
  readonly fields: readonly {
    readonly mask: string;
    readonly lowest: string;
    readonly highest: string;
  }[];
}

export default IPlannedBitmapClamp;
