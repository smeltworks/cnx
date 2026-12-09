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
   * The enum's member values as runs of consecutive values, lowest first:
   * `{ G0, G2 <- 2, G3 }` is `[{ first: 0, last: 0 }, { first: 2, last: 3 }]`,
   * and an enum with no gap is one run, `lowest..highest`. A value known
   * only at run time is clamped to the nearest member by them: below the
   * lowest it becomes the lowest, above the highest the highest, and in a
   * gap the closer of the two members around it, the lower one on a tie
   * (ADR-034). Every clamp reads them, so the rule is decided once.
   */
  readonly runs: readonly { readonly first: number; readonly last: number }[];
  /**
   * The fewest bits that hold every member (`LengthProperty.enumBits`), at
   * least one: what E0951 says a field needs, and what an enum's width is
   * measured as. Null when a member is negative, which E0894 rejects.
   */
  readonly bits: number | null;
}

export default IEnumValueRange;
