/**
 * #1619, #2774: C type identity, as E0879 judges a callback's signature and
 * a pointer argument's innermost type is compared (`CPointerParameter`).
 * "unknown" where the run cannot read a type in full, never "mismatch".
 */
import { describe, expect, it } from "vitest";

import CTypeIdentity from "../CTypeIdentity";
import TestCTypeContext from "../__testUtils__/testCTypeContext";
import SymbolTable from "../../PARSE/3-Declare/SymbolTable";
import ESourceLanguage from "../types/ESourceLanguage";
import TestSourceSpan from "../../types/__testUtils__/testSourceSpan";
import type ICTypeContext from "../types/ICTypeContext";

/**
 * A header's typedefs, and a struct `Sample` with one field; a C++ header's
 * class `Widget`, and its aliases: `Gadget` of its own struct tag, `GadgetRef`
 * of a pointer to it, and `Pending`, one 1.3 records no type of
 */
const table = (): SymbolTable => {
  const symbols = new SymbolTable();
  for (const [name, type, extra] of [
    ["SampleRef", "Sample *", {}],
    ["CByte", "uint8_t", { isConst: true }],
    ["Handler", "uint8_t (*)(int32_t)", {}],
    ["Row", "uint8_t", { arrayDimensions: [4] }],
    ["loop_a", "loop_b", {}],
    ["loop_b", "loop_a", {}],
  ] as const) {
    symbols.addCSymbol({
      name,
      kind: "type",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "c.h",
      span: TestSourceSpan.at(1),
      visibility: "public",
      type,
      ...extra,
    });
  }
  for (const [name, type] of [
    ["Gadget", "struct Gadget"],
    ["GadgetRef", "Gadget *"],
    ["Pending", null],
  ] as const) {
    symbols.addCppSymbol({
      name,
      unqualifiedName: name,
      kind: "type",
      sourceLanguage: ESourceLanguage.Cpp,
      sourceFile: "cpp.hpp",
      span: TestSourceSpan.at(1),
      visibility: "public",
      ...(type !== null && { type }),
    });
  }
  symbols.addCppSymbol({
    name: "Widget",
    unqualifiedName: "Widget",
    kind: "class",
    sourceLanguage: ESourceLanguage.Cpp,
    sourceFile: "cpp.hpp",
    span: TestSourceSpan.at(1),
    visibility: "public",
    hasAggregateShape: false,
  });
  symbols.registerCStructFields(
    "Sample",
    new Map([["value", { name: "value", type: "int32_t" }]]),
    "c.h",
  );
  return symbols;
};

/** The context, with `uint32_t` an `unsigned int` and C++ chosen or not */
const context = (cppMode: boolean): ICTypeContext => {
  const base = TestCTypeContext.of(table());
  return {
    ...base,
    program: {
      ...base.program,
      headerIntegerType: (name: string) =>
        name === "uint32_t" ? "unsigned int" : null,
      cppMode: () => cppMode,
    },
  };
};

const parsed = (text: string) => CTypeIdentity.parse(text, false, false);

describe("CTypeIdentity.parse", () => {
  it("reads a pointer's pointee qualifiers apart from its base", () => {
    expect(CTypeIdentity.parse("const Reading*", false, false)).toEqual({
      base: "Reading",
      indirection: "*",
      pointeeConst: true,
      pointeeVolatile: false,
      baseConst: false,
      baseVolatile: false,
    });
  });

  it("reads a value's own qualifiers, given apart or spelled", () => {
    expect(CTypeIdentity.parse("uint8_t", true, false, true)).toMatchObject({
      indirection: "",
      baseConst: true,
      baseVolatile: true,
      pointeeConst: false,
    });
  });

  it("reads an array as one pointer more, and a reference by its &", () => {
    expect(CTypeIdentity.parse("Reading", false, true).indirection).toBe("*");
    expect(CTypeIdentity.parse("const Reading&", false, false)).toMatchObject({
      indirection: "&",
      pointeeConst: true,
    });
  });
});

describe("CTypeIdentity.same", () => {
  it.each([
    ["the same spelling", "int32_t", "int32_t", "match"],
    [
      "integer words in another order",
      "long unsigned int",
      "unsigned long",
      "match",
    ],
    ["a stdint name and its type", "uint32_t", "unsigned int", "match"],
    ["two integers of one width", "unsigned int", "unsigned long", "mismatch"],
    ["a typedef of a pointer", "SampleRef", "Sample*", "match"],
    ["a typedef of a const type", "CByte*", "const uint8_t*", "match"],
    ["a pointee's const", "Sample*", "const Sample*", "mismatch"],
    ["a struct and its tag", "struct Sample", "Sample", "match"],
    ["bool and _Bool", "bool", "_Bool", "match"],
    ["a name no header declares", "time_t", "int64_t", "unknown"],
    ["a typedef of a function pointer", "Handler", "Handler", "match"],
    ["a function pointer and a value", "Handler", "int", "unknown"],
    ["a typedef of an array", "Row", "uint8_t*", "unknown"],
    // #2777: a C++ header's aliases are followed as a C header's typedefs are
    ["a C++ alias and a C++ class", "Gadget", "Widget", "mismatch"],
    ["a C++ alias of a pointer", "GadgetRef", "Gadget*", "match"],
    ["a C++ alias of no recorded type", "Pending", "int32_t", "unknown"],
  ] as const)("compares %s: %s, %s", (_case, one, other, match) => {
    expect(CTypeIdentity.same(parsed(one), parsed(other), context(false))).toBe(
      match,
    );
  });

  it("ends a typedef cycle at the name it saw twice", () => {
    expect(
      CTypeIdentity.resolve(parsed("loop_a"), context(false)),
    ).toMatchObject({
      base: "loop_a",
    });
  });
});

