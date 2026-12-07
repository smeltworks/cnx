import type IBitmapFieldLayout from "../types/IBitmapFieldLayout";

/**
 * How the bits one bitmap field occupies are written out: `bit 3` for a
 * one-bit field, `bits 1-3` for a wider one (ADR-034, LSB-first).
 *
 * #2584 review: the phrase was built in more than one place, so a change to
 * one would leave the others describing the same field differently. Two of
 * them reach output: E0953's message, and `generateBitmapHeader`'s bitmap
 * comment, which covers a generated header and a scope's bitmaps in the `.c`.
 * `BitmapCommentUtils` uses it too, but its text never reaches a generated
 * file (#2658). What follows the phrase (a width in brackets, or nothing)
 * differs between callers and stays with each of them.
 */
class BitRangeText {
  static of(layout: IBitmapFieldLayout): string {
    if (layout.width === 1) {
      return `bit ${layout.offset}`;
    }
    return `bits ${layout.offset}-${layout.offset + layout.width - 1}`;
  }
}

export default BitRangeText;
