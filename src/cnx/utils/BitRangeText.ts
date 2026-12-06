import type IBitmapFieldLayout from "../types/IBitmapFieldLayout";

/**
 * How the bits one bitmap field occupies are written out: `bit 3` for a
 * one-bit field, `bits 1-3` for a wider one (ADR-034, LSB-first).
 *
 * #2584 review: the phrase was built in three places -- E0953's message, the
 * field comments in a generated `.c` file and the bitmap comment in a
 * generated header -- so a change to one would leave the others describing
 * the same field differently. What follows the phrase (a width in brackets,
 * or nothing) differs between them and stays with each caller.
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
