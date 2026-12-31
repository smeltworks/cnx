/**
 * The order that puts each thing after everything it needs, and the chain by
 * which one thing needs another (ADR-030, #2275).
 *
 * A scope declares its members in any order (ADR-016), and C defines a thing
 * before what is made from it: a struct before the struct that holds it, a
 * variable before the variable declared from it. One that needs itself,
 * directly or through others, has no such order.
 */
class DependencyOrder {
  /**
   * Each name's place, in the order `needs` lists them, moved below every
   * name it needs. One on a chain that leads back to itself is placed where
   * the chain is met: it is an error, and has no order.
   */
  static rank(
    needs: ReadonlyMap<string, readonly string[]>,
  ): ReadonlyMap<string, number> {
    const rankByName = new Map<string, number>();
    const entered = new Set<string>();
    const place = (name: string): void => {
      if (entered.has(name)) return;
      entered.add(name);
      for (const needed of needs.get(name) ?? []) place(needed);
      rankByName.set(name, rankByName.size);
    };
    for (const name of needs.keys()) place(name);
    return rankByName;
  }

  /**
   * The names from `from` to `to`, each one needed by the one before it, or
   * null when `from` does not need `to`, itself or through others
   */
  static chain(
    needs: ReadonlyMap<string, readonly string[]>,
    from: string,
    to: string,
  ): readonly string[] | null {
    const seen = new Set<string>();
    const walk = (name: string): readonly string[] | null => {
      if (name === to) return [name];
      if (seen.has(name)) return null;
      seen.add(name);
      for (const needed of needs.get(name) ?? []) {
        const rest = walk(needed);
        if (rest !== null) return [name, ...rest];
      }
      return null;
    };
    return walk(from);
  }

  /**
   * `items` with the ranked ones in rank order, each standing where a ranked
   * one stood, so every other item keeps its place
   *
   * @param rankOf an item's rank, or null for one that keeps its place
   */
  static inRankedPlaces<T>(
    items: readonly T[],
    rankOf: (item: T) => number | null,
  ): T[] {
    const ranked = items
      .map((item) => ({ item, rank: rankOf(item) }))
      .filter(
        (entry): entry is { item: T; rank: number } => entry.rank !== null,
      )
      .sort((a, b) => a.rank - b.rank);
    let next = 0;
    return items.map((item) => {
      if (rankOf(item) === null) return item;
      next += 1;
      return ranked[next - 1].item;
    });
  }
}

export default DependencyOrder;
