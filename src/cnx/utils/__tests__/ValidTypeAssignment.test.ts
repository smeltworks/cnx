/**
 * #1498: `ValidTypeAssignment` is the one check of whether a value's type fits its
 * place. Every (value kind, place kind) pair it distinguishes is a row here,
 * so the coverage threshold on the file is a claim about the table, not a
 * reading. The `decidedElsewhere` rows are the pairs other rules still own;
 * the plan's Step 3 moves each into `ValidTypeAssignment`, and this table shows it drain.
 */
import { describe, expect, it } from "vitest";
import ValidTypeAssignment from "../ValidTypeAssignment";
import type IOperandType from "../../types/IOperandType";
import type TTypeAssignmentValue from "../../types/TTypeAssignmentValue";
import type TTypeAssignmentVerdict from "../../types/TTypeAssignmentVerdict";

import TypeAssignmentTable from "../__testUtils__/TypeAssignmentTable";

const T = TypeAssignmentTable.T;
const typed = TypeAssignmentTable.typed;
const evaluated = TypeAssignmentTable.evaluated;
const cast = TypeAssignmentTable.cast;
const SAME = TypeAssignmentTable.SAME;
const CONVERTS = TypeAssignmentTable.CONVERTS;
const ELSEWHERE = TypeAssignmentTable.ELSEWHERE;
const none = TypeAssignmentTable.none;
const facts = TypeAssignmentTable.facts;
const DEV = TypeAssignmentTable.DEV;
const type = TypeAssignmentTable.type;

type TRow = [
  string,
  TTypeAssignmentValue,
  IOperandType,
  TTypeAssignmentVerdict,
];

// E0969 and E0971: a struct's and a C pointer's pairs, from the facts
describe("ValidTypeAssignment.judge, a struct or a C pointer", () => {
  it.each([
    [
      "a number where C holds a pointer",
      typed(T.u32),
      T.u32,
      facts({ number: "an integer" }, { pointer: DEV }),
      none("numberAtPointer"),
    ],
    [
      "a struct where C holds a pointer",
      typed(T.point),
      T.u32,
      facts({ struct: "Point" }, { pointer: DEV }),
      none("outOfStruct"),
    ],
    [
      "a function where C holds a pointer is the function's pair",
      typed(T.helper),
      T.u32,
      facts({}, { pointer: DEV }),
      none("function"),
    ],
    [
      "a pointer where a number goes",
      typed(T.u32),
      T.u8,
      facts({ pointer: DEV }, { number: "u8" }),
      none("pointerAtNumber"),
    ],
    [
      "a held u8 into a u8 is not the same type",
      typed(T.u8),
      T.u8,
      facts({ pointer: DEV }, { number: "u8" }),
      none("pointerAtNumber"),
    ],
    [
      "two held u8s are the same type",
      typed(T.u8),
      T.u8,
      facts({ pointer: DEV }, { pointer: DEV }),
      SAME,
    ],
    [
      "a number where a struct goes",
      typed(T.u32),
      T.point,
      facts({ number: "an integer" }, { struct: "Point" }),
      none("intoStruct"),
    ],
    [
      "a string where a struct goes",
      { kind: "untypedLiteral", literal: "string" },
      T.point,
      facts({ string: true }, { struct: "Point" }),
      none("intoStruct"),
    ],
    [
      "a pointer where a struct goes",
      typed(T.u32),
      T.point,
      facts({ pointer: DEV }, { struct: "Point" }),
      none("intoStruct"),
    ],
    [
      "another struct where a struct goes",
      typed(T.u32),
      T.point,
      facts({ struct: "Other" }, { struct: "Point" }),
      none("intoStruct"),
    ],
    [
      "a header typedef into its tag is one struct",
      typed(T.u32),
      T.point,
      facts({ struct: "Point" }, { struct: "Point" }),
      ELSEWHERE,
    ],
    [
      "a value cnx cannot name where a struct goes",
      typed(T.u32),
      T.point,
      facts({}, { struct: "Point" }),
      ELSEWHERE,
    ],
    [
      "a struct literal is typed by its place",
      { kind: "untypedLiteral", literal: "struct" },
      T.point,
      facts({}, { struct: "Point" }),
      ELSEWHERE,
    ],
    [
      "a list literal is typed by its place",
      { kind: "untypedLiteral", literal: "list" },
      T.point,
      facts({}, { struct: "Point" }),
      ELSEWHERE,
    ],
    [
      "a struct where a number goes",
      typed(T.point),
      T.u32,
      facts({ struct: "Point" }, { number: "u32" }),
      none("outOfStruct"),
    ],
    [
      "a struct where neither a number nor a pointer goes",
      typed(T.point),
      T.color,
      facts({ struct: "Point" }),
      ELSEWHERE,
    ],
  ] as const)("%s", (_name, value, place, given, expected) => {
    expect(ValidTypeAssignment.judge(value, place, given)).toEqual(expected);
  });
});

