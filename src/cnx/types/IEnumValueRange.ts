/**
 * What an enum's member values span (ADR-034, #2583), settled once by 1.4
 * Resolve from the values it settled: the facts a bitmap field typed by the
 * enum is judged and read by.
 */
interface IEnumValueRange {
  /** The lowest member value: where a clamp into the enum starts */
  readonly lowest: number;
  /** The highest member value; a field must hold it (E0951) */
  readonly highest: number;
  /**
   * Whether some member has each value from `lowest` to `highest`: what a
   * field's read, and a value known only at run time written to a whole
   * bitmap, is clamped into. A field whose enum is not has no clamp that
   * lands on a member, so it is never read (E0952), and such a write is
   * E0428.
   */
  readonly contiguous: boolean;
  /**
   * The fewest bits that hold every member (`LengthProperty.enumBits`), at
   * least one: what E0951 says a field needs, and what an enum's width is
   * measured as. Null when a member is negative, which E0894 rejects.
   */
  readonly bits: number | null;
}

export default IEnumValueRange;
