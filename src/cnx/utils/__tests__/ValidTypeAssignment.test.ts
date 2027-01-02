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
const DEV_PLACE = TypeAssignmentTable.DEV_PLACE;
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
      facts({ numberName: "an integer" }, { pointer: DEV_PLACE }),
      none("numberIntoPointer"),
    ],
    [
      "a struct where C holds a pointer",
      typed(T.point),
      T.u32,
      facts({ struct: "Point" }, { pointer: DEV_PLACE }),
      none("structIntoScalar"),
    ],
    [
      "a function where C holds a pointer is the function's pair",
      typed(T.helper),
      T.u32,
      facts({}, { pointer: DEV_PLACE }),
      none("functionIntoValue"),
    ],
    [
      "a pointer where a number goes",
      typed(T.u32),
      T.u8,
      facts({ pointer: DEV }, { numberType: "u8" }),
      none("pointerIntoNumber"),
    ],
    [
      "a held u8 into a u8 is not the same type",
      typed(T.u8),
      T.u8,
      facts({ pointer: DEV }, { numberType: "u8" }),
      none("pointerIntoNumber"),
    ],
    [
      "two held u8s are the same type",
      typed(T.u8),
      T.u8,
      facts({ pointer: DEV }, { pointer: DEV_PLACE }),
      SAME,
    ],
    [
      "a number where a struct goes",
      typed(T.u32),
      T.point,
      facts({ numberName: "an integer" }, { struct: "Point" }),
      none("valueIntoStruct"),
    ],
    [
      "a string where a struct goes",
      { kind: "untypedLiteral", literal: "string" },
      T.point,
      facts({ isString: true }, { struct: "Point" }),
      none("valueIntoStruct"),
    ],
    [
      "a pointer where a struct goes",
      typed(T.u32),
      T.point,
      facts({ pointer: DEV }, { struct: "Point" }),
      none("valueIntoStruct"),
    ],
    [
      "another struct where a struct goes",
      typed(T.u32),
      T.point,
      facts({ struct: "Other" }, { struct: "Point" }),
      none("valueIntoStruct"),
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
    // ADR-024: a whole array is no single value, and a struct holds one
    [
      "a whole array where a struct goes",
      typed(T.u8x4),
      T.point,
      facts({}, { struct: "Point" }),
      none("arrayIntoValue"),
    ],
    [
      "an array of a struct where that struct goes",
      typed({ ...T.point, dimensions: [2] }),
      T.point,
      facts({}, { struct: "Point" }),
      none("arrayIntoValue"),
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
      facts({ struct: "Point" }, { numberType: "u32" }),
      none("structIntoScalar"),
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
      none("valueIntoEnum"),
    ],
    [
      "another enum where an enum goes",
      typed(T.color),
      facts({ enumValue: { kind: "enum", typeName: "Color" } }, MODE),
      none("valueIntoEnum"),
    ],
    [
      "a value of no enum where an enum goes, a struct among them",
      typed(T.point),
      facts({ enumValue: { kind: "other" }, struct: "Point" }, MODE),
      none("valueIntoEnum"),
    ],
    [
      "a string where an enum goes is the string's pair",
      { kind: "untypedLiteral", literal: "string" },
      facts({ isString: true }, { ...MODE, numberType: "Mode" }),
      none("stringIntoNumber"),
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
      facts({ isString: false }, { takesWholeString: true }),
      none("valueIntoString"),
    ],
    [
      "a value cnx cannot tell is a string is not judged",
      typed(T.u32),
      T.string8,
      facts({ isString: null }, { takesWholeString: true }),
      ELSEWHERE,
    ],
    [
      "a string where a string<N> goes",
      typed(T.string8),
      T.string8,
      facts({ isString: true }, { takesWholeString: true }),
      SAME,
    ],
    [
      "a function where a string<N> goes is E0978's",
      typed(T.helper),
      T.string8,
      facts({ isString: false }, { takesWholeString: true }),
      none("functionIntoValue"),
    ],
    [
      "a string where a number goes",
      { kind: "untypedLiteral", literal: "string" },
      T.u32,
      facts({ isString: true }, { numberType: "u32" }),
      none("stringIntoNumber"),
    ],
    [
      "a whole string<N> where a number goes",
      typed(T.string8),
      T.u32,
      facts({ isString: true }, { numberType: "u32" }),
      none("stringIntoNumber"),
    ],
    [
      "a string's character where a number goes is a character, not a string",
      typed(T.char),
      T.u8,
      facts(
        { isString: true, numberName: "a character" },
        { numberType: "u8" },
      ),
      cast("category"),
    ],
    [
      // #1498 review: one answer to "is this a string" on both branches, so a
      // char[N] is a string where a number goes as it is where a string<N> goes
      "a char[N] where a number goes is a string",
      typed(type({ ...T.char, dimensions: [8] })),
      T.u32,
      facts({ isString: true }, { numberType: "u32" }),
      none("stringIntoNumber"),
    ],
    [
      "a string where neither a number nor a string<N> goes",
      { kind: "untypedLiteral", literal: "string" },
      T.point,
      facts({ isString: true }),
      ELSEWHERE,
    ],
  ] as const)("%s", (_name, value, place, given, expected) => {
    expect(ValidTypeAssignment.judge(value, place, given)).toEqual(expected);
  });
});

