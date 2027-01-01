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
    ["Rows", "Row", { arrayDimensions: [2] }],
    ["ConstRow", "uint8_t", { arrayDimensions: [4], isConst: true }],
    ["Names", "char*", { arrayDimensions: [2], isConst: true }],
    ["RowRef", "Row *", {}],
    ["Pairs", "struct { int x; }", { arrayDimensions: [2] }],
    ["FixedText", "char*", { isConst: true, isConstPointer: true }],
    ["Mode", "enum {MODE_OFF,MODE_ON}", {}],
    ["ModeAlias", "Mode", {}],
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

/** A level's qualifiers, as `parse` reads them */
const level = (isConst = false, isVolatile = false, isRestrict = false) => ({
  isConst,
  isVolatile,
  isRestrict,
});

describe("CTypeIdentity.parse", () => {
  it("reads a pointer's pointee qualifiers apart from its base", () => {
    expect(CTypeIdentity.parse("const Reading*", false, false)).toEqual({
      base: "Reading",
      indirection: "*",
      levels: [level(true), level()],
    });
  });

  it("reads a value's own qualifiers, given apart or spelled", () => {
    expect(CTypeIdentity.parse("uint8_t", true, false, true)).toEqual({
      base: "uint8_t",
      indirection: "",
      levels: [level(true, true)],
    });
  });

  it("reads an array as one pointer more, and a reference by its &", () => {
    expect(CTypeIdentity.parse("Reading", false, true)).toEqual({
      base: "Reading",
      indirection: "*",
      levels: [level(), level()],
    });
    expect(CTypeIdentity.parse("const Reading&", false, false)).toEqual({
      base: "Reading",
      indirection: "&",
      levels: [level(true), level()],
    });
  });

  // #2776 review: one `const` flag for the whole type made these one type
  it("reads each pointer level's qualifiers where they are written", () => {
    expect(parsed("char * const *").levels).toEqual([
      level(),
      level(true),
      level(),
    ]);
    expect(parsed("const char **").levels).toEqual([
      level(true),
      level(),
      level(),
    ]);
    expect(parsed("volatile uint8_t * restrict * const").levels).toEqual([
      level(false, true),
      level(false, false, true),
      level(true),
    ]);
  });
});

