// cspell:ignore Reservedx
/**
 * Whether a bitmap field's name marks a gap: bits the layout holds but no
 * field means. ADR-034 spells a gap `Reserved`, and a gap that occurs more
 * than once `Reserved1`, `Reserved2`. So a gap is that word followed by
 * digits only. The word may be in any case, since SVD files spell it
 * `RESERVED`.
 *
 * #2584 review: this is the one test of that, so the rules that treat a gap
 * differently use the same set of names. E0953's hint numbers only a gap, and
 * #2591 will make a gap unwritable. A name that only starts with the word,
 * such as `ReservedBits` or `Reservedx`, is a field. Telling it to number
 * itself would turn a field into unwritable bits.
 */
class ReservedGapName {
  private static readonly PATTERN = /^(reserved)\d*$/i;

  /**
   * The gap's word as the source spelled it, without its number (`RESERVED`
   * for `RESERVED3`), or null when the name is not a gap.
   */
  static wordOf(name: string): string | null {
    return ReservedGapName.PATTERN.exec(name)?.[1] ?? null;
  }
}

export default ReservedGapName;
