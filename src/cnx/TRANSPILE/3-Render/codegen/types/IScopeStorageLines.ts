/**
 * One variable or register of a scope as 2.3 wrote it, and a variable's
 * place among the variables of its scope (ADR-016, #2275).
 */
interface IScopeStorageLines {
  /**
   * A variable's place in the order C defines a scope's variables in, after
   * every variable its initializer or an array size names (2.2 reads it from
   * 1.4). Null for a register, which is declared from no variable and keeps
   * its place.
   */
  readonly rank: number | null;
  readonly lines: readonly string[];
}

export default IScopeStorageLines;
