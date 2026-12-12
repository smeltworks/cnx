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
  ])("counts the dimensions %s writes", (typeText, count) => {
    expect(TypeText.dimensionCount(typeText)).toBe(count);
  });
});
