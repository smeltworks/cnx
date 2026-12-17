import { describe, expect, it } from "vitest";

import CompilationTokens from "../CompilationTokens";

function texts(content: string): string[] {
  return CompilationTokens.of(content, "main.c").map((token) => token.text);
}

describe("CompilationTokens.of", () => {
  it.each([
    [
      "a raw string, whatever it holds",
      'R"x(a ) " b)x" setup',
      ['R"x(a ) " b)x"', "setup"],
    ],
    [
      "a prefixed string or character",
      'u8"a" L\'b\' U"c"',
      ['u8"a"', "L'b'", 'U"c"'],
    ],
    [
      "a number, its exponent's sign included",
      "1.5e+3f 0x1p-2",
      ["1.5e+3f", "0x1p-2"],
    ],
    [
      "`::`, `->` and `&&`",
      "a::b->c&&d",
      ["a", "::", "b", "->", "c", "&&", "d"],
    ],
  ])("reads %s as one token", (_what, content, expected) => {
    expect(texts(content)).toEqual(expected);
  });

  it("skips a comment a run kept, whatever it holds", () => {
    expect(texts("/* setup(); */ loop(); // stop();\nend")).toEqual([
      "loop",
      "(",
      ")",
      ";",
      "end",
    ]);
  });

  it("reads a comment's opener inside a string as the string's", () => {
    expect(texts('"a /* b" c')).toEqual(['"a /* b"', "c"]);
  });

  it.each([
    ['# 0 "main.c"\nint a;', true],
    ['\n# 1 "main.c" 1\nint a;', true],
    ["#define A 1\n", false],
    ["13.3.0\n", false],
    ["int a;\n", false],
  ])("reads %j as a run's output: %s", (content, expected) => {
    expect(CompilationTokens.isPreprocessed(content)).toBe(expected);
  });

  it("marks names, and nothing else", () => {
    expect(
      CompilationTokens.of('setup ( "loop" ) 3', "main.c").map(
        (token) => token.name,
      ),
    ).toEqual([true, false, false, false, false]);
  });

  it("takes each token's file from the line marker before it", () => {
    const tokens = CompilationTokens.of(
      'int a;\n# 1 "inc/b.h" 1\nint b;\n#line 7 "main.c"\nint c;\n',
      "main.c",
    );

    expect(
      tokens
        .filter((token) => token.name && token.text !== "int")
        .map((token) => `${token.text}@${token.file}`),
    ).toEqual(["a@main.c", "b@inc/b.h", "c@main.c"]);
  });

  it("skips a directive that is no line marker", () => {
    expect(texts('#pragma once\n  # ident "x"\nint a;')).toEqual([
      "int",
      "a",
      ";",
    ]);
  });
});
