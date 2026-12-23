/**
 * #1498: `ValidTypeCast` decides a cast before the value it makes lands
 * (owner ruling 2026-12-20). Every (value kind, cast type) pair it
 * distinguishes is a row here, written in `ValidTypeAssignment`'s table vocabulary.
 */
import { describe, expect, it } from "vitest";
import ValidTypeCast from "../ValidTypeCast";
import TypeAssignmentTable from "../__testUtils__/TypeAssignmentTable";
import type ITypeAssignmentPair from "../../types/ITypeAssignmentPair";
import type IOperandType from "../../types/IOperandType";
import type TTypeAssignmentValue from "../../types/TTypeAssignmentValue";
import type TTypeAssignmentVerdict from "../../types/TTypeAssignmentVerdict";

const T = TypeAssignmentTable.T;
const typed = TypeAssignmentTable.typed;
const evaluated = TypeAssignmentTable.evaluated;
const cast = TypeAssignmentTable.cast;
const CONVERTS = TypeAssignmentTable.CONVERTS;
const ELSEWHERE = TypeAssignmentTable.ELSEWHERE;
const none = TypeAssignmentTable.none;
const facts = TypeAssignmentTable.facts;
const DEV = TypeAssignmentTable.DEV;
const DEV_PLACE = TypeAssignmentTable.DEV_PLACE;
const MODE = { enumType: "Mode" };
const UNTYPED: TTypeAssignmentVerdict = { kind: "untypedValue" };
const STRING_LITERAL: TTypeAssignmentValue = {
  kind: "untypedLiteral",
  literal: "string",
};

type TRow =
  | readonly [
      string,
      TTypeAssignmentValue,
      IOperandType,
      TTypeAssignmentVerdict,
    ]
  | readonly [
      string,
      TTypeAssignmentValue,
      IOperandType,
      ITypeAssignmentPair,
      TTypeAssignmentVerdict,
    ];

/** A row with no facts names none on either side */
const withFacts = (
  row: TRow,
): readonly [
  string,
  TTypeAssignmentValue,
  IOperandType,
  ITypeAssignmentPair,
  TTypeAssignmentVerdict,
] => (row.length === 5 ? row : [row[0], row[1], row[2], facts(), row[3]]);

