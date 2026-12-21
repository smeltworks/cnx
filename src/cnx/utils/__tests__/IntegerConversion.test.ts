import { describe, expect, it } from "vitest";
import IntegerConversion from "../IntegerConversion";
import TypeAssignmentTable from "../__testUtils__/TypeAssignmentTable";
import type IOperandType from "../../types/IOperandType";

const T = TypeAssignmentTable.T;
const cast = TypeAssignmentTable.cast;
const CONVERTS = TypeAssignmentTable.CONVERTS;
const ELSEWHERE = TypeAssignmentTable.ELSEWHERE;

/** A bitmap field of `bits` held in a `u8` (ADR-034) */
const field = (bits: number): IOperandType => ({ ...T.u8, bitWidth: bits });
/** `a + b`, evaluated at `typeName` (#1754) */
const operation = (
  typeName: string | null,
  bitWidth: number | null,
): IOperandType => ({
  ...T.u32,
  typeName: typeName ?? "",
  bitWidth,
  form: { kind: "composite", leaves: [T.u32, T.u32] },
});
/** A header's `int`, whose width cnx does not read */
const unreadInt: IOperandType = { ...T.u32, typeName: "int", bitWidth: null };

describe("IntegerConversion.judge", () => {
  it.each([
    // ADR-024 (MISRA C:2012 Rule 10.3): no narrower, and of its sign
    ["u8 into u32", T.u8, T.u32, true, CONVERTS],
    ["u32 into u8", T.u32, T.u8, true, cast("narrowing")],
    ["i8 into u32", T.i8, T.u32, true, cast("signChange")],
    ["u16 into i16", T.u16, T.i16, true, cast("signChange")],
    ["i8 into i16", T.i8, T.i16, true, CONVERTS],
    ["i16 into i8", T.i16, T.i8, true, cast("narrowing")],
    // ADR-034: a field holds its own width
    ["u8 into a 7-bit field", T.u8, field(7), true, cast("narrowing")],
    ["a 3-bit field into u8", field(3), T.u8, true, CONVERTS],
    ["a 7-bit field into i8", field(7), T.i8, true, cast("signChange")],
    // ADR-072: an extraction is judged by its bits, and has no sign
    ["an 8-bit extraction into i8", T.u8Bits, T.i8, true, CONVERTS],
    [
      "an 8-bit extraction into a 7-bit field",
      T.u8Bits,
      field(7),
      true,
      cast("narrowing"),
    ],
    ["an extraction of unread width", T.unreadBits, T.u8, true, ELSEWHERE],
    // An operation lands at the type it is evaluated at, but not a cast's
    ["u32 + u32 into u8", operation("u32", 32), T.u8, true, cast("narrowing")],
    ["u32 + u32 cast to u8", operation("u32", 32), T.u8, false, ELSEWHERE],
    [
      "an operation of no cnx integer",
      operation("int", 32),
      T.u8,
      true,
      ELSEWHERE,
    ],
    ["an operation of no type", operation(null, 32), T.u8, true, ELSEWHERE],
    [
      "an operation of unread width",
      operation("u32", null),
      T.u8,
      true,
      ELSEWHERE,
    ],
    // A value or a place this rule does not read
    ["a header int of unread width", unreadInt, T.u8, true, ELSEWHERE],
    ["an array", T.u8x4, T.u8, true, ELSEWHERE],
    ["a character", T.char, T.u8, true, ELSEWHERE],
    ["a float", T.f32, T.u8, true, ELSEWHERE],
    ["u32 into a float", T.u32, T.f32, true, ELSEWHERE],
    ["u32 into a whole bitmap", T.u32, T.flags, true, ELSEWHERE],
    [
      "u32 into a bit window",
      T.u32,
      { ...T.u8, form: { kind: "bitRange" as const, width: 4 } },
      true,
      ELSEWHERE,
    ],
    [
      "u32 into a header int of unread width",
      T.u32,
      unreadInt,
      true,
      ELSEWHERE,
    ],
    ["u32 into a bool", T.u32, T.bool, true, ELSEWHERE],
  ])("%s", (_name, value, place, operations, verdict) => {
    expect(IntegerConversion.judge(value, place, operations)).toEqual(verdict);
  });
});

describe("IntegerConversion.placeOf", () => {
  it("holds a C integer's width where cnx reads none", () => {
    expect(IntegerConversion.placeOf({ ...T.u32, bitWidth: null })).toEqual({
      width: 32,
      signed: false,
    });
  });
});

describe("IntegerConversion.sourceOf", () => {
  it.each([
    [
      "an integer by its type",
      T.i16,
      true,
      { width: 16, signed: true, name: "i16" },
    ],
    [
      "a field by its bits",
      field(3),
      true,
      { width: 3, signed: false, name: "a 3-bit field" },
    ],
    [
      "an extraction by its bits",
      T.u8Bits,
      true,
      { width: 8, signed: null, name: "an 8-bit extraction" },
    ],
    [
      "an operation by its type",
      operation("u16", 16),
      true,
      { width: 16, signed: false, name: "u16" },
    ],
  ])("names %s", (_name, value, operations, source) => {
    expect(IntegerConversion.sourceOf(value, operations)).toEqual(source);
  });
});
