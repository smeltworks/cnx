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
   * written without one, which holds an integer. Only E0950's message and
   * the resolution of `enumType` read it.
   */
  readonly typeName: string | null;

  /**
   * The cnx enum the field holds, resolved once against the enums the file
   * sees (`DeclaredTypeFacts.resolveFieldEnums`), so one declared in an
   * included file counts. Null for a field without a type, which holds an
   * integer, and for a type that names no cnx enum, which is E0950. Every
   * pass asks this, never `typeName`, whether a field holds an enum.
   */
  readonly enumType: string | null;
}

export default IBitmapFieldProjection;
