import { describe, expect, it } from "vitest";
import CTokenSource from "../CTokenSource";

/** Each match's text, and the names among them */
function scan(code: string, alternatives: readonly string[]) {
  const matches = [...code.matchAll(CTokenSource.anyOf(alternatives, "g"))];
  return {
    tokens: matches.map((match) => match[0]),
    names: matches.flatMap((match) =>
      match[1] === undefined ? [] : [match[1]],
    ),
  };
}

const LITERALS_AND_NAMES = [
  CTokenSource.STRING_LITERAL,
  CTokenSource.CHARACTER_CONSTANT,
  CTokenSource.BLOCK_COMMENT,
  CTokenSource.LINE_COMMENT,
  CTokenSource.PP_NUMBER,
  CTokenSource.NAME,
];

describe("CTokenSource", () => {
  it.each([
    ["a string literal", String.raw`"x \" y"`],
    ["a character constant", String.raw`'\''`],
    ["a block comment", "/* x\n y */"],
    ["a line comment", "// x y"],
    ["a number with an exponent's sign", "1e+5"],
    ["a hexadecimal floating number", "0x1p-3"],
    ["a number whose suffix reads as a name", "1e+X"],
    ["a number with C++14's digit separators", "1'000'000"],
  ])("matches %s whole, with no name in it", (_kind, code) => {
    expect(scan(code, LITERALS_AND_NAMES)).toEqual({
      tokens: [code],
      names: [],
    });
  });

  it("captures each name outside the tokens it matches whole", () => {
    expect(
      scan(`id1 "id2" _id3 /* id4 */ 'c' 3abc id5`, LITERALS_AND_NAMES).names,
    ).toEqual(["id1", "_id3", "id5"]);
  });

  it("takes the first alternative that matches where two match", () => {
    const word = String.raw`\w+`;
    expect(scan("x", [word, CTokenSource.NAME]).names).toEqual([]);
    expect(scan("x", [CTokenSource.NAME, word]).names).toEqual(["x"]);
  });
});

describe("CTokenSource.blankLiterals", () => {
  it.each([
    ["int a['('], int b", "int a[   ], int b"],
    [String.raw`a['\''], b["\"]"]`, "a[    ], b[     ]"],
    ["a[L'('], b[u8')']", "a[L   ], b[u8   ]"],
    // The 8 is the prefix's, and starts no number with a digit separator
    ["a[u8'0'], b[')']", "a[u8   ], b[   ]"],
  ])("blanks the literals of %s", (code, blanked) => {
    expect(CTokenSource.blankLiterals(code)).toBe(blanked);
  });

  it.each(["int a[2], int b", "a[1'000], b[2'000]", "it's"])(
    "leaves %s as it is",
    (code) => {
      expect(CTokenSource.blankLiterals(code)).toBe(code);
    },
  );
});
