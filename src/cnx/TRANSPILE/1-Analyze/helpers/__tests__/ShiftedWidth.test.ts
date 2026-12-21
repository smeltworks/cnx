import { describe, expect, it } from "vitest";

import ShiftedWidth from "../ShiftedWidth";
import type IOperandType from "../../../../types/IOperandType";

/** A `u16` as the typer gives it, which each test varies */
const U16: IOperandType = {
  typeName: "u16",
  cType: null,
  dimensions: [],
  category: "unsigned",
  bitWidth: 16,
  stringCapacity: null,
  enumTypeName: null,
  bitmapTypeName: null,
  structTypeName: null,
  handleTypeName: null,
  callbackTypeName: null,
  overflow: null,
  overflowBounds: null,
  hasSideEffect: false,
  volatileAccess: false,
  signChosenByCompiler: false,
  bitWidthUnread: false,
  form: { kind: "declared" },
  binding: null,
};

/**
 * MISRA C:2012 Rule 12.2: the width a constant shift amount must stay
 * below, which E0873 judges by and the known-bits fold reads (ADR-034)
 */
describe("ShiftedWidth", () => {
  it("gives an integer its own width, signed or unsigned", () => {
    expect(ShiftedWidth.of(U16)).toBe(16);
    expect(
      ShiftedWidth.of({
        ...U16,
        typeName: "i64",
        category: "signed",
        bitWidth: 64,
      }),
    ).toBe(64);
  });

  it("gives a composite the width of the integer type it is computed in", () => {
    const leaves = [U16, U16];
    expect(
      ShiftedWidth.of({
        ...U16,
        typeName: "u32",
        bitWidth: 32,
        form: { kind: "composite", leaves },
      }),
    ).toBe(32);
    expect(
      ShiftedWidth.of({
        ...U16,
        typeName: null,
        form: { kind: "composite", leaves },
      }),
    ).toBeNull();
  });

  // A bit of a scalar is no integer operand of its own (ADR-024), an array
  // no value, and a bitmap or a float no integer
  it("gives no width to a bit range, an array, a bitmap or a float", () => {
    expect(ShiftedWidth.of(null)).toBeNull();
    expect(
      ShiftedWidth.of({ ...U16, form: { kind: "bitRange", width: 4 } }),
    ).toBeNull();
    expect(ShiftedWidth.of({ ...U16, dimensions: [3] })).toBeNull();
    expect(
      ShiftedWidth.of({
        ...U16,
        typeName: "Plain",
        category: "none",
        bitmapTypeName: "Plain",
        bitWidth: 8,
      }),
    ).toBeNull();
    expect(
      ShiftedWidth.of({
        ...U16,
        typeName: "f32",
        category: "floating",
        bitWidth: 32,
      }),
    ).toBeNull();
  });
});
