/**
 * #1498: `TypeFit` is the one check of whether a value's type fits its
 * place. Every (value kind, place kind) pair it distinguishes is a row here,
 * so the coverage threshold on the file is a claim about the table, not a
 * reading. The `decidedElsewhere` rows are the pairs other rules still own;
 * the plan's Step 3 moves each into `TypeFit`, and this table shows it drain.
 */
import { describe, expect, it } from "vitest";
import TypeFit from "../TypeFit";
import type IOperandType from "../../types/IOperandType";
import type TFitLanding from "../../types/TFitLanding";
import type TFitValue from "../../types/TFitValue";
import type TFitVerdict from "../../types/TFitVerdict";
import type IFitFacts from "../../types/IFitFacts";

/** A `u32` variable, with `over` changed */
const type = (over: Partial<IOperandType> = {}): IOperandType => ({
  typeName: "u32",
  cType: null,
  dimensions: [],
  category: "unsigned",
  bitWidth: 32,
  stringCapacity: null,
  enumTypeName: null,
  bitmapTypeName: null,
  callbackTypeName: null,
  overflow: null,
  overflowBounds: null,
  hasSideEffect: false,
  volatileAccess: false,
  signChosenByCompiler: false,
  bitWidthUnread: false,
  form: { kind: "declared" },
  binding: null,
  ...over,
});

const NONE = { category: "none", bitWidth: null } as const;
const T = {
  u32: type(),
  wrapU32: type({ overflow: "wrap" }),
  i8: type({ typeName: "i8", category: "signed", bitWidth: 8 }),
  f32: type({ typeName: "f32", category: "floating" }),
  bool: type({ typeName: "bool", category: "boolean", bitWidth: 1 }),
  integerLiteral: type({
    typeName: "int",
    ...NONE,
    form: {
      kind: "literal",
      literal: "integer",
      negated: false,
      suffixed: false,
    },
  }),
  u32Literal: type({
    form: {
      kind: "literal",
      literal: "integer",
      negated: false,
      suffixed: true,
    },
  }),
  floatLiteral: type({
    typeName: "f64",
    category: "floating",
    bitWidth: null,
    form: {
      kind: "literal",
      literal: "float",
      negated: false,
      suffixed: false,
    },
  }),
  f64Literal: type({
    typeName: "f64",
    category: "floating",
    bitWidth: null,
    form: { kind: "literal", literal: "float", negated: false, suffixed: true },
  }),
  f64: type({ typeName: "f64", category: "floating", bitWidth: null }),
  u16: type({ typeName: "u16", bitWidth: 16 }),
  i16: type({ typeName: "i16", category: "signed", bitWidth: 16 }),
  char: type({ typeName: "char", category: "character", bitWidth: 8 }),
  byte: type({ typeName: "Byte", bitWidth: 8, bitmapTypeName: "Byte" }),
  word: type({ typeName: "Word", bitWidth: 16, bitmapTypeName: "Word" }),
  untypedNumber: type({ typeName: "int", ...NONE }),
  u8Bits: type({
    typeName: "u8",
    bitWidth: 8,
    form: { kind: "bitRange", width: 8 },
  }),
  u8: type({ typeName: "u8", bitWidth: 8 }),
  u8x4: type({ typeName: "u8", bitWidth: 8, dimensions: [4] }),
  u8x5: type({ typeName: "u8", bitWidth: 8, dimensions: [5] }),
  string8: type({ typeName: "string<8>", ...NONE, stringCapacity: 8 }),
  string16: type({ typeName: "string<16>", ...NONE, stringCapacity: 16 }),
  point: type({ typeName: "Point", ...NONE }),
  color: type({ typeName: "Color", category: "enum", enumTypeName: "Color" }),
  mode: type({ typeName: "Mode", category: "enum", enumTypeName: "Mode" }),
  flags: type({ typeName: "Flags", ...NONE, bitmapTypeName: "Flags" }),
  helper: type({ typeName: "helper", ...NONE, callbackTypeName: "helper" }),
  other: type({ typeName: "other", ...NONE, callbackTypeName: "other" }),
  helperArray: type({
    typeName: "helper",
    ...NONE,
    callbackTypeName: "helper",
    dimensions: [2],
  }),
  sensorRead: type({ typeName: "sensor_read", ...NONE, functionPointer: true }),
  opFn: type({ typeName: "op_fn", ...NONE, functionPointer: true }),
  isr: type({ typeName: "ISR", ...NONE, functionPointer: true }),
  csiBytes: type({ typeName: "CsiBytes", ...NONE, unreadHeaderType: true }),
  opFnArray: type({
    typeName: "op_fn",
    ...NONE,
    functionPointer: true,
    dimensions: [2],
  }),
};

