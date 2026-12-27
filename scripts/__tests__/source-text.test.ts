/** Unit tests for SourceText: what is left of a source without its comments. */
import { describe, expect, it } from "vitest";

import SourceText from "../utils/SourceText";

describe("SourceText.withoutComments", () => {
  it.each([
    ["a line comment", "a; // b;\nc;\n", "a; \nc;\n"],
    ["a block comment over lines", "a; /* b;\n * c;\n */ d;\n", "a;  d;\n"],
    ["two comments with code between them", "/* a */b;/* c */", "b;"],
    // The text of one kind of comment does not start one of the other kind
    ["a line comment with `/*` in it", "// src/*.c\na;\n/* b */", "\na;\n"],
    ["a block comment with `//` in it", "/* a // b */ c;", " c;"],
    ["no comment", "a / b * c;", "a / b * c;"],
  ])("removes %s", (_what, source, expected) => {
    expect(SourceText.withoutComments(source)).toBe(expected);
  });
});
