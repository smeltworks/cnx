/**
 * #1498: the words of E0945's help, one per pair, shared by every rule that
 * reports the code. Each row is a pair the help tells apart.
 */
import { describe, expect, it } from "vitest";
import ConversionText from "../ConversionText";

describe("ConversionText.categoryHelp", () => {
  it.each([
    ["a bitmap into a bool", "unsigned", true, false, "value != 0"],
    ["a bool into a bitmap", "boolean", false, true, "(value = true) ? 1 : 0"],
    ["an enum into a bitmap", "enum", false, true, "unsigned integer first"],
    ["a bool into a float", "boolean", false, false, "(value = true) ? 1 : 0"],
    ["an enum into a float", "enum", false, false, "the enum value"],
    ["a character into a float", "character", false, false, "the character"],
    [
      "an integer into a float",
      "unsigned",
      false,
      false,
      "as a cast: (f32)value",
    ],
  ] as const)("%s", (_name, category, fromBitmap, intoBitmap, expected) => {
    expect(
      ConversionText.categoryHelp(
        category,
        fromBitmap,
        intoBitmap,
        "(f32)value",
      ),
    ).toContain(expected);
  });
});

describe("ConversionText.intoIntegerHelp", () => {
  it("has no help for a category an integer takes", () => {
    expect(
      ConversionText.intoIntegerHelp("signed", "(u8)value"),
    ).toBeUndefined();
  });
});

describe("ConversionText.categoryName", () => {
  it("names a bitmap apart from its category", () => {
    expect(ConversionText.categoryName("none", true)).toBe("a bitmap");
    expect(ConversionText.categoryName("enum")).toBe("an enum");
  });
});

describe("ConversionText messages", () => {
  it.each([
    [
      ConversionText.category("a bool", "f32", "flag"),
      "Cannot assign a bool value to f32 (MISRA C:2012 Rule 10.3): 'flag'",
    ],
    [
      ConversionText.floatToInteger("f32", "u8"),
      "Implicit conversion from floating f32 to integer u8",
    ],
    [
      ConversionText.floatToIntegerHelp("u8"),
      "Write the conversion as a cast, which saturates: (u8)value (ADR-024)",
    ],
    [
      ConversionText.narrowing("assign", "u16", "u8"),
      "Cannot assign u16 to u8 (narrowing)",
    ],
    [
      ConversionText.signChange("pass", "u8", "i8"),
      "Cannot pass u8 to i8 (sign change)",
    ],
    [
      ConversionText.floatNarrowing("d"),
      "Cannot assign an f64 value to f32 (MISRA C:2012 Rule 10.3): 'd'",
    ],
    [
      ConversionText.floatNarrowingHelp(),
      "Write the conversion as a cast, which rounds to the nearest f32: (f32)value",
    ],
  ])("%s", (actual, expected) => {
    expect(actual).toBe(expected);
  });
});