// E0428: ADR-017's enum pair, from the value's kind and the place's enum
describe("ValidTypeAssignment.judge, an enum place", () => {
  const MODE = { enumType: "Mode" };
  it.each([
    [
      "an integer where an enum goes",
      typed(T.u32),
      facts({ enumValue: { kind: "integer" } }, MODE),
      none("intoEnum"),
    ],
    [
      "another enum where an enum goes",
      typed(T.color),
      facts({ enumValue: { kind: "enum", typeName: "Color" } }, MODE),
      none("intoEnum"),
    ],
    [
      "a value of no enum where an enum goes, a struct among them",
      typed(T.point),
      facts({ enumValue: { kind: "other" }, struct: "Point" }, MODE),
      none("intoEnum"),
    ],
    [
      "a string where an enum goes is the string's pair",
      { kind: "untypedLiteral", literal: "string" },
      facts({ string: true }, { ...MODE, number: "Mode" }),
      none("stringAtNumber"),
    ],
    [
      "a member of its own enum is the enum",
      typed(T.u32),
      facts({ enumValue: { kind: "enum", typeName: "Mode" } }, MODE),
      ELSEWHERE,
    ],
    [
      "a name nothing resolves is E0427's",
      { kind: "cnxUntyped" },
      facts({}, MODE),
      { kind: "untypedValue" },
    ],
  ] as const)("%s", (_name, value, given, expected) => {
    expect(ValidTypeAssignment.judge(value, T.mode, given)).toEqual(expected);
  });
});

// E0914 and E0923: ADR-045's string pair, from the string facts
describe("ValidTypeAssignment.judge, a string", () => {
  it.each([
    [
      "a value cnx knows is no string where a string<N> goes",
      typed(T.u32),
      T.string8,
      facts({ string: false }, { string: true }),
      none("intoString"),
    ],
    [
      "a value cnx cannot tell is a string is not judged",
      typed(T.u32),
      T.string8,
      facts({ string: null }, { string: true }),
      ELSEWHERE,
    ],
    [
      "a string where a string<N> goes",
      typed(T.string8),
      T.string8,
      facts({ string: true }, { string: true }),
      SAME,
    ],
    [
      "a function where a string<N> goes is E0978's",
      typed(T.helper),
      T.string8,
      facts({ string: false }, { string: true }),
      none("function"),
    ],
    [
      "a string where a number goes",
      { kind: "untypedLiteral", literal: "string" },
      T.u32,
      facts({ string: true }, { number: "u32" }),
      none("stringAtNumber"),
    ],
    [
      "a whole string<N> where a number goes",
      typed(T.string8),
      T.u32,
      facts({ string: true }, { number: "u32" }),
      none("stringAtNumber"),
    ],
    [
      "a string's character where a number goes is a character, not a string",
      typed(T.char),
      T.u8,
      facts({ string: true }, { number: "u8" }),
      ELSEWHERE,
    ],
    [
      "a string where neither a number nor a string<N> goes",
      { kind: "untypedLiteral", literal: "string" },
      T.point,
      facts({ string: true }),
      ELSEWHERE,
    ],
  ] as const)("%s", (_name, value, place, given, expected) => {
    expect(ValidTypeAssignment.judge(value, place, given)).toEqual(expected);
  });
});

// A C function's pointer parameter: 2.1 gives it no type, only its facts
describe("ValidTypeAssignment.judgeHeld", () => {
  it.each([
    [
      "a number for a pointer parameter",
      facts({ number: "an integer" }, { pointer: DEV }),
      none("numberAtPointer"),
    ],
    [
      "a value that is no number is the address rules'",
      facts({}, { pointer: DEV }),
      ELSEWHERE,
    ],
  ] as const)("%s", (_name, given, expected) => {
    expect(ValidTypeAssignment.judgeHeld(typed(T.u32), given)).toEqual(
      expected,
    );
  });
});

