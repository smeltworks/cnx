/**
 * E0979 and E0980 (#1498): a built-in type's name -- `ISR` (ADR-040,
 * E0979), `cstring` (ADR-046, E0980) -- that a header the file sees declares
 * too. Reaching a header's
 * symbol needs the real 1.3 and 1.4, so these live beside the host.
 */
import { describe, expect, it } from "vitest";
import UndeclaredTypeAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/UndeclaredTypeAnalyzer";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import ESourceLanguage from "../../../../../cnx/utils/types/ESourceLanguage";
import TestSourceSpan from "../../../../../cnx/types/__testUtils__/testSourceSpan";
import testAnalysisContextFor from "./testAnalysisContextFor";

/** A table whose header `vectors.h` declares `name` as a type */
const declaring = (name: string): SymbolTable => {
  const table = new SymbolTable();
  table.addCSymbol({
    name,
    kind: "type",
    sourceLanguage: ESourceLanguage.C,
    sourceFile: "vectors.h",
    span: TestSourceSpan.at(4),
    visibility: "public",
    type: "int",
  });
  return table;
};

const codesOf = (source: string, table: SymbolTable) => {
  const { syntax, context } = testAnalysisContextFor(source, {
    symbolTable: table,
    cppMode: false,
  });
  return new UndeclaredTypeAnalyzer(context)
    .analyze(syntax)
    .map((error) => [error.code, error.typeName, error.span.line]);
};

describe("UndeclaredTypeAnalyzer -- a built-in type a header declares too (E0979, E0980)", () => {
  it("rejects each use of ISR, a keyword the parser reads as a primitive", () => {
    expect(
      codesOf(
        ["void t() {", "    ISR h <- t;", "    h();", "}"].join("\n"),
        declaring("ISR"),
      ),
    ).toEqual([["E0979", "ISR", 2]]);
  });

  it("rejects cstring, a name the parser reads as a user type", () => {
    expect(
      codesOf(
        ["cstring name() {", '    return "x";', "}"].join("\n"),
        declaring("cstring"),
      ),
    ).toEqual([["E0980", "cstring", 1]]);
  });

  it("names the header's declaration as what the use is about", () => {
    const { syntax, context } = testAnalysisContextFor(
      ["void t() {", "    ISR h <- t;", "    h();", "}"].join("\n"),
      { symbolTable: declaring("ISR"), cppMode: false },
    );
    const [error] = new UndeclaredTypeAnalyzer(context).analyze(syntax);
    expect(error.message).toBe(
      "'ISR' is a built-in type of cnx, and vectors.h:4 declares 'ISR' too",
    );
    expect(error.declaredAt).toMatchObject({
      sourcePath: "vectors.h",
      line: 4,
    });
  });

  // The controls: the built-in with no header declaring it, and a header
  // declaring the name in a file that never writes it
  it("accepts ISR when no header declares it", () => {
    expect(
      codesOf(
        ["void t() {", "    ISR h <- t;", "    h();", "}"].join("\n"),
        declaring("vector_t"),
      ),
    ).toEqual([]);
  });

  it("accepts a header's ISR the file never names", () => {
    expect(codesOf("void t() {\n}", declaring("ISR"))).toEqual([]);
  });
});