// A C function's pointer parameter: 2.1 gives it no type, only its facts
// E0866: an array is never converted (ADR-014, ADR-035)
describe("ValidTypeAssignment.judge, a whole array", () => {
  const u8x = (...dimensions: (number | string)[]) => ({
    ...T.u8x4,
    dimensions,
  });
  /** What a header's element no reading names has: no type at all */
  const NAMELESS = {
    category: "none",
    bitWidth: null,
    form: { kind: "foreign", indeterminate: false },
  } as const;
  /** A pointer typedef's element, which the walk of its type ends at */
  const POINTERS = { ...T.csiBytes, cPointer: true } as const;
  /** A header's array of C pointers: `int *slots[4]` */
  const HEADER_POINTERS = {
    ...T.u8x4,
    typeName: null,
    ...NAMELESS,
    cPointer: true,
  } as const;
  /** A header's array of a type a macro names: `vendor_count_t counts[4]` */
  const HEADER_UNKNOWN = { ...T.u8x4, typeName: null, ...NAMELESS } as const;
  const copied = facts({}, { wholeArray: "declaration" });
  const passed = facts({}, { wholeArray: "parameter" });
  it.each([
    [
      "of another size, copied",
      typed(T.u8x4),
      T.u8x5,
      copied,
      none("arrayShape"),
    ],
    [
      "of another size, passed",
      typed(T.u8x4),
      T.u8x5,
      passed,
      none("arrayShape"),
    ],
    ["of another rank", typed(u8x(4)), u8x(2, 2), passed, none("arrayShape")],
    // ADR-045: a string<N> is stored as char[N + 1], so an array of them
    // reaches C's rows of char as those rows (#1498 review: `string<15>[2]`
    // for `const char names[2][16]`, which C accepts, was E0866)
    [
      "of string<8>, into C's rows of nine chars",
      typed({ ...T.string8, dimensions: [2] }),
      { ...T.char, dimensions: [2, 9] },
      passed,
      CONVERTS,
    ],
    [
      "of string<8>, into C's rows of sixteen chars",
      typed({ ...T.string8, dimensions: [2] }),
      { ...T.char, dimensions: [2, 16] },
      passed,
      { kind: "noConversion", reason: "arrayShape", shape: [2, 9] },
    ],
    [
      "of string<8>, into C's chars of its own rank",
      typed({ ...T.string8, dimensions: [2] }),
      { ...T.char, dimensions: [2] },
      passed,
      none("arrayElement"),
    ],
    // Nothing terminates C's rows, so they are no strings
    [
      "of C's rows of nine chars, into string<8>s",
      typed({ ...T.char, dimensions: [2, 9] }),
      { ...T.string8, dimensions: [2] },
      passed,
      none("arrayShape"),
    ],
    // A callee reads its parameter, so a size that does not fold may agree
    // (#2194); a copy writes, so its sizes are the same (#1209)
    ["of an unfolded size, passed", typed(u8x("N")), T.u8x4, passed, CONVERTS],
    ["for an unfolded size, passed", typed(T.u8x4), u8x("N"), passed, CONVERTS],
    [
      "of an unfolded size, copied",
      typed(u8x("N")),
      T.u8x4,
      copied,
      none("arrayShape"),
    ],
    ["of one unfolded size, copied", typed(u8x("N")), u8x("N"), copied, SAME],
    [
      "of another element type",
      typed({ ...T.u8x4, typeName: "u16", bitWidth: 16 }),
      T.u8x4,
      copied,
      none("arrayElement"),
    ],
    [
      "of another enum",
      typed({ ...T.color, dimensions: [2] }),
      { ...T.mode, dimensions: [2] },
      passed,
      none("arrayElement"),
    ],
    [
      "of an unfolded size and another element type, passed",
      typed({ ...u8x("N"), typeName: "i8", category: "signed" }),
      T.u8x4,
      passed,
      none("arrayElement"),
    ],
    // A list, a string or a scalar is ADR-035's value rules'
    ["a scalar", typed(T.u8), T.u8x4, copied, ELSEWHERE],
    // #1498 review: an array of a header's type cnx does not read has its
    // shape judged before its element
    [
      "of an unread header type and another size, copied",
      typed({ ...POINTERS, dimensions: [4] }),
      { ...POINTERS, dimensions: [2] },
      copied,
      none("arrayShape"),
    ],
    [
      "of a type cnx reads nothing of and another size, passed",
      typed({ ...HEADER_UNKNOWN, dimensions: [2] }),
      T.u8x4,
      passed,
      none("arrayShape"),
    ],
    // A C pointer cnx reads no target of is C's to compare with another
    // element C holds as a pointer, and no number (#1498 review: both
    // reached C, which rejected them)
    [
      "of a pointer typedef, into an array of numbers",
      typed({ ...POINTERS, dimensions: [4] }),
      T.u8x4,
      passed,
      none("arrayElement"),
    ],
    [
      "of numbers, into an array of a pointer typedef",
      typed(T.u8x4),
      { ...POINTERS, dimensions: [4] },
      copied,
      none("arrayElement"),
    ],
    [
      "of a header's C pointers, into numbers",
      typed(HEADER_POINTERS),
      T.u8x4,
      passed,
      none("arrayElement"),
    ],
    [
      "of a header's C pointers, into an array of a pointer typedef",
      typed(HEADER_POINTERS),
      { ...POINTERS, dimensions: [4] },
      passed,
      CONVERTS,
    ],
    [
      "of a pointer typedef, into an array of handles",
      typed({ ...POINTERS, dimensions: [2] }),
      { ...T.point, handleTypeName: "Point", dimensions: [2] },
      passed,
      CONVERTS,
    ],
    [
      "of a pointer typedef, into an array of callbacks",
      typed({ ...POINTERS, dimensions: [2] }),
      T.helperArray,
      passed,
      CONVERTS,
    ],
    [
      "of C strings, into an array of a pointer typedef",
      typed({ ...T.point, typeName: "cstring", dimensions: [2] }),
      { ...POINTERS, dimensions: [2] },
      passed,
      CONVERTS,
    ],
    [
      "of structs, into an array of a pointer typedef",
      typed({ ...T.point, dimensions: [2] }),
      { ...POINTERS, dimensions: [2] },
      passed,
      none("arrayElement"),
    ],
    // An element of a type cnx reads nothing of -- one a macro names, a C++
    // template's instance -- is C's against any element (#1498 review: a
    // typedef of a macro's `unsigned short` was taken for no `u16`)
    [
      "of a type cnx reads nothing of, into numbers",
      typed(HEADER_UNKNOWN),
      T.u8x4,
      passed,
      CONVERTS,
    ],
    [
      "of numbers, into an unread header type that is no pointer",
      typed(T.u8x4),
      { ...T.csiBytes, dimensions: [4] },
      copied,
      CONVERTS,
    ],
    // Two C function-pointer types are one when C says so: an alias is
    [
      "of one C function pointer type, into another's",
      typed({ ...T.opFnArray, typeName: "op_alias" }),
      T.opFnArray,
      passed,
      CONVERTS,
    ],
    [
      "of a cnx callback, into a C function pointer's",
      typed(T.helperArray),
      T.opFnArray,
      passed,
      CONVERTS,
    ],
    // A cnx callback type is its own (ADR-029), and a function is no number
    [
      "of a cnx callback, into another's",
      typed(T.helperArray),
      { ...T.other, dimensions: [2] },
      passed,
      none("arrayElement"),
    ],
    [
      "of C function pointers, into an array of numbers",
      typed({ ...T.opFnArray, dimensions: [4] }),
      T.u8x4,
      passed,
      none("arrayElement"),
    ],
  ] as const)("%s", (_name, value, place, given, expected) => {
    expect(ValidTypeAssignment.judge(value, place, given)).toEqual(expected);
  });
});

