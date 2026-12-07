// cspell:ignore Reservedx
/**
 * Whether a bitmap field's name marks a gap: bits the layout holds but no
 * field means. ADR-034 ("`Reserved` Fields") calls such a field a `Reserved`
 * field: one named exactly `Reserved`, or `Reserved` followed only by digits
 * (`Reserved1`, `Reserved2`), matched case-sensitively. `RESERVED`,
 * `reserved` and `ReservedBits` are ordinary fields.
 *
 * Why case-sensitive: field names compare case-sensitively (ADR-034), so one
 * spelling has one meaning. A write that changes a `Reserved` bit is E0957
 * (planned, #2591), and the narrower set is the safe one for a write ban: a
 * field that only looks like a gap stays writable. The importer names the
 * gaps it finds `Reserved<N>` (ADR-072), so the register bitmaps it generates
 * have their gaps either way.
 *
 * #2584 review: this is the one test of a gap, so every rule that treats a gap
 * differently uses the same set of names. E0953's hint numbers only a gap, and
 * E0955 and E0957 will read this test too. A name that only starts with the
 * word, such as `ReservedBits` or `Reservedx`, is a field: telling it to
 * number itself would turn a field into unwritable bits.
 */
class ReservedGapName {
  private static readonly WORD = "Reserved";
  // Built from WORD, so the gap word is spelled once (#2584 review)
  private static readonly PATTERN = new RegExp(`^${ReservedGapName.WORD}\\d*$`);

  static isGap(name: string): boolean {
    return ReservedGapName.PATTERN.test(name);
  }

  /**
   * The first `count` numbered gap names, `Reserved1` upward, that `taken`
   * does not hold, so renaming gaps to them never repeats a name.
   */
  static unusedNumberedNames(
    taken: { has(name: string): boolean },
    count: number,
  ): string[] {
    const names: string[] = [];
    for (let number = 1; names.length < count; number++) {
      const name = `${ReservedGapName.WORD}${number}`;
      if (!taken.has(name)) {
        names.push(name);
      }
    }
    return names;
  }
}

export default ReservedGapName;
