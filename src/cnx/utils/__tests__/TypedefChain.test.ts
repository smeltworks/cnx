import { describe, expect, it } from "vitest";

import TypedefChain from "../TypedefChain";
import CppResolver from "../../PARSE/3-Declare/cpp";
import HeaderParser from "../../PARSE/2-Parse/HeaderParser";
import SymbolTable from "../../PARSE/3-Declare/SymbolTable";
import ESourceLanguage from "../types/ESourceLanguage";
import TestSourceSpan from "../../types/__testUtils__/testSourceSpan";

/**
 * `typedef char* names_t[4]`, a typedef of a const pointer, one of a function
 * type, two of `void` and a cycle
 */
function typedefs(): SymbolTable {
  const table = new SymbolTable();
  const add = (name: string, type: string, facts: object = {}): void =>
    table.addCSymbol({
      name,
      kind: "type",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "c.h",
      span: TestSourceSpan.at(1),
      visibility: "public",
      type,
      ...facts,
    });
  add("names_t", "char*", { arrayDimensions: [4] });
  add("fixed_t", "char*", { isConstPointer: true });
  add("text_t", "fixed_t", { isConst: true });
  add("handler_t", "uint8_t (int32_t, const char*)", { isFunctionType: true });
  add("VOID", "void");
  add("NOTHING", "VOID", { isConst: true });
  add("handle_t", "void*");
  add("loop_a", "loop_b");
  add("loop_b", "loop_a");
  return table;
}

describe("TypedefChain", () => {
  it("follows each typedef, with what it was declared", () => {
    expect(TypedefChain.of("const text_t", typedefs())).toEqual([
      {
        type: "fixed_t",
        isConst: true,
        isConstPointer: false,
        arrayDimensions: [],
        isFunctionType: false,
      },
      {
        type: "char*",
        isConst: false,
        isConstPointer: true,
        arrayDimensions: [],
        isFunctionType: false,
      },
    ]);
    expect(TypedefChain.of("names_t", typedefs())).toEqual([
      {
        type: "char*",
        isConst: false,
        isConstPointer: false,
        arrayDimensions: [4],
        isFunctionType: false,
      },
    ]);
  });

  // #2774: a function type's link says so, as its symbol does
  it("says which typedef names a function type", () => {
    expect(TypedefChain.of("handler_t", typedefs())).toEqual([
      {
        type: "uint8_t (int32_t, const char*)",
        isConst: false,
        isConstPointer: false,
        arrayDimensions: [],
        isFunctionType: true,
      },
    ]);
  });

  it("ends at a typedef it has followed, at no typedef and at no table", () => {
    expect(
      TypedefChain.of("loop_a", typedefs()).map((link) => link.type),
    ).toEqual(["loop_b", "loop_a"]);
    expect(TypedefChain.of("uint8_t", typedefs())).toEqual([]);
    expect(TypedefChain.of("text_t", null)).toEqual([]);
  });

  it("drops const and volatile, and spaces them out", () => {
    expect(TypedefChain.unqualified("const  volatile uint8_t")).toBe("uint8_t");
  });
});

describe("TypedefChain.namesVoid", () => {
  it.each(["void", "const void", "VOID", "NOTHING", "volatile NOTHING"])(
    "%s is void",
    (type) => {
      expect(TypedefChain.namesVoid(type, typedefs())).toBe(true);
    },
  );

  it.each(["void*", "handle_t", "VOID*", "unknown_t", "loop_a", "names_t", ""])(
    "'%s' is not",
    (type) => {
      expect(TypedefChain.namesVoid(type, typedefs())).toBe(false);
    },
  );

  // The C++ parser loses the `typedef` before an `__attribute__`, and what is
  // left declares a variable
  describe("through a typedef recorded as a variable", () => {
    const namesVoid = (header: string): boolean => {
      const { syntax } = HeaderParser.parseCpp(header);
      if (syntax === null) throw new Error("the header did not parse");
      const table = new SymbolTable();
      table.addCppSymbols(CppResolver.resolve(syntax, "api.hpp").symbols);
      return TypedefChain.namesVoid("result_t", table);
    };

    it.each([
      "typedef __attribute__((unused)) void result_t;",
      "typedef __attribute__((unused)) void lost_t; typedef lost_t result_t;",
      "typedef void kept_t; typedef __attribute__((unused)) kept_t result_t;",
    ])("%s is void", (header) => {
      expect(namesVoid(header)).toBe(true);
    });

    it.each([
      "typedef __attribute__((unused)) void *result_t;",
      "typedef __attribute__((unused)) void (*result_t)(int);",
      "typedef __attribute__((unused)) int result_t;",
      "extern result_t result_t;",
    ])("%s is not", (header) => {
      expect(namesVoid(header)).toBe(false);
    });
  });
});
