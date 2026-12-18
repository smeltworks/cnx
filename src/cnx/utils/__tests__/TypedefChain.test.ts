import { describe, expect, it } from "vitest";

import TypedefChain from "../TypedefChain";
import SymbolTable from "../../PARSE/3-Declare/SymbolTable";
import ESourceLanguage from "../types/ESourceLanguage";
import TestSourceSpan from "../../types/__testUtils__/testSourceSpan";

/** `typedef char* names_t[4]`, a typedef of a const pointer, and a cycle */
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
      },
      {
        type: "char*",
        isConst: false,
        isConstPointer: true,
        arrayDimensions: [],
      },
    ]);
    expect(TypedefChain.of("names_t", typedefs())).toEqual([
      {
        type: "char*",
        isConst: false,
        isConstPointer: false,
        arrayDimensions: [4],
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
