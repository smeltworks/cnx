/**
 * Items in a diagnostic's prose: `'a'`, `'a' and 'b'`, `'a', 'b' and 'c'`,
 * and past `most`, `'a', 'b' and 3 more`.
 */
class ProseList {
  /** `names`, each quoted */
  static of(names: readonly string[], most = Infinity): string {
    return ProseList.join(
      names.map((name) => `'${name}'`),
      most,
    );
  }

  /** `items` as they are written */
  static join(items: readonly string[], most = Infinity): string {
    if (items.length > most) {
      return `${items.slice(0, most).join(", ")} and ${items.length - most} more`;
    }
    if (items.length <= 1) return items.join("");
    return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
  }
}

export default ProseList;
