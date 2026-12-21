import { describe, expect, it } from "vitest";
import NumberPlace from "../NumberPlace";
import TypeAssignmentTable from "../__testUtils__/TypeAssignmentTable";

const T = TypeAssignmentTable.T;

describe("NumberPlace", () => {
  it.each([
    ["an unsigned integer", T.u32, true, "u32"],
    ["a signed integer", T.i8, true, "i8"],
    ["a float", T.f32, true, "f32"],
    ["a bool", T.bool, true, "bool"],
    ["a whole bitmap", T.flags, true, "Flags"],
    ["an enum", T.mode, false, "Mode"],
    ["an array of numbers", T.u8x4, false, null],
    ["a string", T.string8, false, null],
    ["a struct", T.point, false, null],
  ])("%s", (_name, place, holdsOne, typeName) => {
    expect(NumberPlace.holdsOne(place)).toBe(holdsOne);
    expect(NumberPlace.typeNameOf(place)).toBe(typeName);
  });

  it("names an enum array no number", () => {
    expect(NumberPlace.typeNameOf({ ...T.mode, dimensions: [2] })).toBeNull();
  });
});

describe("NumberPlace.holdsInteger", () => {
  it.each([
    ["an unsigned integer", T.u32, true],
    ["a signed integer", T.i8, true],
    ["a float", T.f32, false],
    ["a bool", T.bool, false],
    // A bitmap takes an integer apart, field by field (ADR-034)
    ["a whole bitmap", T.byte, false],
    ["an array of integers", T.u8x4, false],
    ["an enum", T.mode, false],
  ])("%s", (_name, place, holdsInteger) => {
    expect(NumberPlace.holdsInteger(place)).toBe(holdsInteger);
  });
});

describe("NumberPlace for a C type", () => {
  it.each([
    // A C typedef holds what its category says, whatever its spelling
    ["a C float", { ...T.f32, typeName: "float" }, true, "float"],
    ["a C character", T.char, false, null],
  ])("%s", (_name, place, holdsOne, typeName) => {
    expect(NumberPlace.holdsOne(place)).toBe(holdsOne);
    expect(NumberPlace.typeNameOf(place)).toBe(typeName);
  });
});
