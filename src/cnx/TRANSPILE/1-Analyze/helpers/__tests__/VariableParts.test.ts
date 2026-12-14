/**
 * Unit tests for VariableParts' paths (ADR-015): a part is a path of field
 * names and element segments, `[k]` for a constant index and `[*]` for any.
 */
import { describe, it, expect } from "vitest";
import VariableParts from "../VariableParts";
import type TType from "../../../../types/TType";

const U8: TType = { kind: "primitive", primitive: "u8" };

describe("VariableParts (ADR-015)", () => {
  describe("contains", () => {
    it.each([
      ["the whole variable holds every part", "", "pts.[0].x", true],
      ["a part holds itself", "pts.[0]", "pts.[0]", true],
      ["a part holds the parts under it", "pts.[0]", "pts.[0].x", true],
      ["a part holds no sibling", "pts.[0]", "pts.[1].x", false],
      ["a name is not a prefix of a longer name", "pts", "ptsOther", false],
      ["a part under another does not hold it", "pts.[0].x", "pts.[0]", false],
      ["any element is not an element it may be", "pts.[*]", "pts.[2]", false],
    ])("%s", (_case, outer, inner, expected) => {
      expect(VariableParts.contains(outer, inner)).toBe(expected);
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

  describe("anyElement", () => {
    it.each([
      ["pts.[*].x", true],
      ["pts.[0].x", false],
      ["star", false],
    ])("'%s' reaches an element at a run-time index: %s", (path, expected) => {
      expect(VariableParts.anyElement(path)).toBe(expected);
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
