import { describe, it, expect } from "vitest";
import BitmapDefault from "../BitmapDefault";
import EnumZeroValue from "../EnumZeroValue";

// ADR-034 (#2583): a bitmap declared with no initializer
describe("BitmapDefault", () => {
  const field = (offset: number, enumType: string | null) => ({
    offset,
    width: 2,
    typeName: null,
    enumType,
  });
  const symbols = {
    enumMembers: new Map([
      [
        "Priority",
        new Map([
          ["Low", 1],
          ["High", 3],
        ]),
      ],
      [
        "Mode",
        new Map([
          ["Run", 1],
          ["Idle", 0],
        ]),
      ],
    ]),
    bitmapFields: new Map([
      [
        "Task",
        new Map([
          ["PRIORITY", field(2, "Priority")],
          ["MODE", field(0, "Mode")],
          ["COUNT", field(4, null)],
        ]),
      ],
      ["Control", new Map([["MODE", field(0, "Mode")]])],
    ]),
  } as unknown as Parameters<typeof BitmapDefault.of>[0];

  it("puts each enum-typed field at its enum's default, in place", () => {
    expect(BitmapDefault.of(symbols, "Task")).toBe("0x4U");
  });

  it("is null when every default is 0, and for an unknown bitmap", () => {
    expect(BitmapDefault.of(symbols, "Control")).toBeNull();
    expect(BitmapDefault.of(symbols, "Missing")).toBeNull();
  });

  it("takes the default an enum variable gets: the member of value 0, else the first", () => {
    expect(EnumZeroValue.valueOf(symbols, "Mode")).toBe(0);
    expect(EnumZeroValue.valueOf(symbols, "Priority")).toBe(1);
    expect(EnumZeroValue.valueOf(symbols, "Missing")).toBeNull();
  });
});
