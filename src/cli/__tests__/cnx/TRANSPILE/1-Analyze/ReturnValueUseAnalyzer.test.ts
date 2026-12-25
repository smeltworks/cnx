/** E0708 on a call to a header's function, whose return type 1.2 and 1.3 read */
import { describe, expect, it } from "vitest";

import CppResolver from "../../../../../cnx/PARSE/3-Declare/cpp";
import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import ReturnValueUseAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/ReturnValueUseAnalyzer";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import testAnalysisContextFor from "./testAnalysisContextFor";

/** What E0708 names in a program that calls `act` of this C++ header bare */
const discardedOf = (header: string): string[] => {
  const parsed = HeaderParser.parseCpp(header).syntax;
  if (parsed === null) throw new Error("the header did not parse");
  const symbolTable = new SymbolTable();
  symbolTable.addCppSymbols(CppResolver.resolve(parsed, "api.hpp").symbols);
  const { syntax, context } = testAnalysisContextFor("void main() { act(); }", {
    cppMode: true,
    symbolTable,
  });
  return ReturnValueUseAnalyzer.analyze(syntax, context).map(
    (error) => `${error.code} ${error.message}`,
  );
};

describe("ReturnValueUseAnalyzer, on a C++ header's function", () => {
  it.each([
    "void act();",
    "typedef void result_t; result_t act();",
    "using result_t = void; result_t act();",
    // The C++ parser loses the `typedef` before an attribute
    "typedef __attribute__((unused)) void result_t; result_t act();",
  ])("discards nothing: %s", (header) => {
    expect(discardedOf(header)).toEqual([]);
  });

  it.each([
    "int act();",
    "typedef int result_t; result_t act();",
    "typedef __attribute__((unused)) int result_t; result_t act();",
    "typedef __attribute__((unused)) void *result_t; result_t act();",
    "typedef __attribute__((unused)) void (*result_t)(int); result_t act();",
  ])("discards a value: %s", (header) => {
    expect(discardedOf(header)).toEqual([
      "E0708 Return value of non-void function 'act' is discarded",
    ]);
  });
});
