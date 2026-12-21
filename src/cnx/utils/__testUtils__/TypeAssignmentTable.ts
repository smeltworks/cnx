/**
 * The operand types and verdicts the tables of `ValidTypeAssignment` and
 * `ValidTypeCast` are written in (#1498): one vocabulary, so a row in one
 * table means what the same row means in the other.
 */
import type IOperandType from "../../types/IOperandType";
import type TTypeAssignmentValue from "../../types/TTypeAssignmentValue";
import type TTypeAssignmentVerdict from "../../types/TTypeAssignmentVerdict";
import type ITypeAssignmentFacts from "../../types/ITypeAssignmentFacts";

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
  /** `k * d`, an `f32 k` and an `f64 d`: C's `double` */
  kTimesD: type({
    typeName: "f64",
    category: "floating",
    bitWidth: null,
    form: {
      kind: "composite",
      leaves: [
        type({ typeName: "f32", category: "floating" }),
        null,
        type({ typeName: "f64", category: "floating", bitWidth: null }),
      ],
    },
  }),
  /** `k * 0.1`: the unsuffixed literal takes the destination's type */
  kTimesLiteral: type({
    typeName: "f64",
    category: "floating",
    bitWidth: null,
    form: {
      kind: "composite",
      leaves: [
        type({ typeName: "f32", category: "floating" }),
        type({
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
      ],
    },
  }),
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

const typed = (t: IOperandType): TTypeAssignmentValue => ({
  kind: "typed",
  type: t,
  evaluated: false,
});
/** A value an operator computes, `a + b`: the evaluation's (#1754) */
const evaluated = (t: IOperandType): TTypeAssignmentValue => ({
  kind: "typed",
  type: t,
  evaluated: true,
});
const cast = (
  reason: Extract<TTypeAssignmentVerdict, { kind: "needsCast" }>["reason"],
): TTypeAssignmentVerdict => ({ kind: "needsCast", reason });
const SAME: TTypeAssignmentVerdict = { kind: "same" };
const CONVERTS: TTypeAssignmentVerdict = { kind: "converts" };
const ELSEWHERE: TTypeAssignmentVerdict = { kind: "decidedElsewhere" };
const none = (
  reason: Extract<TTypeAssignmentVerdict, { kind: "noConversion" }>["reason"],
): TTypeAssignmentVerdict => ({ kind: "noConversion", reason });

const NO_FACT: ITypeAssignmentFacts = {
  struct: null,
  pointer: null,
  number: null,
  string: false,
  enumValue: { kind: "unresolved" },
  enumType: null,
};

/** What 2.1 knows of each side besides its type, with `over` changed */
const facts = (
  value: Partial<ITypeAssignmentFacts> = {},
  place: Partial<ITypeAssignmentFacts> = {},
) => ({
  value: { ...NO_FACT, ...value },
  place: { ...NO_FACT, ...place },
});
const DEV = { text: "Dev handle", declared: "Dev" };

/** The table vocabulary, as one default export */
class TypeAssignmentTable {
  static readonly T = T;
  static readonly typed = typed;
  static readonly evaluated = evaluated;
  static readonly cast = cast;
  static readonly SAME = SAME;
  static readonly CONVERTS = CONVERTS;
  static readonly ELSEWHERE = ELSEWHERE;
  static readonly none = none;
  static readonly facts = facts;
  static readonly DEV = DEV;
  static readonly type = type;
}

export default TypeAssignmentTable;
