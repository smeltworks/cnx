/**
 * Reading a declared type as WRITTEN, before any resolution.
 *
 * #1322: pass 2.1 handles type texts constantly -- `u8[4]`, `Color`,
 * `this.Mode`, `string<16>` -- and three analyzers had each written
 * `text.replace(/\[.*$/, "")` to get at the base name. One decision, three
 * homes, and the regex backtracks: `.*$` after a literal `[` is super-linear
 * on a long text with no closing bracket.
 *
 * Both problems have the same fix. These do the work with `indexOf` and
 * `slice`, which is linear and cannot backtrack, and they are the one place
 * the shape of a type text is interpreted.
 *
 * `OperandTypeResolver.elementType` is deliberately NOT folded in: it removes
 * ONE dimension from the middle (`u8[2][3]` -> `u8[3]`, what a subscript
 * does), which is a different question from "what is the base name".
 */
class TypeText {
  /**
   * The type without any array dimensions: `u8[4][2]` -> `u8`, `Color` ->
   * `Color`. A text with no `[` is returned unchanged.
   */
  static withoutDimensions(typeText: string): string {
    const open = typeText.indexOf("[", TypeText.afterMembers(typeText));
    return open < 0 ? typeText : typeText.slice(0, open);
  }

  /**
   * How many dimensions the text writes: `u8[4][2]` -> 2, `Buf` -> 0. A
   * dimension's own brackets (`u8[sizes[1]]`) are inside it, not another.
   */
  static dimensionCount(typeText: string): number {
    let count = 0;
    let depth = 0;
    for (const character of typeText.slice(TypeText.afterMembers(typeText))) {
      if (character === "[") {
        if (depth === 0) count += 1;
        depth += 1;
      } else if (character === "]") {
        depth -= 1;
      }
    }
    return count;
  }

  /**
   * Where a type's own dimensions can start: past the members of a struct
   * with no name, whose brackets are theirs (#1609)
   */
  private static afterMembers(typeText: string): number {
    return typeText.lastIndexOf("}") + 1;
  }
}

export default TypeText;
