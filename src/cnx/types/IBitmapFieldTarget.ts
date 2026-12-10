import type IBitmapFieldProjection from "./IBitmapFieldProjection";

/** ADR-034: the bitmap field an assignment target's final step names */
interface IBitmapFieldTarget {
  /** The bitmap the field belongs to */
  readonly bitmapType: string;
  readonly fieldName: string;
  /** The field's offset and width in the bitmap's backing value, and its type */
  readonly layout: IBitmapFieldProjection;
}

export default IBitmapFieldTarget;
