/**
 * #2655: docs/error-codes.md's ADR column, read once. ErrorCodeRegistry
 * builds it; error-codes:check reports its faults, and the matrix gate both
 * reports them and reads which codes each ADR is given from it.
 *
 * A code whose cell has a fault is given to no ADR, and its fault is the one
 * report about it: the gate neither asks a table of an ADR the cell misspells
 * nor reports, after the fault, that a table is missing or misplaced.
 */
class AdrColumn {
  /**
   * @param adrsByCode each code whose cell has no fault, and the ADR numbers
   *   (`017`) its cell lists in ascending order; none for `—`
   * @param faultyCodes each code whose cell has a fault
   * @param retiredCodes each code the registry retires
   * @param faults what is wrong with each faulty cell
   */
  constructor(
    private readonly adrsByCode: ReadonlyMap<string, readonly string[]>,
    private readonly faultyCodes: ReadonlySet<string>,
    private readonly retiredCodes: ReadonlySet<string>,
    readonly faults: readonly string[],
  ) {}

  /** The ADR numbers `code`'s cell lists, ascending; none for `—` or a fault */
  adrsOf(code: string): readonly string[] {
    return this.adrsByCode.get(code) ?? [];
  }

  /** The codes whose cell lists `adr` (`034`), in the registry's order */
  codesGivenTo(adr: string): string[] {
    return [...this.adrsByCode]
      .filter(([, adrs]) => adrs.includes(adr))
      .map(([code]) => code);
  }

  /** Whether the registry has a row for `code` */
  lists(code: string): boolean {
    return this.adrsByCode.has(code) || this.faultyCodes.has(code);
  }

  /** Whether `code`'s cell has a fault, which `faults` reports */
  hasFault(code: string): boolean {
    return this.faultyCodes.has(code);
  }

  /** Whether the registry retires `code` */
  isRetired(code: string): boolean {
    return this.retiredCodes.has(code);
  }
}

export default AdrColumn;
