/**
 * #1498: the words of E0945's help, one per pair, shared by every rule that
 * reports the code. Each row is a pair the help tells apart.
 */
import { describe, expect, it } from "vitest";
import ConversionText from "../ConversionText";

// Each help is a route that compiles: applied literally, it is accepted
describe("ConversionText.categoryHelp", () => {
  it.each([
    ["a bitmap into a bool", "none", true, "bool", "value != 0"],
    ["a bitmap into a float", "none", true, "number", "as a cast: (f32)value"],
    [
      "a bool into a bitmap",
      "boolean",
      false,
      "bitmap",
      "(value = true) ? 1 : 0",
    ],
    [
      "an enum into a bitmap",
      "enum",
      false,
      "bitmap",
      "unsigned integer first",
    ],
    [
      "a bool into a float",
      "boolean",
      false,
      "number",
      "(value = true) ? 1 : 0",
    ],
    ["an enum into a float", "enum", false, "number", "the enum value"],
    ["a character into a float", "character", false, "number", "the character"],
    [
      "an integer into a float",
      "unsigned",
      false,
      "number",
      "as a cast: (f32)value",
    ],
  ] as const)("%s", (_name, category, fromBitmap, place, expected) => {
    expect(
      ConversionText.categoryHelp(category, fromBitmap, place, "(f32)value"),
    ).toContain(expected);
  });
});

describe("ConversionText.placeKind", () => {
  it.each([
    [true, false, "bool"],
    [false, true, "bitmap"],
    [false, false, "number"],
  ] as const)("bool %s, bitmap %s is %s", (intoBool, intoBitmap, expected) => {
    expect(ConversionText.placeKind(intoBool, intoBitmap)).toBe(expected);
  });
});

describe("ConversionText.fromBitmapHelp", () => {
  it("names the bitmap's backing integer", () => {
    expect(ConversionText.fromBitmapHelp("u16")).toContain(
      "store it in u16 first",
    );
  });
});

describe("ConversionText.intoBitmapHelp", () => {
  it.each([
    [true, "convert the value to one first, with a cast, which saturates"],
    [false, "cast the value to an unsigned integer first"],
  ] as const)(
    "a floating value %s ends with how to convert it",
    (floating, ending) => {
      expect(ConversionText.intoBitmapHelp(floating)).toBe(
        `A bitmap takes only an integer, which supplies each field's bits (ADR-034): ${ending}`,
      );
    },
  );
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

describe("ConversionText.numberName", () => {
  it.each([
    ["signed", false, "an integer"],
    ["unsigned", false, "an integer"],
    ["floating", false, "a float"],
    ["boolean", false, "a bool"],
    ["enum", false, "an enum value"],
    ["character", false, "a character"],
    ["none", false, null],
    ["none", true, "a bitmap"],
  ] as const)("names %s (bitmap: %s)", (category, bitmap, expected) => {
    expect(ConversionText.numberName(category, bitmap)).toBe(expected);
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
    [
      ConversionText.floatOperandNarrowing("k * d"),
      "Cannot evaluate an f64 operand at f32 (MISRA C:2012 Rule 10.3): 'k * d'",
    ],
    [
      ConversionText.floatOperandNarrowingHelp(),
      "The operation runs at f32 (ADR-024). Cast the f64 operand, which rounds it to the nearest f32: (f32)operand",
    ],
  ])("%s", (actual, expected) => {
    expect(actual).toBe(expected);
  });
});
