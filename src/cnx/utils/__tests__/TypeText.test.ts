import { describe, expect, it } from "vitest";
import TypeText from "../TypeText";

describe("TypeText.dimensionCount", () => {
  it.each([
    ["u8", 0],
    ["Buf", 0],
    ["u8[4]", 1],
    ["Buf[2]", 1],
    ["u8[4][2]", 2],
    ["u8[sizes[1]]", 1],
    ["u8[sizes[1]][N]", 2],
    // #1609: a member's brackets are its own
    ["struct { uint8_t data[4]; }", 0],
    ["struct { uint8_t data[4]; }[3]", 1],
  ])("counts the dimensions %s writes", (typeText, count) => {
    expect(TypeText.dimensionCount(typeText)).toBe(count);
  });
});

describe("TypeText.withoutDimensions", () => {
  it.each([
    ["Color", "Color"],
    ["u8[4][2]", "u8"],
    ["struct { uint8_t data[4]; }", "struct { uint8_t data[4]; }"],
    ["struct { uint8_t data[4]; }[3]", "struct { uint8_t data[4]; }"],
  ])("reads the base of %s", (typeText, base) => {
    expect(TypeText.withoutDimensions(typeText)).toBe(base);
  });
});