const typed = (t: IOperandType): TFitValue => ({
  kind: "typed",
  type: t,
  evaluated: false,
});
/** A value an operator computes, `a + b`: the evaluation's (#1754) */
const evaluated = (t: IOperandType): TFitValue => ({
  kind: "typed",
  type: t,
  evaluated: true,
});
const cast = (
  reason: Extract<TFitVerdict, { kind: "needsCast" }>["reason"],
): TFitVerdict => ({ kind: "needsCast", reason });
const SAME: TFitVerdict = { kind: "same" };
const CONVERTS: TFitVerdict = { kind: "converts" };
const ELSEWHERE: TFitVerdict = { kind: "decidedElsewhere" };
const none = (
  reason: Extract<TFitVerdict, { kind: "noConversion" }>["reason"],
): TFitVerdict => ({ kind: "noConversion", reason });

type TRow = [string, TFitValue, IOperandType, TFitLanding, TFitVerdict];

const NO_FACT: IFitFacts = {
  struct: null,
  pointer: null,
  number: null,
  string: false,
  enumValue: { kind: "unresolved" },
  enumType: null,
};

/** What 2.1 knows of each side besides its type, with `over` changed */
const facts = (
  value: Partial<IFitFacts> = {},
  place: Partial<IFitFacts> = {},
) => ({
  value: { ...NO_FACT, ...value },
  place: { ...NO_FACT, ...place },
});
const DEV = { text: "Dev handle", declared: "Dev" };

// E0969 and E0971: a struct's and a C pointer's pairs, from the facts
describe("TypeFit.judge, a struct or a C pointer", () => {
  it.each([
    [
      "a number where C holds a pointer",
      typed(T.u32),
      T.u32,
      "store",
      facts({ number: "an integer" }, { pointer: DEV }),
      none("numberAtPointer"),
    ],
    [
      "a struct where C holds a pointer",
      typed(T.point),
      T.u32,
      "store",
      facts({ struct: "Point" }, { pointer: DEV }),
      none("outOfStruct"),
    ],
    [
      "a function where C holds a pointer is the function's pair",
      typed(T.helper),
      T.u32,
      "store",
      facts({}, { pointer: DEV }),
      none("function"),
    ],
    [
      "a pointer where a number goes",
      typed(T.u32),
      T.u8,
      "store",
      facts({ pointer: DEV }, { number: "u8" }),
      none("pointerAtNumber"),
    ],
    [
      "a pointer cast to a number",
      typed(T.u32),
      T.u8,
      "cast",
      facts({ pointer: DEV }, { number: "u8" }),
      none("pointerAtNumber"),
    ],
    [
      "a held u8 into a u8 is not the same type",
      typed(T.u8),
      T.u8,
      "store",
      facts({ pointer: DEV }, { number: "u8" }),
      none("pointerAtNumber"),
    ],
    [
      "two held u8s are the same type",
      typed(T.u8),
      T.u8,
      "store",
      facts({ pointer: DEV }, { pointer: DEV }),
      SAME,
    ],
    [
      "a number where a struct goes",
      typed(T.u32),
      T.point,
      "store",
      facts({ number: "an integer" }, { struct: "Point" }),
      none("intoStruct"),
    ],
    [
      "a string where a struct goes",
      { kind: "untypedLiteral", literal: "string" },
      T.point,
      "store",
      facts({ string: true }, { struct: "Point" }),
      none("intoStruct"),
    ],
    [
      "a pointer where a struct goes",
      typed(T.u32),
      T.point,
      "store",
      facts({ pointer: DEV }, { struct: "Point" }),
      none("intoStruct"),
    ],
    [
      "another struct where a struct goes",
      typed(T.u32),
      T.point,
      "store",
      facts({ struct: "Other" }, { struct: "Point" }),
      none("intoStruct"),
    ],
    [
      "a header typedef into its tag is one struct",
      typed(T.u32),
      T.point,
      "store",
      facts({ struct: "Point" }, { struct: "Point" }),
      ELSEWHERE,
    ],
    [
      "a value cnx cannot name where a struct goes",
      typed(T.u32),
      T.point,
      "store",
      facts({}, { struct: "Point" }),
      ELSEWHERE,
    ],
    [
      "a cast to a struct is judged on the cast",
      typed(T.u32),
      T.point,
      "cast",
      facts({ number: "an integer" }, { struct: "Point" }),
      ELSEWHERE,
    ],
    [
      "a struct literal is typed by its place",
      { kind: "untypedLiteral", literal: "struct" },
      T.point,
      "store",
      facts({}, { struct: "Point" }),
      ELSEWHERE,
    ],
    [
      "a list literal is typed by its place",
      { kind: "untypedLiteral", literal: "list" },
      T.point,
      "store",
      facts({}, { struct: "Point" }),
      ELSEWHERE,
    ],
    [
      "a struct where a number goes",
      typed(T.point),
      T.u32,
      "store",
      facts({ struct: "Point" }, { number: "u32" }),
      none("outOfStruct"),
    ],
    [
      "a struct where neither a number nor a pointer goes",
      typed(T.point),
      T.color,
      "store",
      facts({ struct: "Point" }),
      ELSEWHERE,
    ],
  ] as const)("%s", (_name, value, place, landing, given, expected) => {
    expect(TypeFit.judge(value, place, landing, given)).toEqual(expected);
  });
});

