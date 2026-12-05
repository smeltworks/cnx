import type IBitmapFieldSymbol from "./symbols/IBitmapFieldSymbol";

/**
 * A bitmap field declared under a name an earlier field of the same bitmap
 * already has (ADR-034, E0953, #2584).
 *
 * 1.3 Declare decides that a name repeats, when it meets the repeat, and pairs
 * the repeat with the field that declared the name first. 2.1 Analyze reads
 * the pair. It does not look the name up again, so the question "which field
 * came first?" is answered in one place.
 *
 * Both are the field symbols themselves, not copies of their span and bits:
 * restating a field's layout beside it is what `IBitmapFieldLayout` was
 * written to end (#1486).
 */
interface IRepeatedBitmapField {
  /** The repeat, with its own span and bits */
  readonly field: IBitmapFieldSymbol;

  /** The field that declared the name first, which the bitmap's `fields` keeps */
  readonly first: IBitmapFieldSymbol;
}

export default IRepeatedBitmapField;