describe("ValidTypeAssignment.judge", () => {
  const rows: TRow[] = [
    // Question 1: the same type
    ["u32 into u32", typed(T.u32), T.u32, SAME],
    ["overflow is not identity", typed(T.wrapU32), T.u32, SAME],
    ["string<8> into string<8>", typed(T.string8), T.string8, SAME],
    ["u8[4] into u8[4]", typed(T.u8x4), T.u8x4, SAME],
    ["struct into its struct", typed(T.point), T.point, SAME],
    ["enum into its enum", typed(T.color), T.color, SAME],
    ["bitmap into its bitmap", typed(T.flags), T.flags, SAME],
    ["function into its own type", typed(T.helper), T.helper, SAME],
    // A literal and a bit range take the second question
    ["integer literal into u32", typed(T.integerLiteral), T.u32, ELSEWHERE],
    ["bit range into u8", typed(T.u8Bits), T.u8, ELSEWHERE],
    // Question 2: no conversion exists
    ["function into u32", typed(T.helper), T.u32, none("function")],
    // #2065, #2543: a header's function pointer holds a function
    [
      "header function pointer into u32",
      typed(T.opFn),
      T.u32,
      none("function"),
    ],
    [
      "number into a header function pointer",
      typed(T.u32),
      T.opFn,
      none("notFunction"),
    ],
    [
      "function into a header function pointer",
      typed(T.helper),
      T.opFn,
      ELSEWHERE,
    ],
    [
      "header function into a header function pointer",
      typed(T.sensorRead),
      T.opFn,
      ELSEWHERE,
    ],
    ["header function pointer into its own type", typed(T.opFn), T.opFn, SAME],
    [
      "array of header function pointers into u32",
      typed(T.opFnArray),
      T.u32,
      none("array"),
    ],
    ["function into bool", typed(T.helper), T.bool, none("function")],
    ["function into f32", typed(T.helper), T.f32, none("function")],
    ["function into a bitmap", typed(T.helper), T.flags, none("function")],
    ["function into a struct", typed(T.helper), T.point, none("function")],
    ["function into an enum", typed(T.helper), T.color, none("function")],
    ["function into a string", typed(T.helper), T.string8, none("function")],
    ["header function into u32", typed(T.sensorRead), T.u32, none("function")],
    ["u32 into a callback", typed(T.u32), T.helper, none("notFunction")],
    [
      "literal into a callback",
      typed(T.integerLiteral),
      T.helper,
      none("notFunction"),
    ],
    ["enum into a callback", typed(T.color), T.helper, none("notFunction")],
    [
      "callback array into a callback",
      typed(T.helperArray),
      T.helper,
      none("notFunction"),
    ],
    [
      "constant into a callback",
      { kind: "constant" },
      T.helper,
      none("notFunction"),
    ],
    [
      "constant into a header function pointer",
      { kind: "constant" },
      T.opFn,
      none("notFunction"),
    ],
    ["function into an ISR", typed(T.helper), T.isr, ELSEWHERE],
    ["number into an ISR", typed(T.u32), T.isr, none("notFunction")],
    ["array into u32", typed(T.u8x4), T.u32, none("array")],
    ["array into a bitmap", typed(T.u8x4), T.flags, none("array")],
    // Pairs other rules still decide (Step 3 drains these)
    ["another function's type (E0880)", typed(T.helper), T.other, ELSEWHERE],
    [
      "header function into a callback (E0879)",
      typed(T.sensorRead),
      T.helper,
      ELSEWHERE,
    ],
    // ADR-024: a lone value keeps its essential type category
    ["bool into f32", typed(T.bool), T.f32, cast("category")],
    ["enum into f32", typed(T.color), T.f32, cast("category")],
    ["u32 into f32", typed(T.u32), T.f32, cast("category")],
    ["char into f32", typed(T.char), T.f32, cast("category")],
    ["f64 into f32", typed(T.f64), T.f32, cast("floatNarrowing")],
    ["f32 into f64", typed(T.f32), T.f64, CONVERTS],
    ["2.5f64 into f32", typed(T.f64Literal), T.f32, cast("floatNarrowing")],
    ["2.5 into f32", typed(T.floatLiteral), T.f32, ELSEWHERE],
    ["5u32 into f32", typed(T.u32Literal), T.f32, cast("category")],
    ["5u32 into u32", typed(T.u32Literal), T.u32, SAME],
    ["untyped number into f32", typed(T.untypedNumber), T.f32, ELSEWHERE],
    ["u32 + u32 into f32", evaluated(T.u32), T.f32, ELSEWHERE],
    // ADR-024: evaluated at the destination's type, operand by operand
    ["-d into f32", evaluated(T.f64), T.f32, cast("floatOperandNarrowing")],
    [
      "k * d into f32",
      evaluated(T.kTimesD),
      T.f32,
      cast("floatOperandNarrowing"),
    ],
    ["k * 0.1 into f32", evaluated(T.kTimesLiteral), T.f32, ELSEWHERE],
    ["k * d into f64", evaluated(T.kTimesD), T.f64, SAME],
    ["d * d into u32", evaluated(T.kTimesD), T.u32, ELSEWHERE],
    // ADR-034: a bitmap takes an integer, and converts as one that holds it
    ["f32 into a bitmap", typed(T.f32), T.byte, cast("floatToInteger")],
    ["bool into a bitmap", typed(T.bool), T.byte, cast("category")],
    ["enum into a bitmap", typed(T.color), T.byte, cast("category")],
    ["char into a bitmap", typed(T.char), T.byte, cast("category")],
    ["u8 into a bitmap", typed(T.u8), T.byte, ELSEWHERE],
    ["a bitmap into f32", typed(T.byte), T.f32, cast("category")],
    ["a bitmap into bool", typed(T.byte), T.bool, cast("category")],
    ["a bitmap into i8", typed(T.byte), T.i8, cast("signChange")],
    ["a bitmap into i16", typed(T.byte), T.i16, cast("signChange")],
    ["a bitmap16 into u8", typed(T.word), T.u8, cast("narrowing")],
    ["a bitmap16 into i8", typed(T.word), T.i8, cast("narrowing")],
    ["a bitmap into u16", typed(T.byte), T.u16, CONVERTS],
    ["a bitmap into an enum", typed(T.byte), T.color, ELSEWHERE],
    [
      "a bitmap into a header int of unread width",
      typed(T.byte),
      type({ typeName: "int", category: "signed", bitWidth: null }),
      ELSEWHERE,
    ],
    ["a bitmap into another", typed(T.byte), T.word, ELSEWHERE],
    // A bit range is filled operand by operand (#1754)
    ["a bitmap16 into an 8-bit range", typed(T.word), T.u8Bits, ELSEWHERE],
    // A bitmap cast to an integer is its holding integer's cast
    ["integer narrowing", typed(T.u32), T.i8, ELSEWHERE],
    ["array into bool", typed(T.u8x4), T.bool, ELSEWHERE],
    ["array of another size", typed(T.u8x4), T.u8x5, ELSEWHERE],
    ["u32 into a struct", typed(T.u32), T.point, ELSEWHERE],
    ["u32 into an enum", typed(T.u32), T.color, ELSEWHERE],
    ["u32 into a string", typed(T.u32), T.string8, ELSEWHERE],
    ["constant into u32", { kind: "constant" }, T.u32, ELSEWHERE],
    [
      "struct literal",
      { kind: "untypedLiteral", literal: "struct" },
      T.point,
      ELSEWHERE,
    ],
    [
      "string literal",
      { kind: "untypedLiteral", literal: "string" },
      T.u32,
      ELSEWHERE,
    ],
    // Values with no type: each a case decided, none skipped
    ["a header value cnx cannot read", { kind: "leftToC" }, T.u32, CONVERTS],
    ["a bare enum member", { kind: "bareEnumMember" }, T.color, ELSEWHERE],
    [
      "a function into a header type cnx does not read",
      typed(T.helper),
      T.csiBytes,
      CONVERTS,
    ],
    [
      "an untyped cnx value",
      { kind: "cnxUntyped" },
      T.u32,
      { kind: "untypedValue" },
    ],
  ];

  it.each(rows)("%s", (_name, value, place, expected) => {
    expect(ValidTypeAssignment.judge(value, place)).toEqual(expected);
  });
});
