import type IBitmapFieldLayout from "./IBitmapFieldLayout";

/**
 * One bitmap field as 1.4 Resolve projects it for every later pass: the bit
 * region it occupies, and the type it holds (ADR-034, #2583).
 *
 * The type is a second fact about the field, not about its bits, so it is
 * not on `IBitmapFieldLayout`, which `IBitmapFieldSymbol` extends: the symbol
 * carries the type as a `TType` 1.4 settles, and this carries the name it
 * settled to.
 */
interface IBitmapFieldProjection extends IBitmapFieldLayout {
  /**
   * The settled C name of the type the field names, or null for a field
   * written without one, which holds an integer. Whether that name is an
   * enum the file sees is `DeclaredTypeFacts.bitmapFieldEnum`'s answer.
   */
  readonly typeName: string | null;
}

export default IBitmapFieldProjection;
