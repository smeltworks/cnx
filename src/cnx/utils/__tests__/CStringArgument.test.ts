import { describe, expect, it } from "vitest";
import CStringArgument from "../CStringArgument";
import SymbolTable from "../../PARSE/3-Declare/SymbolTable";
import ESourceLanguage from "../types/ESourceLanguage";
import TestSourceSpan from "../../types/__testUtils__/testSourceSpan";
import type ICTypeNames from "../types/ICTypeNames";

const TYPEDEFS = [
  ["text_t", "char*", true],
  ["chars_t", "char*", false],
  ["alias_t", "text_t", false],
  ["bytes_t", "uint8_t*", false],
  ["character", "char", false],
  ["letter", "char", true],
  // #2541: `typedef const chars_t fixed_t` is a const pointer to characters
  // that are not const
  ["fixed_t", "chars_t", true],
] as const;

/** The `<stdint.h>` names the compiler's macros define, as gcc spells them */
const INTEGER_TYPES = new Map([
  ["uint8_t", "unsigned char"],
  ["int8_t", "signed char"],
  ["uint16_t", "short unsigned int"],
]);

/** #2348 review: which C parameters a string is built for, and which returns may point into it */
const symbols = (
  typedefs: ReadonlyArray<readonly [string, string, boolean]> = TYPEDEFS,
): ICTypeNames => {
  const table = new SymbolTable();
  for (const [name, type, isConst] of typedefs) {
    table.addCSymbol({
      name,
      kind: "type",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "c.h",
      span: TestSourceSpan.at(1),
      visibility: "public",
      type,
      ...(isConst ? { isConst: true } : {}),
    });
  }
  return {
    symbolTable: table,
    program: { headerIntegerType: (name) => INTEGER_TYPES.get(name) ?? null },
  };
};

describe("CStringArgument", () => {
  it("builds for a char pointer, however it is spelled", () => {
    const table = symbols();
    for (const type of [
      "char*",
      "const char *",
      "text_t",
      "alias_t",
      "character*",
    ]) {
      expect(CStringArgument.isBuiltFor({ type }, table)).toBe(true);
    }
    for (const arrayDimensions of [[16], [""]]) {
      expect(
        CStringArgument.isBuiltFor(
          { type: "const char", isArray: true, arrayDimensions },
          table,
        ),
      ).toBe(true);
      expect(
        CStringArgument.isBuiltFor(
          { type: "character", isArray: true, arrayDimensions },
          table,
        ),
      ).toBe(true);
    }
  });

  // #1498 review: `char names[2][16]` is a pointer to rows, and a declarator
  // 1.2 reads no size of, `(**rows)[16]`, is no `char*` either
  it("builds for a char array of one dimension only", () => {
    const table = symbols();
    expect(
      CStringArgument.isBuiltFor(
        { type: "char", isArray: true, arrayDimensions: [2, 16] },
        table,
      ),
    ).toBe(false);
    expect(
      CStringArgument.isBuiltFor({ type: "char", isArray: true }, table),
    ).toBe(false);
  });

  it("builds for nothing else", () => {
    const table = symbols();
    expect(CStringArgument.isBuiltFor(undefined, table)).toBe(false);
    for (const type of ["uint8_t*", "bytes_t", "char", "char**", "void*"]) {
      expect(CStringArgument.isBuiltFor({ type }, table)).toBe(false);
    }
    expect(
      CStringArgument.isBuiltFor(
        { type: "uint8_t", isArray: true, arrayDimensions: [8] },
        table,
      ),
    ).toBe(false);
    // a typedef the run never declared
    expect(CStringArgument.isBuiltFor({ type: "text_t" }, symbols([]))).toBe(
      false,
    );
  });

  it("finds a return that can point at characters", () => {
    const table = symbols();
    for (const type of [
      "char*",
      "unsigned char*",
      "void*",
      "text_t",
      "character*",
      // ADR-045: a typedef of `char` of any sign; uint8_t is `unsigned char`
      "uint8_t*",
      "const int8_t *",
      "bytes_t",
    ]) {
      expect(CStringArgument.mayPointInto(type, table)).toBe(true);
    }
    for (const type of ["FILE*", "int", "uint16_t*"]) {
      expect(CStringArgument.mayPointInto(type, table)).toBe(false);
    }
    expect(CStringArgument.mayPointInto(null, table)).toBe(false);
  });

  it("takes a <stdint.h> name's type from the compiler, not from a header typedef of it", () => {
    // avr-libc: `typedef unsigned int uint8_t __attribute__((__mode__(__QI__)))`,
    // an `unsigned int` to a reader that does not see the attribute
    const avr = symbols([
      ["uint8_t", "unsigned int", false],
      ["uint16_t", "unsigned int", false],
    ]);
    expect(CStringArgument.mayPointInto("uint8_t*", avr)).toBe(true);
    expect(CStringArgument.mayPointInto("uint16_t*", avr)).toBe(false);
    expect(CStringArgument.isBuiltFor({ type: "uint8_t*" }, avr)).toBe(false);
  });

  it("finds a char pointer C may write through", () => {
    const table = symbols();
    expect(CStringArgument.isWritableCharPointer("char*", table)).toBe(true);
    expect(CStringArgument.isWritableCharPointer("chars_t", table)).toBe(true);
    expect(CStringArgument.isWritableCharPointer("fixed_t", table)).toBe(true);
    expect(CStringArgument.isWritableCharPointer("character*", table)).toBe(
      true,
    );
    for (const type of [
      "const char*",
      "text_t",
      "alias_t",
      "uint8_t*",
      "letter*",
    ]) {
      expect(CStringArgument.isWritableCharPointer(type, table)).toBe(false);
    }
  });

  // #1609 (ADR-046): the accept side of that read -- the only spelling a place
  // may take where a cnx `cstring` goes, typedefs followed on both sides of
  // the `*`. Verdicts asserted, never silence: a writable `char*`, one pointer
  // short or long of it, or an array of a C's `char`s is not a `const char*`.
  it("takes a const char pointer, and only one", () => {
    const table = symbols();
    for (const type of [
      "const char*",
      "const char *",
      "text_t",
      "alias_t",
      "letter*",
    ]) {
      expect(CStringArgument.constCharPointer(type, table)).toBe(true);
    }
    for (const type of [
      "char*",
      "chars_t",
      // a const POINTER to characters that are not const (#2541): the
      // constness lands on the pointer, not what it points at
      "fixed_t",
      "char**",
      "uint8_t*",
      "bytes_t",
      "char",
      "void*",
    ]) {
      expect(CStringArgument.constCharPointer(type, table)).toBe(false);
    }
    // a typedef the run never declared: not a `const char*`, not unknown
    expect(CStringArgument.constCharPointer("text_t", symbols([]))).toBe(false);
  });
});