// #1609: a struct with no name is its text, whose `*` and `const` are its
// members'
describe("CTypeIdentity on a struct with no name", () => {
  const unnamed = "struct { const char *name; }";
  const other = "struct { const char *label; }";

  /** The context, its table holding the members each struct was recorded with */
  const withMembers = (): ICTypeContext => {
    const base = context(false);
    const symbolTable = table();
    symbolTable.addStructField(
      unnamed,
      "name",
      "char*",
      undefined,
      undefined,
      "h.h",
    );
    symbolTable.addStructField(
      other,
      "label",
      "char*",
      undefined,
      undefined,
      "h.h",
    );
    return { ...base, symbolTable };
  };

  it("reads only the pointers and qualifiers written outside it", () => {
    expect(parsed(`const ${unnamed} *`)).toEqual({
      base: unnamed,
      indirection: "*",
      levels: [level(true), level()],
    });
  });

  it.each([
    ["itself", unnamed, "match"],
    ["another", other, "mismatch"],
    ["a named one", "Sample", "mismatch"],
  ])("compares it with %s", (_what, type, match) => {
    expect(
      CTypeIdentity.same(
        parsed(`${unnamed}*`),
        parsed(`${type}*`),
        withMembers(),
      ),
    ).toBe(match);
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
    // #2776 review: each pointer level's qualifiers are the type's own,
    // where the outermost level's are the object's
    ["const on another level", "char*const*", "const char**", "mismatch"],
    ["const on one level more", "const char*const*", "char*const*", "mismatch"],
    [
      "const on the outermost level",
      "char*const*const",
      "char*const*",
      "match",
    ],
    ["restrict on an inner level", "char*restrict*", "char**", "mismatch"],
    ["restrict on the outermost level", "char*restrict", "char*", "match"],
    [
      "a typedef's const on its pointer",
      "const SampleRef*",
      "Sample*const*",
      "match",
    ],
    [
      "a typedef's const, not its pointee's",
      "const SampleRef*",
      "const Sample**",
      "mismatch",
    ],
    [
      "a typedef's own const pointer",
      "FixedText*",
      "const char*const*",
      "match",
    ],
    ["a typedef's own const pointer", "FixedText*", "const char**", "mismatch"],
    ["an unnamed enum and its alias", "Mode*", "ModeAlias*", "match"],
    ["an unnamed enum and an integer", "Mode*", "uint8_t*", "mismatch"],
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

describe("CTypeIdentity.isRead", () => {
  it.each([
    ["CByte", true],
    ["SampleRef", true],
    ["Mode", true],
    ["Row", false],
    ["Handler", false],
    ["time_t", false],
  ])("%s: %s", (type, isRead) => {
    expect(CTypeIdentity.isRead(type, context(false))).toBe(isRead);
  });
});

describe("CTypeIdentity.asParameter", () => {
  /** The type, with each pointer level's const, the pointee's first */
  const read = (type: string, isConst = false) => {
    const taken = CTypeIdentity.asParameter(type, isConst, table());
    return [
      `${taken.base}${taken.indirection}`,
      taken.levels.map((level) => level.isConst),
    ];
  };

  // An array's `const` is its elements' (C11 6.7.3p9), a pointer's its own
  it.each([
    ["a value", "CByte", false, ["uint8_t", [true]]],
    ["a pointer", "SampleRef", false, ["Sample*", [false, false]]],
    ["a const pointer", "SampleRef", true, ["Sample*", [false, true]]],
    ["an array", "Row", false, ["uint8_t*", [false, false]]],
    ["a const array", "Row", true, ["uint8_t*", [true, false]]],
    ["an array of const", "ConstRow", false, ["uint8_t*", [true, false]]],
    ["an array of arrays", "Rows", false, ["uint8_t*", [false, false]]],
    ["a pointer to an array", "Row*", false, ["uint8_t*", [false, false]]],
    ["a pointer to a const array", "Row*", true, ["uint8_t*", [true, false]]],
    ["a type nothing declares", "time_t*", false, ["time_t*", [false, false]]],
    ["a pointer to a function", "Handler", false, ["Handler", [false]]],
  ])("reads %s, %s, const %s", (_case, type, isConst, taken) => {
    expect(read(type, isConst)).toEqual(taken);
  });

  it("ends a typedef cycle at the name it saw twice", () => {
    expect(read("loop_a")).toEqual(["loop_a", [false]]);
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
      "match",
    ],
    [
      "an array of an array typedef of another size",
      "void",
      "(Row ids[2])",
      "void",
      "(uint8_t ids[2][6])",
      "mismatch",
    ],
    // C reads an array typedef as the pointer it adjusts the parameter to
    ["an array typedef", "void", "(Row row)", "void", "(uint8_t*)", "match"],
    [
      "an array typedef's own const",
      "void",
      "(Row row)",
      "void",
      "(const uint8_t*)",
      "mismatch",
    ],
    [
      "a const on an array typedef's name",
      "void",
      "(const Row row)",
      "void",
      "(const uint8_t*)",
      "match",
    ],
    [
      "one array typedef, const and not",
      "void",
      "(const Row row)",
      "void",
      "(Row row)",
      "mismatch",
    ],
    [
      "a volatile on an array typedef's name",
      "void",
      "(volatile Row row)",
      "void",
      "(volatile uint8_t*)",
      "match",
    ],
    [
      "one array typedef, volatile and not",
      "void",
      "(volatile Row row)",
      "void",
      "(Row row)",
      "mismatch",
    ],
    [
      "one value typedef, volatile and not",
      "void",
      "(volatile time_t at)",
      "void",
      "(time_t at)",
      "match",
    ],
    [
      "one value typedef, const and not",
      "void",
      "(const time_t at)",
      "void",
      "(time_t at)",
      "match",
    ],
    [
      "an array typedef of arrays",
      "void",
      "(Rows grid)",
      "void",
      "(uint8_t grid[2][4])",
      "match",
    ],
    [
      "an array typedef of arrays and its element",
      "void",
      "(Rows grid)",
      "void",
      "(uint8_t*)",
      "mismatch",
    ],
    [
      "a pointer to an array typedef",
      "void",
      "(RowRef row)",
      "void",
      "(uint8_t (*row)[4])",
      "match",
    ],
    [
      "an array typedef of pointers",
      "void",
      "(Names names)",
      "void",
      "(const char**)",
      "match",
    ],
    [
      "an array typedef of pointers and const slots",
      "void",
      "(Names names)",
      "void",
      "(const char* const*)",
      "mismatch",
    ],
    [
      "an array typedef under two pointers",
      "void",
      "(Row** rows)",
      "void",
      "(uint8_t*)",
      "unknown",
    ],
    [
      "an array typedef of a struct with no name",
      "void",
      "(Pairs pairs)",
      "void",
      "(uint8_t*)",
      "unknown",
    ],
    [
      "a row sized by a name, and another element",
      "void",
      "(uint8_t grid[4][ROW])",
      "void",
      "(char grid[4][8])",
      "mismatch",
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

// ADR-029: which parts tell two function types apart, for the function cnx
// writes between a function and a place whose types spell a number two ways
describe("CTypeIdentity.comparedFunctionTypes", () => {
  it("gives each part's own answer beside the whole, the result's first", () => {
    const compared = CTypeIdentity.comparedFunctionTypes(
      { result: "uint32_t", parameters: "(int32_t code, const char *text)" },
      { result: "unsigned int", parameters: "(long code, const char *text)" },
      context(false),
    );

    expect(compared.match).toBe("mismatch");
    expect(compared.parts?.map((part) => part.match)).toEqual([
      "match",
      "mismatch",
      "match",
    ]);
    expect(
      compared.parts?.map((part) => [part.one.type, part.other.type]),
    ).toEqual([
      ["uint32_t", "unsigned int"],
      ["int32_t", "long"],
      ["const char*", "const char*"],
    ]);
  });

  it("gives the result alone for two lists that declare no parameter", () => {
    const compared = CTypeIdentity.comparedFunctionTypes(
      { result: "uint32_t", parameters: "(void)" },
      { result: "unsigned int", parameters: "()" },
      context(true),
    );

    expect(compared).toMatchObject({ match: "match" });
    expect(compared.parts).toHaveLength(1);
  });

  it("gives no parts where the lists declare different numbers of parameters", () => {
    expect(
      CTypeIdentity.comparedFunctionTypes(
        { result: "void", parameters: "(int32_t code)" },
        { result: "void", parameters: "(int32_t code, int32_t more)" },
        context(false),
      ),
    ).toEqual({ match: "mismatch", parts: null });
    // C's `f()` declares no prototype: the lists are not read, not different
    expect(
      CTypeIdentity.comparedFunctionTypes(
        { result: "void", parameters: "()" },
        { result: "void", parameters: "(int32_t code)" },
        context(false),
      ),
    ).toEqual({ match: "unknown", parts: null });
  });
});

describe("CTypeIdentity.numberNamed", () => {
  it.each([
    ["a <stdint.h> name, by the compiler's type", "uint32_t", "unsigned int"],
    ["C's words in any order", "long unsigned int", "unsigned long"],
    ["a header typedef, by the type it names", "CByte", "uint8_t"],
    [
      "a qualified spelling, without its qualifiers",
      "const uint32_t",
      "unsigned int",
    ],
    ["a name the run cannot follow, as itself", "unread_t", "unread_t"],
  ])("names %s", (_case, spelling, named) => {
    expect(CTypeIdentity.numberNamed(spelling, context(false))).toBe(named);
  });
});
