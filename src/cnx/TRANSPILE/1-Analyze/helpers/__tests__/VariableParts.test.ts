/**
 * Unit tests for VariableParts' paths (ADR-015): a part is a path of field
 * names and element segments, `[k]` for a constant index and `[*]` for any.
 */
import { describe, it, expect } from "vitest";
import VariableParts from "../VariableParts";
import type TType from "../../../../types/TType";

const U8: TType = { kind: "primitive", primitive: "u8" };

describe("VariableParts (ADR-015)", () => {
  describe("covers", () => {
    it.each([
      ["the whole variable covers every part", "", "pts.[0].x", true],
      ["a part covers itself", "pts.[0]", "pts.[0]", true],
      ["a part covers the parts under it", "pts.[0]", "pts.[0].x", true],
      ["a part covers no sibling", "pts.[0]", "pts.[1].x", false],
      ["a name is not a prefix of a longer name", "pts", "ptsOther", false],
      ["a part under another does not cover it", "pts.[0].x", "pts.[0]", false],
      ["every element covers each element", "pts.[*]", "pts.[2].x", true],
      ["one element does not cover the rest", "pts.[2]", "pts.[*]", false],
    ])("%s", (_case, path, part, expected) => {
      expect(VariableParts.covers(path, part)).toBe(expected);
    });
  });

  describe("elements split off an array of unknown size", () => {
    it("splits the element a constant index names, from the most specific part", () => {
      const splits = VariableParts.splits(
        ["g.[*].[*]", "g.[0].[*]"],
        ["g.[0].[1]"],
      );
      expect([...splits]).toEqual([["g.[0].[1]", "g.[0].[*]"]]);
    });

    it.each([
      ["a run-time index", "g.[*]"],
      ["an element already split off", "g.[0]"],
      ["another field", "h.[0]"],
    ])("splits nothing for %s", (_case, path) => {
      expect(VariableParts.splits(["g.[*]", "g.[0]"], [path])).toEqual([]);
    });

    it.each([
      ["the element split off, not [*]", ["g.[0]"], ["g.[0]"]],
      ["[*] for an element not split off", ["g.[1]"], ["g.[*]"]],
      ["every element at a run-time index", ["g.[*]"], ["g.[*]", "g.[0]"]],
      ["every element for the whole", [""], ["g.[*]", "g.[0]"]],
    ])("a read reaches %s", (_case, paths, expected) => {
      expect(VariableParts.reached(["g.[*]", "g.[0]"], paths)).toEqual(
        expected,
      );
    });

    it("narrows [*] to the element a path names", () => {
      expect(VariableParts.narrow("g.[*].x", "g.[3]")).toBe("g.[3].x");
      expect(VariableParts.narrow("g.[*].x", "g.[*]")).toBe("g.[*].x");
    });
  });

  describe("overlaps", () => {
    it.each([
      ["a read of the whole reads every part", "", "pts.[0].x", true],
      [
        "a read of a part reads the parts under it",
        "pts.[0]",
        "pts.[0].x",
        true,
      ],
      ["a read under a part reads that part", "pts.[0].x", "pts.[0]", true],
      ["a read of one element reads no other", "pts.[0].x", "pts.[1].x", false],
      ["any element reads each element", "pts.[*].x", "pts.[3].x", true],
      ["each element is read by any element", "pts.[3].x", "pts.[*].x", true],
      ["any element reads no other field", "pts.[*].x", "pts.[3].y", false],
    ])("%s", (_case, read, part, expected) => {
      expect(VariableParts.overlaps(read, part)).toBe(expected);
    });
  });

  describe("relativeTo", () => {
    it.each([
      ["a part, from the whole variable", "", "pts.[0].x", "pts.[0].x"],
      ["a part under a place, from that place", "pts.[0]", "pts.[0].x", "x"],
      ["the place itself", "pts.[0]", "pts.[0]", ""],
      ["an element, from any element", "pts.[*]", "pts.[4].x", "x"],
      ["a part under another place", "pts.[0]", "pts.[1].x", null],
      ["a place larger than the part", "pts.[0].x", "pts.[0]", null],
    ])("%s", (_case, outer, part, expected) => {
      expect(VariableParts.relativeTo(outer, part)).toBe(expected);
    });
  });

  describe("join and display", () => {
    it.each([
      ["", "x", "x"],
      ["pts", "", "pts"],
      ["pts", "[2]", "pts.[2]"],
      ["pts.[2]", "x", "pts.[2].x"],
    ])("joins '%s' and '%s' as '%s'", (outer, inner, expected) => {
      expect(VariableParts.join(outer, inner)).toBe(expected);
    });

    it.each([
      ["buf", "", "buf"],
      ["pts", "[2].x", "pts[2].x"],
      ["grid", "[1].[3]", "grid[1][3]"],
      ["rack", "spare.[0].width", "rack.spare[0].width"],
    ])("displays '%s' at '%s' as '%s'", (root, path, expected) => {
      expect(VariableParts.display(root, path)).toBe(expected);
    });
  });

  describe("summarize", () => {
    const undefinedOf =
      (...parts: string[]) =>
      (part: string) =>
        parts.includes(part);

    it("names each field of a struct nothing has written", () => {
      expect(
        VariableParts.summarize("", ["a", "b"], undefinedOf("a", "b")),
      ).toEqual(["a", "b"]);
    });

    it("names a member all of whose parts are unwritten by the member", () => {
      expect(
        VariableParts.summarize(
          "",
          ["inner.x", "inner.y", "n"],
          undefinedOf("inner.x", "inner.y", "n"),
        ),
      ).toEqual(["inner", "n"]);
    });

    it("names the parts of a member some of which are written", () => {
      expect(
        VariableParts.summarize(
          "",
          ["inner.x", "inner.y", "n"],
          undefinedOf("inner.y"),
        ),
      ).toEqual(["inner.y"]);
    });

    it("summarizes under a unit, an element of an array", () => {
      expect(
        VariableParts.summarize(
          "[1]",
          ["[0].a", "[0].b", "[1].a", "[1].b"],
          undefinedOf("[1].b", "[0].a"),
        ),
      ).toEqual(["[1].b"]);
    });
  });

  describe("commonPath", () => {
    it.each([
      [[], ""],
      [["a.b", "a.c"], "a"],
      [["[0].x", "[0].x"], "[0].x"],
      [["[*]", "[0]"], ""],
      [[""], ""],
    ])("of %j is %j", (paths, common) => {
      expect(VariableParts.commonPath(paths)).toBe(common);
    });
  });

  describe("declaredType", () => {
    it("wraps an element type in the dimensions 1.3 recorded apart", () => {
      expect(VariableParts.declaredType(U8, [4, "N"])).toEqual({
        kind: "array",
        elementType: U8,
        dimensions: [4, "N"],
      });
    });

    it.each([
      ["no dimensions", undefined],
      ["an empty list", []],
    ])("leaves a type with %s as it is", (_case, dimensions) => {
      expect(VariableParts.declaredType(U8, dimensions)).toBe(U8);
    });

    it("leaves an array type as it is", () => {
      const array: TType = { kind: "array", elementType: U8, dimensions: [2] };
      expect(VariableParts.declaredType(array, [3])).toBe(array);
    });
  });
});
