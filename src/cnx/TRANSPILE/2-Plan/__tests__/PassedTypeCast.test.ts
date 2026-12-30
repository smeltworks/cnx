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

const operation = (
  level: "shift" | "relational",
  operator: "<<" | ">",
  ...operands: TExpression[]
): TExpression => ({
  ...node,
  kind: "binary",
  level,
  operands,
  operators: operands.slice(1).map(() => operator),
});
const not = (operand: TExpression): TExpression => ({
  ...node,
  kind: "unary",
  operator: "!",
  operand,
});

/** Nothing is a const's value, written at its type or typed */
const PLAIN: IWrittenArgumentForms = {
  isInlinedConst: () => false,
  isWrittenAtItsType: () => false,
  fixedType: () => null,
  valueType: () => null,
};

/**
 * `a` and `b` are objects of `type`, `small` is a `u8` and `ADDRESS` a const
 * written as its value; `modelled` has a type a header spelled, which cnx
 * models as `type` and C may name otherwise
 */
const objectsOf = (type: string): IWrittenArgumentForms => {
  const fixedType = (expression: TExpression): string | null => {
    if (expression.kind !== "identifier") return null;
    if (expression.name === "a" || expression.name === "b") return type;
    return expression.name === "small" ? "u8" : null;
  };
  return {
    ...PLAIN,
    isInlinedConst: (expression) =>
      expression.kind === "identifier" && expression.name === "ADDRESS",
    fixedType,
    valueType: (expression) =>
      expression.kind === "identifier" && expression.name === "modelled"
        ? type
        : fixedType(expression),
  };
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
    ["a u8 sum of two objects", sum(name("a"), name("b")), "u8", "uint8_t"],
    ["an i16 negation", negated(name("a")), "i16", "int16_t"],
    ["a u8 conditional", chosen(name("a"), literal("1")), "u8", "uint8_t"],
    // CONTROLS: an object is passed as it is
    ["a name", name("a"), "u8", null],
    ["a member", member(name("config"), "address"), "u8", null],
    // and so is a form this plans no cast for
    ["a form no cast is planned for", { ...node, kind: "sizeof" }, "u8", null],
  ])("%s of typed objects", (_title, argument, passedType, cast) => {
    expect(PassedTypeCast.of(argument, passedType, objectsOf(passedType))).toBe(
      cast,
    );
  });

  // #2768 review: C types an operation at `int`'s width or more from its
  // operands, so an object of the passed type must give it that type
  it.each<[string, TExpression, string, string | null]>([
    ["a u32 sum with a number", sum(name("a"), literal("1")), "u32", null],
    ["an i64 negation", negated(name("a")), "i64", null],
    ["a u64 sum of objects", sum(name("a"), name("b")), "u64", null],
    ["a u64 sum with a u8", sum(name("a"), name("small")), "u64", null],
    ["a u32 sum with a const", sum(name("a"), name("ADDRESS")), "u32", null],
    [
      "a u32 sum with a comparison, an `int`",
      sum(name("a"), bracketed(operation("relational", ">", name("a")))),
      "u32",
      null,
    ],
    [
      "a u64 shift by a number, typed by its left operand",
      operation("shift", "<<", name("a"), literal("1")),
      "u64",
      null,
    ],
    [
      "a u32 comparison",
      operation("relational", ">", name("a")),
      "u32",
      "uint32_t",
    ],
    ["a u32 `!`", not(name("a")), "u32", "uint32_t"],
    // `1ULL` is an `unsigned long long`, which outranks an `unsigned long`
    [
      "a u64 sum with a number",
      sum(name("a"), literal("1")),
      "u64",
      "uint64_t",
    ],
    [
      "a u64 sum with a const",
      sum(name("a"), name("ADDRESS")),
      "u64",
      "uint64_t",
    ],
    [
      "a u64 sum with a nested number",
      sum(name("a"), bracketed(sum(name("b"), literal("1")))),
      "u64",
      "uint64_t",
    ],
    // A type a header spelled may outrank the passed type
    [
      "a u64 sum with a modelled type",
      sum(name("a"), name("modelled")),
      "u64",
      "uint64_t",
    ],
    [
      "a u64 sum with a form of no type",
      sum(name("a"), { ...node, kind: "sizeof" }),
      "u64",
      "uint64_t",
    ],
  ])("%s", (_title, argument, passedType, cast) => {
    expect(PassedTypeCast.of(argument, passedType, objectsOf(passedType))).toBe(
      cast,
    );
  });

  // MISRA C:2012 Rule 10.8, ADR-024 _Generated C_: a cast around an operation
  // none of whose operands has the passed type would widen a composite
  // expression. It is written as C computes it until its operands are
  // converted where they are read (#1754)
  it.each<[string, TExpression, string]>([
    [
      "a u32 sum of a u8 and a number",
      sum(name("small"), literal("5u32")),
      "u32",
    ],
    ["a u32 sum of u8s", sum(name("small"), name("small")), "u32"],
    [
      "a u16 sum of a u8 and a number",
      sum(name("small"), literal("5u16")),
      "u16",
    ],
    ["a u32 sum of numbers", sum(name("ADDRESS"), literal("1")), "u32"],
    [
      "a u64 shift of a number, typed by its left operand",
      operation("shift", "<<", literal("1"), name("a")),
      "u64",
    ],
    [
      "a u32 negation of such a sum",
      negated(bracketed(sum(name("small"), literal("5u32")))),
      "u32",
    ],
    [
      "a u32 conditional with such a sum for an arm",
      chosen(sum(name("small"), literal("5u32")), literal("6u32")),
      "u32",
    ],
  ])("plans no cast around %s", (_title, argument, passedType) => {
    expect(
      PassedTypeCast.of(argument, passedType, objectsOf(passedType)),
    ).toBeNull();
  });

  // CONTROLS: an operand of the passed type makes the cast one back to it
  it.each<[string, TExpression, string, string]>([
    ["a u8 sum of an object", sum(name("a"), literal("1")), "u8", "uint8_t"],
    [
      "a u16 sum of an object and a u8",
      sum(name("a"), name("small")),
      "u16",
      "uint16_t",
    ],
    [
      "a u64 sum of a modelled type and a number",
      sum(name("modelled"), literal("1")),
      "u64",
      "uint64_t",
    ],
    [
      "a u32 conditional with a sum of an object for an arm",
      chosen(sum(name("a"), name("modelled")), literal("6u32")),
      "u32",
      "uint32_t",
    ],
    // No operation: a number, a negated one and a conditional of numbers
    ["a u32 number", literal("5u32"), "u32", "uint32_t"],
    ["a u32 negated const", negated(name("ADDRESS")), "u32", "uint32_t"],
    [
      "a u32 conditional of numbers",
      chosen(literal("5u32"), literal("6u32")),
      "u32",
      "uint32_t",
    ],
  ])("still casts %s", (_title, argument, passedType, cast) => {
    expect(PassedTypeCast.of(argument, passedType, objectsOf(passedType))).toBe(
      cast,
    );
  });

  it("asks an operation 2.3 writes at its type for that type, not for its operands'", () => {
    const isHelped = (expression: TExpression): boolean =>
      expression.kind === "binary" && expression.level === "additive";
    const helped = (type: string): IWrittenArgumentForms => ({
      ...objectsOf("u32"),
      isWrittenAtItsType: isHelped,
      valueType: (expression) =>
        isHelped(expression) ? type : objectsOf("u32").valueType(expression),
    });
    // `cnx_clamp_add_u32(small, 5U) << 1U`: the helper's call is a `uint32_t`
    const shifted = operation(
      "shift",
      "<<",
      bracketed(sum(name("small"), literal("5"))),
      literal("1"),
    );
    expect(PassedTypeCast.of(shifted, "u32", helped("u32"))).toBe("uint32_t");
    // CONTROL: a helper that returns a narrower type gives no such operand
    expect(PassedTypeCast.of(shifted, "u32", helped("u16"))).toBeNull();
  });

  // #2768 review: a ternary of two objects is the object it chose in C++,
  // which a cast would make a temporary
  it.each<[string, TExpression, string, string | null]>([
    ["a u8 one of two objects", chosen(name("a"), name("b")), "u8", null],
    [
      "a u8 one of bracketed objects",
      chosen(bracketed(name("a")), name("b")),
      "u8",
      null,
    ],
    ["a u64 one of two objects", chosen(name("a"), name("b")), "u64", null],
    ["a u32 one with a number", chosen(name("a"), literal("9")), "u32", null],
    [
      "a u8 one with a number",
      chosen(name("a"), literal("7")),
      "u8",
      "uint8_t",
    ],
    [
      "a u8 one with a const",
      chosen(name("a"), name("ADDRESS")),
      "u8",
      "uint8_t",
    ],
    [
      "a u8 one with an operation",
      chosen(sum(name("a"), name("b")), name("b")),
      "u8",
      "uint8_t",
    ],
    [
      "a u16 one with a u8",
      chosen(name("a"), name("small")),
      "u16",
      "uint16_t",
    ],
    [
      "a u32 one of two numbers",
      chosen(literal("5u32"), literal("6u32")),
      "u32",
      "uint32_t",
    ],
    [
      "a u64 one with a number",
      chosen(name("a"), literal("1")),
      "u64",
      "uint64_t",
    ],
    [
      "a u64 one with a modelled type",
      chosen(name("modelled"), name("a")),
      "u64",
      "uint64_t",
    ],
  ])("a conditional: %s", (_title, argument, passedType, cast) => {
    expect(PassedTypeCast.of(argument, passedType, objectsOf(passedType))).toBe(
      cast,
    );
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

  it("does not cast a constant sum of objects, which is written out", () => {
    // Its value is known, and it is still C's `+` of two `uint32_t` objects
    expect(
      PassedTypeCast.of(sum(name("a"), name("b")), "u32", objectsOf("u32")),
    ).toBeNull();
  });

  it("does not cast an operation 2.3 already writes at the passed type", () => {
    const helped = (type: string): IWrittenArgumentForms => ({
      ...PLAIN,
      isWrittenAtItsType: () => true,
      fixedType: () => type,
      valueType: () => type,
    });
    const clamped = sum(name("a"), literal("1"));
    expect(PassedTypeCast.of(clamped, "u8", helped("u8"))).toBeNull();
    expect(
      PassedTypeCast.of(negated(name("a")), "i8", helped("i8")),
    ).toBeNull();
    expect(PassedTypeCast.of(clamped, "u64", helped("u64"))).toBeNull();
    // CONTROLS: the same sum left as C's `+` is cast, and so is one written
    // at another type than it is passed at
    expect(PassedTypeCast.of(clamped, "u8", objectsOf("u8"))).toBe("uint8_t");
    expect(PassedTypeCast.of(clamped, "u16", helped("u8"))).toBe("uint16_t");
  });
});
