/**
 * Unit tests for SubscriptDepth (Issue #1114): the limit of each run of
 * subscripts, measured against the value the run indexes.
 */
import { describe, it, expect } from "vitest";
import SubscriptDepth from "../SubscriptDepth";
import type IChainStep from "../../types/IChainStep";
import type IOperandType from "../../types/IOperandType";
import type TEssentialCategory from "../../types/TEssentialCategory";
import type TSubscriptRejection from "../../types/TSubscriptRejection";

const value = (
  typeName: string | null,
  options: {
    dimensions?: number[];
    bitWidth?: number | null;
    category?: TEssentialCategory;
    callbackTypeName?: string;
    functionPointer?: true;
  } = {},
): IOperandType => ({
  typeName,
  cType: null,
  dimensions: options.dimensions ?? [],
  category: options.category ?? "unsigned",
  bitWidth: options.bitWidth ?? null,
  stringCapacity: null,
  enumTypeName: null,
  bitmapTypeName: null,
  structTypeName: null,
  handleTypeName: null,
  callbackTypeName: options.callbackTypeName ?? null,
  ...(options.functionPointer && { functionPointer: true }),
  overflow: null,
  overflowBounds: null,
  hasSideEffect: false,
  volatileAccess: false,
  signChosenByCompiler: false,
  bitWidthUnread: false,
  form: { kind: "declared" },
  binding: null,
});

const step = (
  before: IOperandType | null,
  beforeIsBitField = false,
  subscriptRejection: TSubscriptRejection | null = null,
): IChainStep => ({
  before,
  subscript: null,
  after: null,
  property: null,
  callee: null,
  member: null,
  beforeNamesType: false,
  beforeIsBitField,
  subscriptRejection,
  fieldBits: null,
  enumField: null,
  beforeEnumField: null,
  beforeRegisterMember: null,
  beforeRegister: null,
  register: null,
  registerMember: null,
});

const ops = (...kinds: string[]) => kinds.map((kind) => ({ kind }));

describe("SubscriptDepth.limitOf", () => {
  it.each([
    ["a scalar u8", step(value("u8")), 1],
    ["a u8[4]", step(value("u8", { dimensions: [4] })), 2],
    [
      "a scalar bool",
      step(value("bool", { category: "boolean" }), false, "no_bits"),
      0,
    ],
    [
      "a scalar char",
      step(value("char", { category: "character" }), false, "no_bits"),
      0,
    ],
    // E0856 reads the classifier's reason, not the type's name
    ["a u8 rejected as no_bits", step(value("u8"), false, "no_bits"), 0],
    ["a char[4]", step(value("char", { dimensions: [4] })), 1],
    // ADR-045: its character, which has no bits to index (#2357)
    ["a string<8>", step(value("string<8>", { category: "none" })), 1],
    [
      "a string<8>[2]",
      step(value("string<8>", { category: "none", dimensions: [2] })),
      2,
    ],
    [
      "a 1-bit bitmap field (typed bool, no width)",
      step(value("bool"), true, "no_bits"),
      0,
    ],
    [
      "a 1-bit C bit-field",
      step(value("u32", { bitWidth: 1 }), true, "no_bits"),
      0,
    ],
    ["a 3-bit field", step(value("u8", { bitWidth: 3 }), true), 1],
    // #2065: a function has no bits, so only an array of them is indexed
    [
      "a cnx callback value",
      step(value("handler", { callbackTypeName: "handler", category: "none" })),
      0,
    ],
    [
      "a header's function pointer",
      step(value("op_t", { functionPointer: true, category: "none" })),
      0,
    ],
    [
      "an array of callbacks",
      step(
        value("handler", {
          callbackTypeName: "handler",
          category: "none",
          dimensions: [2],
        }),
      ),
      1,
    ],
  ])("%s takes %i", (_what, at, allowed) => {
    expect(SubscriptDepth.limitOf(at)?.allowed).toBe(allowed);
  });

  it("names a bit-field's declared width, and no width otherwise", () => {
    expect(
      SubscriptDepth.limitOf(step(value("bool"), true, "no_bits"))?.fieldWidth,
    ).toBe(1);
    expect(
      SubscriptDepth.limitOf(step(value("u32", { bitWidth: 3 }), true))
        ?.fieldWidth,
    ).toBe(3);
    expect(SubscriptDepth.limitOf(step(value("u8")))?.fieldWidth).toBeNull();
  });

  it.each([
    ["an untyped value (a C pointer)", step(value(null))],
    ["a struct", step(value("Point"))],
    ["a C string", step(value("cstring", { category: "none" }))],
    ["no value", step(null)],
  ])("does not measure %s", (_what, at) => {
    expect(SubscriptDepth.limitOf(at)).toBeNull();
  });
});

describe("SubscriptDepth.overIndexed", () => {
  it("measures each run against the value it indexes", () => {
    const runs = SubscriptDepth.overIndexed(
      ops("subscript", "member", "subscript", "subscript"),
      [
        step(value("Packet", { dimensions: [2] })),
        step(value("Packet")),
        step(value("u8")),
        step(null),
      ],
    );
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ start: 2, count: 2, allowed: 1 });
  });

  it("counts ops from the first typed step: a head's ops are not a run", () => {
    // `this.flags[4][3]`: `.flags` names the head, so the typer starts at `[4]`
    const runs = SubscriptDepth.overIndexed(
      ops("member", "subscript", "subscript"),
      [step(value("u8")), step(null)],
    );
    expect(runs).toMatchObject([{ start: 1, count: 2, allowed: 1 }]);
  });

  it("counts a string's character, and not from a substring", () => {
    // `name[0][1]` indexes a character; `name[0, 3]` is a string itself
    const chain = (first: IChainStep["subscript"]) =>
      SubscriptDepth.overIndexed(ops("subscript", "subscript"), [
        { ...step(value("string<8>")), subscript: first },
        step(null),
      ]);
    expect(chain("array_element")).toMatchObject([
      { start: 0, count: 2, allowed: 1 },
    ]);
    expect(chain("array_slice")).toEqual([]);
  });

  it("finds nothing in a chain within every limit", () => {
    expect(
      SubscriptDepth.overIndexed(ops("subscript", "subscript"), [
        step(value("u8", { dimensions: [4] })),
        step(value("u8")),
      ]),
    ).toEqual([]);
  });

  it("reports a later no_bits step when the leading value has no limit", () => {
    const runs = SubscriptDepth.overIndexed(ops("subscript", "subscript"), [
      step(value("int", { category: "none" })),
      step(value("bool", { category: "boolean" }), false, "no_bits"),
    ]);
    expect(runs).toMatchObject([{ start: 1, count: 1, allowed: 0 }]);
  });

  it("does not duplicate a run its leading depth check already reported", () => {
    const runs = SubscriptDepth.overIndexed(ops("subscript", "subscript"), [
      step(value("u8")),
      step(value("bool", { category: "boolean" }), false, "no_bits"),
    ]);
    expect(runs).toMatchObject([{ start: 0, count: 2, allowed: 1 }]);
    expect(runs).toHaveLength(1);
  });
});
