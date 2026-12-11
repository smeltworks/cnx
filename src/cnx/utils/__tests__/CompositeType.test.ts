import { describe, expect, it } from "vitest";
import CompositeType from "../CompositeType";
import BareOperand from "../BareOperand";
import type IOperandType from "../../types/IOperandType";

/** A declared integer leaf: `typeName` holding `bitWidth` bits */
function integer(
  typeName: string,
  bitWidth: number | null,
  category: "signed" | "unsigned" = "unsigned",
): IOperandType {
  return {
    ...BareOperand.of(typeName, { kind: "declared" }),
    category,
    bitWidth,
  };
}

describe("CompositeType.integerOf", () => {
  // #2618: a bitmap field read is an operand of its read type (ADR-034), so a
  // 4-bit field counts as the u8 that holds it, not as a `u4` no integer has
  it.each([
    ["a 4-bit bitmap field", integer("u8", 4), "u8"],
    ["a 12-bit bitmap field", integer("u16", 12), "u16"],
    ["a 24-bit field", integer("u32", 24), "u32"],
    ["a signed 3-bit header bit-field", integer("i32", 3, "signed"), "i8"],
    ["a u16", integer("u16", 16), "u16"],
  ])("counts %s at the integer that holds it", (_name, leaf, expected) => {
    expect(CompositeType.integerOf([leaf])).toBe(expected);
  });

  it("is the widest leaf's holding integer", () => {
    expect(
      CompositeType.integerOf([integer("u8", 4), integer("u16", 12)]),
    ).toBe("u16");
    expect(CompositeType.integerOf([integer("u8", 4), integer("u8", 8)])).toBe(
      "u8",
    );
  });

  it("is null for a leaf no integer holds, or of unknown width", () => {
    expect(CompositeType.integerOf([integer("u64", 65)])).toBeNull();
    expect(CompositeType.integerOf([integer("int_fast16_t", null)])).toBeNull();
  });

  it("is null when no leaf is counted", () => {
    expect(
      CompositeType.integerOf([BareOperand.of(null, { kind: "declared" })]),
    ).toBeNull();
  });
});