describe("ValidTypeCast.judge", () => {
  const rows: TRow[] = [
    [
      "a pointer cast to a number",
      typed(T.u32),
      T.u8,
      facts({ pointer: DEV }, { numberType: "u8" }),
      none("pointerIntoNumber"),
    ],
    [
      "a cast to a struct is E0971, whatever it casts",
      typed(T.u32),
      T.point,
      facts({ numberName: "an integer" }, { struct: "Point" }),
      none("castToStruct"),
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
      facts({ isString: true }, { numberType: "u32" }),
      none("castStringToNumber"),
    ],
    ["a cast to the value's own type", typed(T.u32), T.u32, CONVERTS],
    ["function cast to u32", typed(T.helper), T.u32, none("functionIntoValue")],
    ["array cast to u32", typed(T.u8x4), T.u32, none("arrayIntoValue")],
    ["array cast to bool", typed(T.u8x4), T.bool, none("arrayIntoValue")],
    ["string cast to u32", typed(T.string8), T.u32, none("castStringToNumber")],
    ["u32 cast to a string", typed(T.u32), T.string16, none("castToString")],
    [
      "string cast to a string",
      typed(T.string8),
      T.string16,
      none("castToString"),
    ],
    ["(f32)d", typed(T.f64), T.f32, ELSEWHERE],
    ["(u8)bitmap16", typed(T.word), T.u8, cast("narrowing")],
    ["(i8)bitmap8", typed(T.byte), T.i8, cast("signChange")],
    ["(u16)bitmap8", typed(T.byte), T.u16, CONVERTS],
    ["(f32)bitmap8", typed(T.byte), T.f32, ELSEWHERE],
    ["(u8)(bitmap16 + 1)", evaluated(T.word), T.u8, ELSEWHERE],
    // ADR-024: the cast evaluates its operation at f32
    [
      "(f32)(k * d)",
      evaluated(T.kTimesD),
      T.f32,
      cast("floatOperandNarrowing"),
    ],
    ["(f32)(k * 0.1)", evaluated(T.kTimesLiteral), T.f32, ELSEWHERE],
    // A cast is how a float converts to an integer (ADR-024): it saturates
    ["(u32)(k * d)", evaluated(T.kTimesD), T.u32, ELSEWHERE],
    ["(u32)f", typed(T.f32), T.u32, ELSEWHERE],
    // ADR-024: a cast neither narrows nor changes sign
    ["integer cast", typed(T.u32), T.i8, cast("narrowing")],
    ["(i32)u32", typed(T.u32), T.i32, cast("signChange")],
    ["(u32)u8", typed(T.u8), T.u32, CONVERTS],
    [
      "a number cast to where C holds a pointer",
      typed(T.u32),
      T.u32,
      facts({ numberName: "an integer" }, { pointer: DEV_PLACE }),
      none("numberIntoPointer"),
    ],
    [
      "a struct cast to a number",
      typed(T.point),
      T.u32,
      facts({ struct: "Point" }, { numberType: "u32" }),
      none("structIntoScalar"),
    ],
    [
      "a string cast to an enum",
      typed(T.string8),
      T.mode,
      facts({ isString: true }, MODE),
      none("castStringToNumber"),
    ],
    [
      "an array cast to an enum",
      typed(T.u8x4),
      T.mode,
      facts({}, MODE),
      none("arrayIntoValue"),
    ],
    [
      "a string literal cast to a float",
      STRING_LITERAL,
      T.f32,
      none("castStringToNumber"),
    ],
    [
      "a string literal cast to a callback is a function place's pair",
      STRING_LITERAL,
      T.helper,
      none("valueIntoFunction"),
    ],
    [
      "a string literal cast to an enum",
      STRING_LITERAL,
      T.mode,
      none("castStringToNumber"),
    ],
    [
      "a string literal cast to a string",
      STRING_LITERAL,
      T.string16,
      none("castToString"),
    ],
    [
      "a struct literal is typed by its place",
      { kind: "untypedLiteral", literal: "struct" },
      T.u32,
      facts({}, { pointer: DEV_PLACE }),
      ELSEWHERE,
    ],
    ["C's null", { kind: "untypedLiteral", literal: "null" }, T.u32, ELSEWHERE],
    ["a header type cnx does not read", typed(T.u32), T.csiBytes, CONVERTS],
    ["an untyped cnx value", { kind: "cnxUntyped" }, T.u32, UNTYPED],
    ["a header value cnx cannot read", { kind: "leftToC" }, T.u32, CONVERTS],
    ["a bare enum member", { kind: "bareEnumMember" }, T.u32, ELSEWHERE],
    [
      "a constant cast to a number",
      { kind: "constant", source: "integerMacro" },
      T.u32,
      ELSEWHERE,
    ],
    [
      "a constant cast to a callback type",
      { kind: "constant", source: "integerMacro" },
      T.helper,
      none("valueIntoFunction"),
    ],
    [
      "a number cast to a callback type",
      typed(T.u32),
      T.helper,
      none("valueIntoFunction"),
    ],
    [
      "a function cast to a callback type of its signature",
      typed(T.other),
      T.helper,
      facts({}, {}, "match"),
      CONVERTS,
    ],
    [
      "a function cast to a callback type of another signature",
      typed(T.other),
      T.helper,
      facts({}, {}, "mismatch"),
      none("otherSignature"),
    ],
    [
      "a nominal callback cast to another callback type",
      typed(T.other),
      T.helper,
      facts({ nominalCallback: true }, {}, "match"),
      none("nominalCallback"),
    ],
  ];
  it.each(rows.map(withFacts))("%s", (_name, value, into, given, expected) => {
    expect(ValidTypeCast.judge(value, into, given)).toEqual(expected);
  });
});
