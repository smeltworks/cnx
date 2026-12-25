/**
 * Unit tests for WalkCount: each way through a collection counts once,
 * however it is spelled, and what reaches one entry does not count.
 */
import { describe, expect, it } from "vitest";
import WalkCount from "../__testUtils__/WalkCount";

describe("WalkCount", () => {
  const list = [1, 2, 3];
  const set = new Set(list);
  const map = new Map(list.map((entry) => [entry, entry]));

  it.each([
    ["a for...of over a list", () => eachOf(list)],
    ["a spread of a list", () => [...list]],
    ["a set made of a list", () => new Set(list)],
    ["a search of a list", () => list.includes(3)],
    [
      "a sum of a list from its end",
      () => list.reduceRight((sum, each) => sum + each),
    ],
    ["a flattened copy of a list", () => list.flat()],
    ["a list a shorter one takes in", () => [0].slice(1).concat(list)],
    ["a list in a shorter one", () => [list].flat()],
    ["a list for a shorter one's entry", () => [0].flatMap(() => list)],
    ["a for...of over a set", () => eachOf(set)],
    ["a copy of a set", () => new Set(set)],
    ["a set's forEach", () => set.forEach(Number)],
    ["a for...of over a map", () => eachOf(map)],
    ["a spread of a map's values", () => [...map.values()]],
  ])("counts %s, where it holds enough entries", (_what, run) => {
    expect(WalkCount.during(run, 3).walks).toBe(1);
    expect(WalkCount.during(run, 4).walks).toBe(0);
  });

  it("counts nothing that reaches one entry", () => {
    const { walks } = WalkCount.during(() => {
      const grown = [1, 2, 3];
      grown.push(4);
      set.add(3).delete(4);
      map.set(3, 3);
      return [grown.pop(), grown.at(0), grown[1], set.has(2), map.get(3)];
    }, 0);
    expect(walks).toBe(0);
  });

  it("returns what runs returns, and leaves each function as it was", () => {
    const functionsNow = () =>
      [Array.prototype, Set.prototype, Map.prototype].flatMap((prototype) =>
        Reflect.ownKeys(prototype).map(
          (name): unknown =>
            Object.getOwnPropertyDescriptor(prototype, name)?.value,
        ),
      );
    const before = functionsNow();
    expect(WalkCount.during(() => list.concat(4), 3)).toEqual({
      result: [1, 2, 3, 4],
      walks: 1,
    });
    const after = functionsNow();
    expect(after).toHaveLength(before.length);
    expect(after.every((each, place) => each === before[place])).toBe(true);
  });
});

/** Goes through `entries` as a loop does */
function eachOf(entries: Iterable<unknown>): unknown {
  let last: unknown;
  for (const entry of entries) last = entry;
  return last;
}
