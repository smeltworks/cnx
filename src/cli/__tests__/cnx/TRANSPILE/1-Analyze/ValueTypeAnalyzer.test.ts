import { describe, expect, it } from "vitest";

import ValueTypeAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/ValueTypeAnalyzer";
import testAnalysisContextFor from "./testAnalysisContextFor";

/** E0962: a place typed by a type no value has */
const errors = (source: string) => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
  });
  return new ValueTypeAnalyzer(context).analyze(syntax);
};

describe("ValueTypeAnalyzer", () => {
  it.each([
    ["a file's variable", "void g;", 1, 0],
    ["a statement's variable", "void run() {\n    void v;\n}", 2, 4],
    ["a struct field", "struct Holder {\n    void field;\n}", 2, 4],
    ["a scope's variable", "scope Panel {\n    void member;\n}", 2, 4],
    ["a parameter", "void take(void value) {\n}", 1, 10],
  ])("rejects `void` as %s, at the type", (_place, source, line, column) => {
    const found = errors(source);
    expect(found.map((e) => e.code)).toEqual(["E0962"]);
    expect(found[0].span.line).toBe(line);
    expect(found[0].span.column).toBe(column);
    expect(found[0].message).toContain("cannot be 'void'");
  });

  it("accepts a `void` result and a value type beside it", () => {
    expect(
      errors("u8 g;\nstruct Holder {\n    u8 field;\n}\nvoid run() {\n}"),
    ).toEqual([]);
  });
});
