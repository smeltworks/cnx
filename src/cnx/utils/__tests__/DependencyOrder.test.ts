/**
 * ADR-030 (#2275): the order that puts each thing after everything it needs,
 * and the chain by which one thing needs another.
 */
import { describe, expect, it } from "vitest";
import DependencyOrder from "../DependencyOrder";

function needsOf(
  entries: Record<string, readonly string[]>,
): ReadonlyMap<string, readonly string[]> {
  return new Map(Object.entries(entries));
}

/** The names in rank order */
function ordered(needs: ReadonlyMap<string, readonly string[]>): string[] {
  return [...DependencyOrder.rank(needs)]
    .sort((a, b) => a[1] - b[1])
    .map((entry) => entry[0]);
}

describe("DependencyOrder", () => {
  describe("rank", () => {
    it("keeps the listed order where nothing needs a name below it", () => {
      expect(
        ordered(needsOf({ a: [], b: ["a"], c: ["a", "b"], d: [] })),
      ).toEqual(["a", "b", "c", "d"]);
    });

    it("moves a name below every name it needs, and moves nothing else", () => {
      expect(
        ordered(
          needsOf({ total: ["part"], aside: [], part: ["count"], count: [] }),
        ),
      ).toEqual(["count", "part", "total", "aside"]);
    });

    it("places a name once when two names need it", () => {
      expect(
        ordered(
          needsOf({ port: ["keel"], starboard: ["keel", "port"], keel: [] }),
        ),
      ).toEqual(["keel", "port", "starboard"]);
    });

    it("places a needed name that no entry lists", () => {
      expect(ordered(needsOf({ a: ["elsewhere"] }))).toEqual([
        "elsewhere",
        "a",
      ]);
    });

    it("gives every name on a chain back to itself a place, once", () => {
      const rank = DependencyOrder.rank(
        needsOf({ a: ["b"], b: ["c"], c: ["a"], own: ["own"] }),
      );

      expect([...rank.keys()].sort()).toEqual(["a", "b", "c", "own"]);
      expect(new Set(rank.values()).size).toBe(4);
    });
  });

  describe("chain", () => {
    const needs = needsOf({
      a: ["b"],
      b: ["aside", "c"],
      c: ["a"],
      aside: [],
      beside: ["a"],
      own: ["own"],
    });

    it("is the two names where one needs the other", () => {
      expect(DependencyOrder.chain(needs, "a", "b")).toEqual(["a", "b"]);
    });

    it("goes through the names between, and past one that leads nowhere", () => {
      expect(DependencyOrder.chain(needs, "a", "c")).toEqual(["a", "b", "c"]);
      expect(DependencyOrder.chain(needs, "b", "a")).toEqual(["b", "c", "a"]);
    });

    it("is null where the first does not need the second", () => {
      // NEGATIVE CONTROL: `beside` needs `a`, and nothing needs `beside`
      expect(DependencyOrder.chain(needs, "a", "beside")).toBeNull();
      expect(DependencyOrder.chain(needs, "aside", "a")).toBeNull();
      expect(DependencyOrder.chain(needs, "nowhere", "a")).toBeNull();
    });

    it("is the name alone from a name to itself", () => {
      expect(DependencyOrder.chain(needs, "own", "own")).toEqual(["own"]);
    });
  });

  describe("inRankedPlaces", () => {
    const rankOf = (item: { rank: number | null }) => item.rank;

    it("puts the ranked items in rank order", () => {
      const items = [
        { name: "total", rank: 2 },
        { name: "part", rank: 1 },
        { name: "count", rank: 0 },
      ];

      expect(
        DependencyOrder.inRankedPlaces(items, rankOf).map((item) => item.name),
      ).toEqual(["count", "part", "total"]);
    });

    it("leaves an item with no rank where it stood", () => {
      const items = [
        { name: "total", rank: 5 },
        { name: "register", rank: null },
        { name: "count", rank: 3 },
        { name: "other register", rank: null },
        { name: "part", rank: 4 },
      ];

      expect(
        DependencyOrder.inRankedPlaces(items, rankOf).map((item) => item.name),
      ).toEqual(["count", "register", "part", "other register", "total"]);
    });

    it("keeps the order of items of one rank, and of no items", () => {
      const items = [
        { name: "first", rank: 0 },
        { name: "second", rank: 0 },
      ];

      expect(
        DependencyOrder.inRankedPlaces(items, rankOf).map((item) => item.name),
      ).toEqual(["first", "second"]);
      expect(DependencyOrder.inRankedPlaces([], rankOf)).toEqual([]);
    });
  });
});