describe("ValidTypeAssignment.judgeWithoutPlaceType", () => {
  it.each([
    [
      "a number for a pointer parameter",
      facts({ numberName: "an integer" }, { pointer: DEV_PLACE }),
      none("numberIntoPointer"),
    ],
    [
      "a value that is no number is the address rules'",
      facts({}, { pointer: DEV_PLACE }),
      ELSEWHERE,
    ],
  ] as const)("%s", (_name, given, expected) => {
    expect(
      ValidTypeAssignment.judgeWithoutPlaceType(typed(T.u32), given),
    ).toEqual(expected);
  });
});

// ADR-029, ADR-040: a function into a place of a function type is decided
// by whether its type is the one the place takes, as 2.1 compared them
// (`signature`), and by the nominal rule
describe("ValidTypeAssignment.judge, a function into a function type", () => {
  it.each([
    [
      "a function of another signature",
      typed(T.other),
      T.helper,
      facts({}, {}, "mismatch"),
      none("otherSignature"),
    ],
    [
      "a function of the place's signature",
      typed(T.other),
      T.helper,
      facts({}, {}, "match"),
      CONVERTS,
    ],
    [
      "a function whose type is not read is C's to compare",
      typed(T.other),
      T.helper,
      facts({}, {}, "unknown"),
      CONVERTS,
    ],
    [
      "a callback type a struct's field has, into another callback type",
      typed(T.other),
      T.helper,
      facts({ nominalCallback: true }, {}, "match"),
      none("nominalCallback"),
    ],
    [
      "a signature that differs is reported before the nominal rule",
      typed(T.other),
      T.helper,
      facts({ nominalCallback: true }, {}, "mismatch"),
      none("otherSignature"),
    ],
    [
      "a nominal callback into its own type",
      typed(T.helper),
      T.helper,
      facts({ nominalCallback: true }, {}, "match"),
      SAME,
    ],
    [
      "a nominal callback into an ISR, which takes any void() function",
      typed(T.other),
      T.isr,
      facts({ nominalCallback: true }, {}, "match"),
      CONVERTS,
    ],
    [
      "a function into an ISR of another signature",
      typed(T.helper),
      T.isr,
      facts({}, {}, "mismatch"),
      none("otherSignature"),
    ],
    [
      "a nominal callback into a header function pointer of its type",
      typed(T.other),
      T.opFn,
      facts({ nominalCallback: true }, {}, "match"),
      CONVERTS,
    ],
    [
      "a function into a header function pointer of another type",
      typed(T.helper),
      T.opFn,
      facts({}, {}, "mismatch"),
      none("otherSignature"),
    ],
    [
      "a header function into a callback of another signature",
      typed(T.sensorRead),
      T.helper,
      facts({}, {}, "mismatch"),
      none("otherSignature"),
    ],
    [
      "a header function into a header function pointer of its type",
      typed(T.sensorRead),
      T.opFn,
      facts({}, {}, "match"),
      CONVERTS,
    ],
    [
      "a header function into a header function pointer of another type",
      typed(T.sensorRead),
      T.opFn,
      facts({}, {}, "mismatch"),
      none("otherSignature"),
    ],
  ] as const)("%s", (_name, value, place, given, expected) => {
    expect(ValidTypeAssignment.judge(value, place, given)).toEqual(expected);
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
    // A literal takes the second question, and a bit range is judged by its bits
    ["integer literal into u32", typed(T.integerLiteral), T.u32, ELSEWHERE],
    ["bit range into u8", typed(T.u8Bits), T.u8, CONVERTS],
    // Question 2: no conversion exists
    ["function into u32", typed(T.helper), T.u32, none("functionIntoValue")],
    // A header's field of a type cnx does not read may point to a function:
    // `struct Holder { hook_t slot; }` in a header read as C++
    [
      "function into a header field cnx names no type of",
      typed(T.helper),
      T.unreadField,
      CONVERTS,
    ],
    [
      "header function pointer into a header field cnx names no type of",
      typed(T.opFn),
      T.unreadField,
      CONVERTS,
    ],
    // #2065, #2543: a header's function pointer holds a function
    [
      "header function pointer into u32",
      typed(T.opFn),
      T.u32,
      none("functionIntoValue"),
    ],
    [
      "number into a header function pointer",
      typed(T.u32),
      T.opFn,
      none("valueIntoFunction"),
    ],
    ["header function pointer into its own type", typed(T.opFn), T.opFn, SAME],
    [
      "array of header function pointers into u32",
      typed(T.opFnArray),
      T.u32,
      none("arrayIntoValue"),
    ],
    ["function into bool", typed(T.helper), T.bool, none("functionIntoValue")],
    ["function into f32", typed(T.helper), T.f32, none("functionIntoValue")],
    [
      "function into a bitmap",
      typed(T.helper),
      T.flags,
      none("functionIntoValue"),
    ],
    [
      "function into a struct",
      typed(T.helper),
      T.point,
      none("functionIntoValue"),
    ],
    [
      "function into an enum",
      typed(T.helper),
      T.color,
      none("functionIntoValue"),
    ],
    [
      "function into a string",
      typed(T.helper),
      T.string8,
      none("functionIntoValue"),
    ],
    [
      "header function into u32",
      typed(T.sensorRead),
      T.u32,
      none("functionIntoValue"),
    ],
    ["u32 into a callback", typed(T.u32), T.helper, none("valueIntoFunction")],
    [
      "literal into a callback",
      typed(T.integerLiteral),
      T.helper,
      none("valueIntoFunction"),
    ],
    [
      "enum into a callback",
      typed(T.color),
      T.helper,
      none("valueIntoFunction"),
    ],
    [
      "callback array into a callback",
      typed(T.helperArray),
      T.helper,
      none("valueIntoFunction"),
    ],
    [
      "constant into a callback",
      { kind: "constant", source: "integerMacro" },
      T.helper,
      none("valueIntoFunction"),
    ],
    [
      "constant into a header function pointer",
      { kind: "constant", source: "integerMacro" },
      T.opFn,
      none("valueIntoFunction"),
    ],
    ["number into an ISR", typed(T.u32), T.isr, none("valueIntoFunction")],
    ["array into u32", typed(T.u8x4), T.u32, none("arrayIntoValue")],
    ["array into a bitmap", typed(T.u8x4), T.flags, none("arrayIntoValue")],
    // A whole array is no single value, a bool's place included (#1498 review)
    ["array into bool", typed(T.u8x4), T.bool, none("arrayIntoValue")],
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
    // ADR-024: no float converts to an integer but by a cast (E0891)
    ["d * d into u32", evaluated(T.kTimesD), T.u32, cast("floatToInteger")],
    [
      "k * 0.1 into i8",
      evaluated(T.kTimesLiteral),
      T.i8,
      cast("floatToInteger"),
    ],
    ["f32 into u32", typed(T.f32), T.u32, cast("floatToInteger")],
    ["f64 into i16", typed(T.f64), T.i16, cast("floatToInteger")],
    ["2.5 into u32", typed(T.floatLiteral), T.u32, cast("floatToInteger")],
    ["-wide into u8", evaluated(T.u32), T.u8, cast("narrowing")],
    [
      "1.5 into a bitmap",
      typed(T.floatLiteral),
      T.byte,
      cast("floatToInteger"),
    ],
    ["f32 into a bitmap", typed(T.f32), T.byte, cast("floatToInteger")],
    // #2684 decides an operation's float operand into a bitmap (E0810)
    ["p * d into a bitmap", evaluated(T.kTimesD), T.byte, ELSEWHERE],
    // ADR-024 (MISRA C:2012 Rule 10.3): a Boolean, a character or an enum
    // keeps its category, a literal's and an operation's included
    ["bool into u32", typed(T.bool), T.u32, cast("category")],
    ["enum into i8", typed(T.color), T.i8, cast("category")],
    ["char into i16", typed(T.char), T.i16, cast("category")],
    ["true into u8", typed(T.trueLiteral), T.u8, cast("category")],
    ["true into f32", typed(T.trueLiteral), T.f32, cast("category")],
    ["'a' into u8", typed(T.charLiteral), T.u8, cast("category")],
    ["'a' into f32", typed(T.charLiteral), T.f32, cast("category")],
    ["'a' into a bitmap", typed(T.charLiteral), T.byte, cast("category")],
    ["'a' + 1 into u32", evaluated(T.charPlusOne), T.u32, cast("category")],
    ["'a' + 1 into f32", evaluated(T.charPlusOne), T.f32, cast("category")],
    // An operation into a bitmap is the operation's rules' (#2583, #2684)
    ["'a' + 1 into a bitmap", evaluated(T.charPlusOne), T.byte, ELSEWHERE],
    // A bit range is filled by the bits ADR-007 judges
    ["bool into an 8-bit range", typed(T.bool), T.u8Bits, ELSEWHERE],
    // An extraction reinterprets bits and has no category (ADR-072)
    ["an 8-bit extraction into u8", typed(T.u8Bits), T.u8, CONVERTS],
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
    // ADR-024: an integer converts to one no narrower and of its sign
    ["integer narrowing", typed(T.u32), T.i8, cast("narrowing")],
    ["integer sign change", typed(T.u32), T.i32, cast("signChange")],
    ["integer widening", typed(T.u8), T.u32, CONVERTS],
    // ADR-034: a field holds its own width, so a u8 is no u8 field of 7 bits
    [
      "u8 into a 7-bit u8 field",
      typed(T.u8),
      { ...T.u8, bitWidth: 7 },
      cast("narrowing"),
    ],
    // A window into an array holds one element: no whole array lands
    ["array into a window of another size", typed(T.u8x4), T.u8x5, ELSEWHERE],
    ["u32 into a struct", typed(T.u32), T.point, ELSEWHERE],
    ["u32 into an enum", typed(T.u32), T.color, ELSEWHERE],
    ["u32 into a string", typed(T.u32), T.string8, ELSEWHERE],
    [
      "constant into u32",
      { kind: "constant", source: "integerMacro" },
      T.u32,
      ELSEWHERE,
    ],
    // ADR-024: a constant is a number, which lands in no bool
    [
      "a length into bool",
      { kind: "constant", source: "length" },
      T.bool,
      cast("category"),
    ],
    [
      "an integer macro into bool",
      { kind: "constant", source: "integerMacro" },
      T.bool,
      cast("category"),
    ],
    // ADR-024: a Boolean takes only a Boolean
    ["u32 into bool", typed(T.u32), T.bool, cast("category")],
    ["f32 into bool", typed(T.f32), T.bool, cast("category")],
    ["enum into bool", typed(T.color), T.bool, cast("category")],
    ["char into bool", typed(T.char), T.bool, cast("category")],
    ["'a' into bool", typed(T.charLiteral), T.bool, cast("category")],
    ["1 into bool", typed(T.integerLiteral), T.bool, cast("category")],
    ["1 + 1 into bool", evaluated(T.literalSum), T.bool, cast("category")],
    ["wide + 1 into bool", evaluated(T.u32), T.bool, cast("category")],
    ["true into bool", typed(T.trueLiteral), T.bool, CONVERTS],
    ["a comparison into bool", evaluated(T.bool), T.bool, SAME],
    ["an untyped number into bool", typed(T.untypedNumber), T.bool, ELSEWHERE],
    // ADR-072: an extraction is judged by its bits; one bit is a Boolean
    ["a 1-bit extraction into bool", typed(T.oneBit), T.bool, CONVERTS],
    [
      "an extraction of unread width into bool",
      typed(T.unreadBits),
      T.bool,
      CONVERTS,
    ],
    [
      "an 8-bit extraction into bool",
      typed(T.u8Bits),
      T.bool,
      cast("narrowing"),
    ],
    // A bit window is filled by the bits ADR-007 judges
    ["u32 into a bit window", typed(T.u32), T.bitWindow, ELSEWHERE],
    [
      "an integer macro into a bit window",
      { kind: "constant", source: "integerMacro" },
      T.bitWindow,
      ELSEWHERE,
    ],
    // An operation with an untyped operand is no literal
    ["x + 1 into bool", evaluated(T.untypedPlusOne), T.bool, ELSEWHERE],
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
    // ADR-029: a function's place takes a function, and a string is none
    [
      "string literal into a callback",
      { kind: "untypedLiteral", literal: "string" },
      T.helper,
      none("valueIntoFunction"),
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
    expect(ValidTypeAssignment.judge(value, place, facts())).toEqual(expected);
  });
});
