import { describe, expect, it } from "vitest";
import BitFieldText from "../BitFieldText";

describe("BitFieldText.placeName", () => {
  it.each([
    ["a whole integer", "u8", 8, "u8"],
    ["a width cnx does not read", "u8", null, "u8"],
    ["a type with no integer width", "Flags", 3, "Flags"],
    ["a field narrower than its integer", "u8", 3, "a 3-bit field"],
    ["an 8-bit field of a u32", "u32", 8, "an 8-bit field"],
  ])("%s", (_name, target, width, named) => {
    expect(BitFieldText.placeName(target, width)).toBe(named);
  });
});

describe("BitFieldText.castTo", () => {
  it.each([
    ["a whole integer", "u8", 8, "(u8)value"],
    ["a width cnx does not read", "u32", null, "(u32)value"],
    ["a bitmap, which has no integer width", "Flags", 8, "(Flags)value"],
    // The cast alone is still too wide for the field (E0869)
    ["a field narrower than its integer", "u8", 3, "((u8)value)[0, 3]"],
  ])("%s", (_name, target, width, cast) => {
    expect(BitFieldText.castTo(target, width)).toBe(cast);
  });
});