// E0428: ADR-017's enum pair, from the value's kind and the place's enum
describe("TypeFit.judge, an enum place", () => {
  const MODE = { enumType: "Mode" };
  it.each([
    [
      "an integer where an enum goes",
      typed(T.u32),
      "store",
      facts({ enumValue: { kind: "integer" } }, MODE),
      none("intoEnum"),
    ],
    [
      "another enum where an enum goes",
      typed(T.color),
      "store",
      facts({ enumValue: { kind: "enum", typeName: "Color" } }, MODE),
      none("intoEnum"),
    ],
    [
      "a value of no enum where an enum goes, a struct among them",
      typed(T.point),
      "store",
      facts({ enumValue: { kind: "other" }, struct: "Point" }, MODE),
      none("intoEnum"),
    ],
    [
      "a string where an enum goes is the string's pair",
      { kind: "untypedLiteral", literal: "string" },
      "store",
      facts({ string: true }, { ...MODE, number: "Mode" }),
      none("stringAtNumber"),
    ],
    [
      "a member of its own enum is the enum",
      typed(T.u32),
      "store",
      facts({ enumValue: { kind: "enum", typeName: "Mode" } }, MODE),
      ELSEWHERE,
    ],
    [
      "a name nothing resolves is E0427's",
      { kind: "cnxUntyped" },
      "store",
      facts({}, MODE),
      { kind: "untypedValue" },
    ],
    [
      "a compound's operand is the operator's",
      typed(T.u32),
      "compound",
      facts({ enumValue: { kind: "integer" } }, MODE),
      ELSEWHERE,
    ],
    [
      "a cast to an enum is ADR-017's explicit conversion",
      typed(T.u32),
      "cast",
      facts({ enumValue: { kind: "integer" } }, MODE),
      ELSEWHERE,
    ],
  ] as const)("%s", (_name, value, landing, given, expected) => {
    expect(TypeFit.judge(value, T.mode, landing, given)).toEqual(expected);
  });
});

