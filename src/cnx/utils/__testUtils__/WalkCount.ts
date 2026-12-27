import CallCount from "./CallCount";

/**
 * What reaches one entry of a list, a set or a map, or none. Each other
 * function of the three goes through the entries, so one that a later
 * version of JavaScript adds counts until it is named here
 */
const REACHES_ONE_ENTRY: ReadonlySet<PropertyKey> = new Set([
  "add",
  "at",
  "clear",
  "constructor",
  "delete",
  "get",
  "has",
  "pop",
  "push",
  "set",
]);

/**
 * The functions of `prototype` that go through what they are called on, the
 * iterator that a `for...of`, a spread and a `new Set` ask for among them
 */
function walksOf<Collection extends object>(
  prototype: Collection,
): (keyof Collection)[] {
  return (Reflect.ownKeys(prototype) as (keyof Collection)[]).filter(
    (name) =>
      !REACHES_ONE_ENTRY.has(name) &&
      typeof Object.getOwnPropertyDescriptor(prototype, name)?.value ===
        "function",
  );
}

/**
 * How often a large collection is gone through while something runs. Work
 * that scans one again for each of its entries makes as many walks as there
 * are entries, and work that looks each entry up makes a few, whatever their
 * number: a test bounds the walks for the reasons `CallCount` gives.
 *
 * A walk counts by the function that goes through the collection, whichever
 * it is. What calls no function of the collection is not seen: a loop over a
 * list's indexes, and a built-in that reads one by itself, as
 * `JSON.stringify` does.
 */
class WalkCount {
  /**
   * What `run` returns, and how often it goes through a list, a set or a map
   * that holds `size` entries or more, or a shorter list's function gives it
   * a list of that many, as `concat` and `flatMap` may
   */
  static during<Result>(
    run: () => Result,
    size: number,
  ): { result: Result; walks: number } {
    // The lists innermost: CallCount goes through lists to count the others
    const lists = () =>
      CallCount.during(
        run,
        Array.prototype,
        walksOf(Array.prototype),
        (list, given) =>
          list.length >= size || (Array.isArray(given) && given.length >= size),
      );
    const sets = () =>
      CallCount.during(
        lists,
        Set.prototype,
        walksOf(Set.prototype),
        (set) => set.size >= size,
      );
    const maps = CallCount.during(
      sets,
      Map.prototype,
      walksOf(Map.prototype),
      (map) => map.size >= size,
    );
    const inSets = maps.result;
    const inLists = inSets.result;
    return {
      result: inLists.result,
      walks: inLists.calls + inSets.calls + maps.calls,
    };
  }
}

export default WalkCount;
