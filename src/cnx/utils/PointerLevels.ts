/**
 * The pointers a C or C++ declarator spells, as the qualifiers written after
 * each `*`, outermost first: `Dev *const *slot` is `[["const"], []]`. One
 * reading of them for a declaration read from its header's tree and for a
 * parameter read from the text of a function pointer's type.
 */
class PointerLevels {
  /**
   * A parameter's type: `baseType` with one `*` for each pointer level, and
   * the qualifiers written after each `*` but the last: `Dev *const *slot`
   * is `Dev* const*`, which says the callee stores no handle through it.
   * The last level's are the parameter's own, which its caller passes a copy
   * of.
   */
  static typeOf(
    baseType: string,
    levels: ReadonlyArray<readonly string[]>,
  ): string {
    return levels
      .map((qualifiers, index) => {
        const kept =
          index === levels.length - 1 ? [] : PointerLevels.cv(qualifiers);
        return kept.length === 0 ? "*" : `* ${kept.join(" ")}`;
      })
      .reduce((type, level) => type + level, baseType);
  }

  /**
   * A type with the leading qualifiers its declaration writes before it and
   * the lowering keeps apart: `const char*` for a `char*` that is `const`
   */
  static qualified(
    type: string,
    isConst: boolean,
    isVolatile: boolean,
  ): string {
    return `${isConst ? "const " : ""}${isVolatile ? "volatile " : ""}${type}`;
  }

  /**
   * Whether a declarator's last `*` is `* const`: the pointer it declares is
   * itself const (`typedef const char* const fixed_name_t`)
   */
  static endInConst(levels: ReadonlyArray<readonly string[]>): boolean {
    return PointerLevels.cv(levels.at(-1) ?? []).includes("const");
  }

  /**
   * `const` and `volatile` among a declarator's qualifiers, GCC's spellings
   * (`__const`, `__volatile__`) as the standard's; `restrict` and the rest
   * say nothing about a write
   */
  static cv(qualifiers: readonly string[]): string[] {
    return qualifiers
      .map((qualifier) => PointerLevels.withoutUnderscores(qualifier))
      .filter((word) => word === "const" || word === "volatile");
  }

  /** `word` without the underscores GCC puts before and after it */
  private static withoutUnderscores(word: string): string {
    let start = 0;
    let end = word.length;
    while (start < end && word[start] === "_") start++;
    while (end > start && word[end - 1] === "_") end--;
    return word.slice(start, end);
  }
}

export default PointerLevels;