// E0914 and E0923: ADR-045's string pair, from the string facts
describe("TypeFit.judge, a string", () => {
  it.each([
    [
      "a value cnx knows is no string where a string<N> goes",
      typed(T.u32),
      T.string8,
      "store",
      facts({ string: false }, { string: true }),
      none("intoString"),
    ],
    [
      "a value cnx cannot tell is a string is not judged",
      typed(T.u32),
      T.string8,
      "store",
      facts({ string: null }, { string: true }),
      ELSEWHERE,
    ],
    [
      "a string where a string<N> goes",
      typed(T.string8),
      T.string8,
      "store",
      facts({ string: true }, { string: true }),
      SAME,
    ],
    [
      "a function where a string<N> goes is E0978's",
      typed(T.helper),
      T.string8,
      "store",
      facts({ string: false }, { string: true }),
      none("function"),
    ],
    [
      "a string where a number goes",
      { kind: "untypedLiteral", literal: "string" },
      T.u32,
      "store",
      facts({ string: true }, { number: "u32" }),
      none("stringAtNumber"),
    ],
    [
      "a string added to a number is judged as a store",
      { kind: "untypedLiteral", literal: "string" },
      T.u32,
      "compound",
      facts({ string: true }, { number: "u32" }),
      none("stringAtNumber"),
    ],
    [
      "a string where neither a number nor a string<N> goes",
      { kind: "untypedLiteral", literal: "string" },
      T.point,
      "store",
      facts({ string: true }),
      ELSEWHERE,
    ],
    [
      "a string cast to a number is the cast's pair",
      typed(T.string8),
      T.u32,
      "cast",
      facts({ string: true }, { number: "u32" }),
      none("string"),
    ],
  ] as const)("%s", (_name, value, place, landing, given, expected) => {
    expect(TypeFit.judge(value, place, landing, given)).toEqual(expected);
  });
});

// A C function's pointer parameter: 2.1 gives it no type, only its facts
describe("TypeFit.judgeHeld", () => {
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
    expect(TypeFit.judgeHeld(typed(T.u32), given, "store")).toEqual(expected);
  });
});

