import { describe, expect, it } from "vitest";
import StructInitializerType from "../StructInitializerType";

/** A value's position, as the walk records the parts this reads */
function at(typeText: string, isArray: boolean, inList: boolean) {
  return { typeText, isArray, inList };
}

describe("StructInitializerType.writtenElementTypeAt", () => {
  it("names a scalar position's type as written", () => {
    expect(
      StructInitializerType.writtenElementTypeAt(at("Byte", false, false), {
        dimensions: [],
      }),
    ).toBe("Byte");
  });

  it("names an element by the type its array writes", () => {
    expect(
      StructInitializerType.writtenElementTypeAt(at("u8[4]", true, true), {
        dimensions: [4],
      }),
    ).toBe("u8");
    expect(
      StructInitializerType.writtenElementTypeAt(at("Byte[2][2]", true, true), {
        dimensions: [2, 2],
      }),
    ).toBe("Byte");
  });

  it("names no element of an array typedef, which writes the whole array", () => {
    expect(
      StructInitializerType.writtenElementTypeAt(at("Buf", true, true), {
        dimensions: [4],
      }),
    ).toBeNull();
    expect(
      StructInitializerType.writtenElementTypeAt(at("Buf[2]", true, true), {
        dimensions: [2, 4],
      }),
    ).toBeNull();
  });

  it("names no type where a whole array is taken", () => {
    expect(
      StructInitializerType.writtenElementTypeAt(at("u8[8]", true, false), {
        dimensions: [8],
      }),
    ).toBeNull();
  });
});
