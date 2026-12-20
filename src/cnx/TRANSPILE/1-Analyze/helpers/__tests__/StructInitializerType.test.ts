import { describe, expect, it } from "vitest";
import StructInitializerType from "../StructInitializerType";
import ValuePositions from "../ValuePositions";
import testOperandType from "../../../../types/__testUtils__/testOperandType";
import type IOperandType from "../../../../types/IOperandType";

/** A value's position, projected from the type its site settled */
function at(written: string, settled: IOperandType, inList: boolean) {
  const projected = ValuePositions.projected(written, settled, () => {
    throw new Error("the position read the syntax although a type was settled");
  });
  return { ...projected, listDepth: inList ? 1 : 0 };
}

// #1754 review (thread 360): E0914 names the type a value in a list lands as,
// read off its position, which 2.1 projects from the one type its site settled
describe("StructInitializerType.valueTypeAt", () => {
  it("names a scalar position's type as written", () => {
    expect(
      StructInitializerType.valueTypeAt(
        at("Byte", testOperandType("u8"), false),
      ),
    ).toBe("Byte");
  });

  it("names an element by the type its array writes", () => {
    expect(
      StructInitializerType.valueTypeAt(
        at("u8[4]", testOperandType("u8", [4]), true),
      ),
    ).toBe("u8");
    expect(
      StructInitializerType.valueTypeAt(
        at("Byte[2][2]", testOperandType("u8", [2, 2]), true),
      ),
    ).toBe("Byte");
  });

  it("names an array typedef's element by the type 2.1 settled for it", () => {
    expect(
      StructInitializerType.valueTypeAt(
        at("Buf", testOperandType("u8", [4]), true),
      ),
    ).toBe("u8");
    expect(
      StructInitializerType.valueTypeAt(
        at("Buf[2]", testOperandType("u8", [2, 4]), true),
      ),
    ).toBe("u8");
  });

  it("names no type where a whole array is taken", () => {
    expect(
      StructInitializerType.valueTypeAt(
        at("u8[8]", testOperandType("u8", [8]), false),
      ),
    ).toBeNull();
    expect(
      StructInitializerType.valueTypeAt(
        at("Buf", testOperandType("u8", [4]), false),
      ),
    ).toBeNull();
  });
});