describe("CTypeIdentity.combined", () => {
  it.each([
    [[], "match"],
    [["match", "match"], "match"],
    [["match", "unknown"], "unknown"],
    [["unknown", "mismatch"], "mismatch"],
  ] as const)("combines %j as %s", (verdicts, match) => {
    expect(CTypeIdentity.combined(verdicts)).toBe(match);
  });
});

describe("CTypeIdentity.sameFunctionType", () => {
  const spelling = (result: string, parameters: string) => ({
    result,
    parameters,
  });

  it.each([
    [
      "named parameters",
      "uint8_t",
      "(int32_t code)",
      "uint8_t",
      "(int32_t)",
      "match",
    ],
    [
      "a parameter's own const",
      "void",
      "(const int32_t)",
      "void",
      "(int32_t)",
      "match",
    ],
    [
      "a pointee's const",
      "uint8_t",
      "(const char*)",
      "uint8_t",
      "(char*)",
      "mismatch",
    ],
    [
      "another result",
      "uint8_t",
      "(int32_t)",
      "uint16_t",
      "(int32_t)",
      "mismatch",
    ],
    [
      "another count",
      "void",
      "(int32_t)",
      "void",
      "(int32_t, int32_t)",
      "mismatch",
    ],
    [
      "a stdint name and its type",
      "void",
      "(uint32_t)",
      "void",
      "(unsigned int)",
      "match",
    ],
    ["an ellipsis", "void", "(int, ...)", "void", "(int, int)", "mismatch"],
    [
      "a name no header declares",
      "void",
      "(time_t)",
      "void",
      "(int64_t)",
      "unknown",
    ],
    [
      "an array parameter and the pointer it is",
      "void",
      "(char rows[2])",
      "void",
      "(char*)",
      "match",
    ],
    [
      "arrays of one row size",
      "void",
      "(const uint8_t grid[4][8])",
      "void",
      "(const uint8_t (*rows)[0x8])",
      "match",
    ],
    [
      "arrays of one row size, their elements spelled two ways",
      "void",
      "(const uint32_t grid[4][8])",
      "void",
      "(const unsigned int (*rows)[8])",
      "match",
    ],
    [
      "arrays of two row sizes",
      "void",
      "(uint8_t grid[4][8])",
      "void",
      "(uint8_t grid[4][6])",
      "mismatch",
    ],
    [
      "an array's element const",
      "void",
      "(const uint8_t values[4])",
      "void",
      "(uint8_t* values)",
      "mismatch",
    ],
    [
      "a row and a pointer",
      "void",
      "(uint8_t grid[4][8])",
      "void",
      "(uint8_t*)",
      "mismatch",
    ],
    [
      "a row sized by a name",
      "void",
      "(uint8_t grid[4][ROW])",
      "void",
      "(uint8_t grid[4][8])",
      "unknown",
    ],
    [
      "an array of an array typedef",
      "void",
      "(Row ids[2])",
      "void",
      "(uint8_t ids[2][4])",
      "unknown",
    ],
    [
      "a pointer to a function, spelled two ways",
      "void",
      "(void (*done)(int))",
      "void",
      "(void (*finished)(int))",
      "unknown",
    ],
    [
      "a reference and a reference to const",
      "void",
      "(const Sample& s)",
      "void",
      "(Sample& s)",
      "mismatch",
    ],
    ["no parameter, spelled two ways", "void", "()", "void", "(void)", "match"],
    ["an unprototyped list", "void", "()", "void", "(int)", "unknown"],
  ] as const)(
    "compares %s",
    (_case, oneResult, oneParameters, otherResult, otherParameters, match) => {
      expect(
        CTypeIdentity.sameFunctionType(
          spelling(oneResult, oneParameters),
          spelling(otherResult, otherParameters),
          context(false),
        ),
      ).toBe(match);
    },
  );

  it("reads C++'s empty list as no parameter", () => {
    expect(
      CTypeIdentity.sameFunctionType(
        spelling("void", "()"),
        spelling("void", "(int)"),
        context(true),
      ),
    ).toBe("mismatch");
  });
});