describe("TypeFit.judge", () => {
  const rows: TRow[] = [
    // Question 1: the same type
    ["u32 into u32", typed(T.u32), T.u32, "store", SAME],
    ["overflow is not identity", typed(T.wrapU32), T.u32, "store", SAME],
    ["string<8> into string<8>", typed(T.string8), T.string8, "store", SAME],
    ["u8[4] into u8[4]", typed(T.u8x4), T.u8x4, "store", SAME],
    ["struct into its struct", typed(T.point), T.point, "store", SAME],
    ["enum into its enum", typed(T.color), T.color, "store", SAME],
    ["bitmap into its bitmap", typed(T.flags), T.flags, "store", SAME],
    ["function into its own type", typed(T.helper), T.helper, "store", SAME],
    ["a cast to the value's type", typed(T.u32), T.u32, "cast", SAME],
    // A literal and a bit range take the second question
    [
      "integer literal into u32",
      typed(T.integerLiteral),
      T.u32,
      "store",
      ELSEWHERE,
    ],
    ["bit range into u8", typed(T.u8Bits), T.u8, "store", ELSEWHERE],
    // Question 2: no conversion exists
    ["function into u32", typed(T.helper), T.u32, "store", none("function")],
    // #2065, #2543: a header's function pointer holds a function
    [
      "header function pointer into u32",
      typed(T.opFn),
      T.u32,
      "store",
      none("function"),
    ],
    [
      "number into a header function pointer",
      typed(T.u32),
      T.opFn,
      "store",
      none("notFunction"),
    ],
    [
      "function into a header function pointer",
      typed(T.helper),
      T.opFn,
      "store",
      ELSEWHERE,
    ],
    [
      "header function into a header function pointer",
      typed(T.sensorRead),
      T.opFn,
      "store",
      ELSEWHERE,
    ],
    [
      "header function pointer into its own type",
      typed(T.opFn),
      T.opFn,
      "store",
      SAME,
    ],
    [
      "array of header function pointers into u32",
      typed(T.opFnArray),
      T.u32,
      "store",
      none("array"),
    ],
    ["function into bool", typed(T.helper), T.bool, "store", none("function")],
    ["function into f32", typed(T.helper), T.f32, "store", none("function")],
    [
      "function into a bitmap",
      typed(T.helper),
      T.flags,
      "store",
      none("function"),
    ],
    [
      "function into a struct",
      typed(T.helper),
      T.point,
      "store",
      none("function"),
    ],
    [
      "function into an enum",
      typed(T.helper),
      T.color,
      "store",
      none("function"),
    ],
    [
      "function into a string",
      typed(T.helper),
      T.string8,
      "store",
      none("function"),
    ],
    [
      "header function into u32",
      typed(T.sensorRead),
      T.u32,
      "store",
      none("function"),
    ],
    ["function cast to u32", typed(T.helper), T.u32, "cast", none("function")],
    [
      "u32 into a callback",
      typed(T.u32),
      T.helper,
      "store",
      none("notFunction"),
    ],
    [
      "literal into a callback",
      typed(T.integerLiteral),
      T.helper,
      "store",
      none("notFunction"),
    ],
    [
      "enum into a callback",
      typed(T.color),
      T.helper,
      "store",
      none("notFunction"),
    ],
    [
      "callback array into a callback",
      typed(T.helperArray),
      T.helper,
      "store",
      none("notFunction"),
    ],
    [
      "constant into a callback",
      { kind: "constant" },
      T.helper,
      "store",
      none("notFunction"),
    ],
    [
      "constant into a header function pointer",
      { kind: "constant" },
      T.opFn,
      "store",
      none("notFunction"),
    ],
    ["function into an ISR", typed(T.helper), T.isr, "store", ELSEWHERE],
    ["number into an ISR", typed(T.u32), T.isr, "store", none("notFunction")],
    ["array into u32", typed(T.u8x4), T.u32, "store", none("array")],
    ["array into a bitmap", typed(T.u8x4), T.flags, "store", none("array")],
    ["array cast to u32", typed(T.u8x4), T.u32, "cast", none("array")],
    ["array cast to bool", typed(T.u8x4), T.bool, "cast", none("array")],
    ["string cast to u32", typed(T.string8), T.u32, "cast", none("string")],
    [
      "u32 cast to a string",
      typed(T.u32),
      T.string16,
      "cast",
      none("toString"),
    ],
    [
      "string cast to a string",
      typed(T.string8),
      T.string16,
      "cast",
      none("toString"),
    ],
    // Pairs other rules still decide (Step 3 drains these)
    [
      "another function's type (E0880)",
      typed(T.helper),
      T.other,
      "store",
      ELSEWHERE,
    ],
    [
      "header function into a callback (E0879)",
      typed(T.sensorRead),
      T.helper,
      "store",
      ELSEWHERE,
    ],
    // ADR-024: a lone value keeps its essential type category
    ["bool into f32", typed(T.bool), T.f32, "store", cast("category")],
    ["enum into f32", typed(T.color), T.f32, "store", cast("category")],
    ["u32 into f32", typed(T.u32), T.f32, "store", cast("category")],
    ["char into f32", typed(T.char), T.f32, "store", cast("category")],
    ["f64 into f32", typed(T.f64), T.f32, "store", cast("floatNarrowing")],
    ["f32 into f64", typed(T.f32), T.f64, "store", CONVERTS],
    [
      "2.5f64 into f32",
      typed(T.f64Literal),
      T.f32,
      "store",
      cast("floatNarrowing"),
    ],
    ["2.5 into f32", typed(T.floatLiteral), T.f32, "store", ELSEWHERE],
    ["5u32 into f32", typed(T.u32Literal), T.f32, "store", cast("category")],
    ["5u32 into u32", typed(T.u32Literal), T.u32, "store", SAME],
    [
      "untyped number into f32",
      typed(T.untypedNumber),
      T.f32,
      "store",
      ELSEWHERE,
    ],
    ["u32 + u32 into f32", evaluated(T.u32), T.f32, "store", ELSEWHERE],
    ["f64 * f64 into f32", evaluated(T.f64), T.f32, "store", ELSEWHERE],
    ["(f32)d", typed(T.f64), T.f32, "cast", ELSEWHERE],
    // ADR-034: a bitmap takes an integer, and converts as one that holds it
    [
      "f32 into a bitmap",
      typed(T.f32),
      T.byte,
      "store",
      cast("floatToInteger"),
    ],
    ["bool into a bitmap", typed(T.bool), T.byte, "store", cast("category")],
    ["enum into a bitmap", typed(T.color), T.byte, "store", cast("category")],
    ["char into a bitmap", typed(T.char), T.byte, "store", cast("category")],
    ["u8 into a bitmap", typed(T.u8), T.byte, "store", ELSEWHERE],
    ["a bitmap into f32", typed(T.byte), T.f32, "store", cast("category")],
    ["a bitmap into bool", typed(T.byte), T.bool, "store", cast("category")],
    ["a bitmap into i8", typed(T.byte), T.i8, "store", cast("signChange")],
    ["a bitmap into i16", typed(T.byte), T.i16, "store", cast("signChange")],
    ["a bitmap16 into u8", typed(T.word), T.u8, "store", cast("narrowing")],
    ["a bitmap16 into i8", typed(T.word), T.i8, "store", cast("narrowing")],
    ["a bitmap into u16", typed(T.byte), T.u16, "store", CONVERTS],
    ["a bitmap into an enum", typed(T.byte), T.color, "store", ELSEWHERE],
    [
      "a bitmap into a header int of unread width",
      typed(T.byte),
      type({ typeName: "int", category: "signed", bitWidth: null }),
      "store",
      ELSEWHERE,
    ],
    ["a bitmap into another", typed(T.byte), T.word, "store", ELSEWHERE],
    // A bit range is filled operand by operand (#1754)
    [
      "a bitmap16 into an 8-bit range",
      typed(T.word),
      T.u8Bits,
      "store",
      ELSEWHERE,
    ],
    // A bitmap cast to an integer is its holding integer's cast
    ["(u8)bitmap16", typed(T.word), T.u8, "cast", cast("narrowing")],
    ["(i8)bitmap8", typed(T.byte), T.i8, "cast", cast("signChange")],
    ["(u16)bitmap8", typed(T.byte), T.u16, "cast", CONVERTS],
    ["(f32)bitmap8", typed(T.byte), T.f32, "cast", ELSEWHERE],
    ["(u8)(bitmap16 + 1)", evaluated(T.word), T.u8, "cast", ELSEWHERE],
    ["integer narrowing", typed(T.u32), T.i8, "store", ELSEWHERE],
    ["integer cast", typed(T.u32), T.i8, "cast", ELSEWHERE],
    ["array into bool", typed(T.u8x4), T.bool, "store", ELSEWHERE],
    ["array of another size", typed(T.u8x4), T.u8x5, "store", ELSEWHERE],
    ["u32 into a struct", typed(T.u32), T.point, "store", ELSEWHERE],
    ["u32 into an enum", typed(T.u32), T.color, "store", ELSEWHERE],
    ["u32 into a string", typed(T.u32), T.string8, "store", ELSEWHERE],
    ["constant into u32", { kind: "constant" }, T.u32, "store", ELSEWHERE],
    [
      "struct literal",
      { kind: "untypedLiteral", literal: "struct" },
      T.point,
      "store",
      ELSEWHERE,
    ],
    [
      "string literal",
      { kind: "untypedLiteral", literal: "string" },
      T.u32,
      "store",
      ELSEWHERE,
    ],
    // Values with no type: each a case decided, none skipped
    [
      "a header value cnx cannot read",
      { kind: "leftToC" },
      T.u32,
      "store",
      CONVERTS,
    ],
    [
      "a bare enum member",
      { kind: "bareEnumMember" },
      T.color,
      "store",
      ELSEWHERE,
    ],
    [
      "a function into a header type cnx does not read",
      typed(T.helper),
      T.csiBytes,
      "store",
      CONVERTS,
    ],
    [
      "an untyped cnx value",
      { kind: "cnxUntyped" },
      T.u32,
      "store",
      { kind: "untypedValue" },
    ],
  ];

  it.each(rows)("%s", (_name, value, place, landing, expected) => {
    expect(TypeFit.judge(value, place, landing)).toEqual(expected);
  });
});
