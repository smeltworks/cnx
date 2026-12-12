import { describe, expect, it } from "vitest";

import CnxSourceParser from "../../../PARSE/2-Parse/CnxSourceParser";
import NullSpellingAnalyzer from "../NullSpellingAnalyzer";

/**
 * ADR-046 / #2559: C's null pointer is written `C_NULL`; every `NULL` is
 * E0949, wherever it is written.
 */
const errors = (source: string) => {
  return new NullSpellingAnalyzer().analyze(
    CnxSourceParser.parse(source).program,
  );
};

describe("NullSpellingAnalyzer (E0949)", () => {
  it("rejects NULL in a condition and in a ternary, each where it is written", () => {
    const found = errors(
      "void f(cstring c_s) {\n    if (c_s != NULL) {\n    }\n    bool b <- (c_s = NULL) ? true : false;\n}",
    );
    expect(found.map((e) => [e.code, e.span.line, e.span.column])).toEqual([
      ["E0949", 2, 15],
      ["E0949", 4, 21],
    ]);
    expect(found[0].helpText).toContain("C_NULL");
  });

  it("accepts C_NULL, the spelling that replaces it", () => {
    expect(
      errors("void f(cstring c_s) {\n    if (c_s != C_NULL) {\n    }\n}"),
    ).toEqual([]);
  });
});
