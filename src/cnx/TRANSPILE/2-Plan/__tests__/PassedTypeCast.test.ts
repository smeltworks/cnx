/**
 * Unit tests for PassedTypeCast (#2768): which written forms of an argument
 * already have the type C or C++ is handed it at, and which are cast to it.
 */
import { describe, expect, it } from "vitest";
import PassedTypeCast from "../PassedTypeCast";
import type IWrittenArgumentForms from "../types/IWrittenArgumentForms";
import type TExpression from "../../../types/syntax/TExpression";
import TestSourceSpan from "../../../types/__testUtils__/testSourceSpan";

const node = { span: TestSourceSpan.at(1), written: "" };

const literal = (text: string): TExpression => ({
  ...node,
  kind: "literal",
  literalKind: "suffixedDecimal",
  text,
});
const name = (text: string): TExpression => ({
  ...node,
  kind: "identifier",
  name: text,
});
const bracketed = (expression: TExpression): TExpression => ({
  ...node,
  kind: "parenthesized",
  expression,
});
const negated = (operand: TExpression): TExpression => ({
  ...node,
  kind: "unary",
  operator: "-",
  operand,
});
const sum = (...operands: TExpression[]): TExpression => ({
  ...node,
  kind: "binary",
  level: "additive",
  operands,
  operators: operands.slice(1).map(() => "+" as const),
});
const chosen = (
  whenTrue: TExpression,
  whenFalse: TExpression,
): TExpression => ({
  ...node,
  kind: "ternary",
  condition: name("ready"),
  whenTrue,
  whenFalse,
});
const member = (primary: TExpression, text: string): TExpression => ({
  ...node,
  kind: "postfix",
  primary,
  ops: [{ ...node, kind: "member", name: text, nameSpan: node.span }],
});

/** Nothing is a const's value, a folded number or already written at its type */
const PLAIN: IWrittenArgumentForms = {
  isInlinedConst: () => false,
  isFolded: () => false,
  isWrittenAtItsType: () => false,
};

describe("PassedTypeCast.of (#2768)", () => {
  it.each<[string, TExpression, string, string | null]>([
    // C has no literal of these types, and a literal's C type differs by
    // target, so a number that names its type is cast at every width
    ["a u8 literal", literal("5u8"), "u8", "uint8_t"],
    ["a u32 literal", literal("5u32"), "u32", "uint32_t"],
    ["an i64 literal", literal("5i64"), "i64", "int64_t"],
    ["a bracketed literal", bracketed(literal("5u16")), "u16", "uint16_t"],
    ["a negated literal", negated(literal("5i8")), "i8", "int8_t"],
    ["a negated wide literal", negated(literal("5i64")), "i64", "int64_t"],
    // C computes these at `int`
    ["a u8 sum", sum(name("a"), literal("1")), "u8", "uint8_t"],
    ["an i16 negation", negated(name("a")), "i16", "int16_t"],
    ["a u8 conditional", chosen(name("a"), literal("1")), "u8", "uint8_t"],
    // CONTROLS: an operation at `int`'s width or more keeps its type in C
    ["a u32 sum", sum(name("a"), literal("1")), "u32", null],
    ["an i64 negation", negated(name("a")), "i64", null],
    ["a u64 conditional", chosen(name("a"), name("b")), "u64", null],
    // CONTROLS: an object already has its declared type
    ["a name", name("a"), "u8", null],
    ["a member", member(name("config"), "address"), "u8", null],
  ])("%s of a plain value", (_title, argument, passedType, cast) => {
    expect(PassedTypeCast.of(argument, passedType, PLAIN)).toBe(cast);
  });

  it.each<[string, TExpression]>([
    ["a bare name", name("ADDRESS")],
    ["a member", member({ ...node, kind: "root", root: "this" }, "ADDRESS")],
  ])("casts %s written as a const's value", (_title, argument) => {
    const forms = { ...PLAIN, isInlinedConst: () => true };
    expect(PassedTypeCast.of(argument, "u8", forms)).toBe("uint8_t");
    // CONTROL: the same name emitted as an object is not cast
    expect(PassedTypeCast.of(argument, "u8", PLAIN)).toBeNull();
  });

  it("casts a folded operation at every width, since it is written as a number", () => {
    const forms = { ...PLAIN, isFolded: () => true };
    const folded = sum(name("ADDRESS"), literal("1"));
    expect(PassedTypeCast.of(folded, "u8", forms)).toBe("uint8_t");
    expect(PassedTypeCast.of(folded, "u32", forms)).toBe("uint32_t");
  });

  it("does not cast an operation 2.3 already writes at its type", () => {
    const forms = { ...PLAIN, isWrittenAtItsType: () => true };
    const clamped = sum(name("a"), literal("1"));
    expect(PassedTypeCast.of(clamped, "u8", forms)).toBeNull();
    expect(PassedTypeCast.of(negated(name("a")), "i8", forms)).toBeNull();
    // CONTROL: the same sum left as C's `+` is cast
    expect(PassedTypeCast.of(clamped, "u8", PLAIN)).toBe("uint8_t");
  });

  it("asks whether an operation is folded first", () => {
    const forms = {
      ...PLAIN,
      isFolded: () => true,
      isWrittenAtItsType: () => true,
    };
    expect(PassedTypeCast.of(sum(name("A"), name("B")), "u8", forms)).toBe(
      "uint8_t",
    );
  });
});
