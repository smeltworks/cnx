/**
 * #1498: `CastConversion` decides a cast before the value it makes lands
 * (owner ruling 2026-12-20). Every (value kind, cast type) pair it
 * distinguishes is a row here, written in `TypeFit`'s table vocabulary.
 */
import { describe, expect, it } from "vitest";
import CastConversion from "../CastConversion";
import FitTable from "../__testUtils__/FitTable";
import type IFitPair from "../../types/IFitPair";
import type IOperandType from "../../types/IOperandType";
import type TFitValue from "../../types/TFitValue";
import type TFitVerdict from "../../types/TFitVerdict";

const T = FitTable.T;
const typed = FitTable.typed;
const evaluated = FitTable.evaluated;
const cast = FitTable.cast;
const CONVERTS = FitTable.CONVERTS;
const ELSEWHERE = FitTable.ELSEWHERE;
const none = FitTable.none;
const facts = FitTable.facts;
const DEV = FitTable.DEV;
const MODE = { enumType: "Mode" };
const UNTYPED: TFitVerdict = { kind: "untypedValue" };
const STRING_LITERAL: TFitValue = { kind: "untypedLiteral", literal: "string" };

type TRow =
  | readonly [string, TFitValue, IOperandType, TFitVerdict]
  | readonly [string, TFitValue, IOperandType, IFitPair, TFitVerdict];

/** A row with no facts names none on either side */
const withFacts = (
  row: TRow,
): readonly [string, TFitValue, IOperandType, IFitPair, TFitVerdict] =>
  row.length === 5 ? row : [row[0], row[1], row[2], facts(), row[3]];

describe("CastConversion.judge", () => {
  const rows: TRow[] = [
    [
      "a pointer cast to a number",
      typed(T.u32),
      T.u8,
      facts({ pointer: DEV }, { number: "u8" }),
      none("pointerAtNumber"),
    ],
    [
      "a cast to a struct is E0971, whatever it casts",
      typed(T.u32),
      T.point,
      facts({ number: "an integer" }, { struct: "Point" }),
      none("toStruct"),
    ],
    [
      "a cast to an enum is ADR-017's explicit conversion",
      typed(T.u32),
      T.mode,
      facts({ enumValue: { kind: "integer" } }, MODE),
      ELSEWHERE,
    ],
    [
      "a string cast to a number is the cast's pair",
      typed(T.string8),
      T.u32,
      facts({ string: true }, { number: "u32" }),
      none("string"),
    ],
    [
      "a cast to the value's type is the integer rules'",
      typed(T.u32),
      T.u32,
      ELSEWHERE,
    ],
    ["function cast to u32", typed(T.helper), T.u32, none("function")],
    ["array cast to u32", typed(T.u8x4), T.u32, none("array")],
    ["array cast to bool", typed(T.u8x4), T.bool, none("array")],
    ["string cast to u32", typed(T.string8), T.u32, none("string")],
    ["u32 cast to a string", typed(T.u32), T.string16, none("toString")],
    ["string cast to a string", typed(T.string8), T.string16, none("toString")],
    ["(f32)d", typed(T.f64), T.f32, ELSEWHERE],
    ["(u8)bitmap16", typed(T.word), T.u8, cast("narrowing")],
    ["(i8)bitmap8", typed(T.byte), T.i8, cast("signChange")],
    ["(u16)bitmap8", typed(T.byte), T.u16, CONVERTS],
    ["(f32)bitmap8", typed(T.byte), T.f32, ELSEWHERE],
    ["(u8)(bitmap16 + 1)", evaluated(T.word), T.u8, ELSEWHERE],
    ["integer cast", typed(T.u32), T.i8, ELSEWHERE],
    [
      "a number cast to where C holds a pointer",
      typed(T.u32),
      T.u32,
      facts({ number: "an integer" }, { pointer: DEV }),
      none("numberAtPointer"),
    ],
    [
      "a struct cast to a number",
      typed(T.point),
      T.u32,
      facts({ struct: "Point" }, { number: "u32" }),
      none("outOfStruct"),
    ],
    [
      "a string cast to an enum",
      typed(T.string8),
      T.mode,
      facts({ string: true }, MODE),
      none("string"),
    ],
    [
      "an array cast to an enum",
      typed(T.u8x4),
      T.mode,
      facts({}, MODE),
      none("array"),
    ],
    ["a string literal cast to a float", STRING_LITERAL, T.f32, none("string")],
    [
      "a string literal cast to an enum",
      STRING_LITERAL,
      T.mode,
      none("string"),
    ],
    [
      "a string literal cast to a string",
      STRING_LITERAL,
      T.string16,
      none("toString"),
    ],
    [
      "a struct literal is typed by its place",
      { kind: "untypedLiteral", literal: "struct" },
      T.u32,
      facts({}, { pointer: DEV }),
      ELSEWHERE,
    ],
    ["C's null", { kind: "untypedLiteral", literal: "null" }, T.u32, ELSEWHERE],
    ["a header type cnx does not read", typed(T.u32), T.csiBytes, CONVERTS],
    ["an untyped cnx value", { kind: "cnxUntyped" }, T.u32, UNTYPED],
    ["a header value cnx cannot read", { kind: "leftToC" }, T.u32, CONVERTS],
    ["a bare enum member", { kind: "bareEnumMember" }, T.u32, ELSEWHERE],
    ["a constant cast to a number", { kind: "constant" }, T.u32, ELSEWHERE],
    [
      "a constant cast to a callback type",
      { kind: "constant" },
      T.helper,
      none("notFunction"),
    ],
    [
      "a number cast to a callback type",
      typed(T.u32),
      T.helper,
      none("notFunction"),
    ],
    [
      "a function cast to a callback type is E0879's and E0880's",
      typed(T.other),
      T.helper,
      ELSEWHERE,
    ],
  ];
  it.each(rows.map(withFacts))("%s", (_name, value, into, given, expected) => {
    expect(CastConversion.judge(value, into, given)).toEqual(expected);
  });
});
