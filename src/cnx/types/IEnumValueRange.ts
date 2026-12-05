/**
 * What an enum's member values span (ADR-034, #2583), settled once by 1.4
 * Resolve from the values it settled: the facts a bitmap field typed by the
 * enum is judged and read by.
 */
interface IEnumValueRange {
  /** The highest member value; a field must hold it (E0951) */
  readonly highest: number;
  /**
   * Whether some member has each value from 0 to `highest`. A field whose
   * enum does not is never read (E0952); one that does, and is wider than
   * `highest` needs, reads back clamped to it.
   */
  readonly complete: boolean;
  /**
   * The fewest bits that hold every member (`LengthProperty.enumBits`), at
   * least one: what E0951 says a field needs, and what an enum's width is
   * measured as. Null when a member is negative, which E0894 rejects.
   */
  readonly bits: number | null;
}

export default IEnumValueRange;
