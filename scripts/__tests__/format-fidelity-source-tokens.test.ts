/**
 * The token view the formatter check compares texts by. What it calls layout is
 * never compared, so a blank it wrongly calls layout is a change nobody sees.
 */
import { describe, expect, it } from "vitest";

import SourceTokens from "../format-fidelity/SourceTokens";

const textsOf = (source: string): string[] =>
  SourceTokens.read(source).map((token) => token.text);

const gapsOf = (source: string): string[] =>
  SourceTokens.read(source).map((token) => token.gap);

describe("SourceTokens.read", () => {
  it("lists code, directives and comments in order, and the end of the file", () => {
    const source = "#define FAST\nu8 a; // why\n/* b */ u8 c; /// d\n";

    expect(textsOf(source)).toEqual([
      "#define FAST",
      "u8",
      "a",
      ";",
      "// why",
      "/* b */",
      "u8",
      "c",
      ";",
      "/// d",
      "",
    ]);
  });

  it("gives every token the blanks in front of it", () => {
    expect(gapsOf("\n\nu8  a\t;\n")).toEqual(["\n\n", "  ", "\t", "\n"]);
  });

  it("counts blanks behind a directive or a line comment as layout", () => {
    const source = "#ifdef FAST \n#endif\t\nu8 a; // why  \nu8 b;";

    expect(textsOf(source)).not.toContain("#ifdef FAST ");
    expect(gapsOf(source)).toEqual([
      "",
      " \n",
      "\t\n",
      " ",
      "",
      " ",
      "  \n",
      " ",
      "",
      "",
    ]);
  });

  it("keeps blanks that are no layout (control)", () => {
    // Inside a string, a block comment, and a comment's own text
    const source = 'string s <- "a  "; /* b  */ //  c';

    expect(textsOf(source)).toEqual(
      expect.arrayContaining(['"a  "', "/* b  */", "//  c"]),
    );
  });

  it("finds the gaps behind a character JavaScript counts as two", () => {
    // The lexer counts it as one, so its offsets are not string offsets
    expect(gapsOf("/* \u{1F600} */\n\nu8 a;")).toEqual([
      "",
      "\n\n",
      " ",
      "",
      "",
    ]);
  });

  it("says which tokens are comments and which end their line", () => {
    const tokens = SourceTokens.read("#endif\n/* a */ // b\n/// c\nu8 d;");

    expect(
      tokens.filter((token) => token.isComment).map((token) => token.text),
    ).toEqual(["/* a */", "// b", "/// c"]);
    expect(
      tokens.filter((token) => token.endsLine).map((token) => token.text),
    ).toEqual(["#endif", "// b", "/// c"]);
  });
});

describe("SourceTokens.read, given what cnx cannot read", () => {
  it("throws instead of calling it a blank", () => {
    expect(() => SourceTokens.read("u8 a ` ;")).toThrow('cnx cannot read "`"');
    expect(() => SourceTokens.read("u8 a; `")).toThrow('cnx cannot read "`"');
  });
});

describe("SourceTokens.write", () => {
  it("is the text the tokens were read from", () => {
    const text = "\n#ifdef A \n\nu8  a; // b  \n/* \u{1F600} */ u8 c;\t\n";

    expect(SourceTokens.write(SourceTokens.read(text))).toBe(text);
  });
});

describe("SourceTokens.difference", () => {
  const between = (expected: string, actual: string): string | null =>
    SourceTokens.difference(
      SourceTokens.read(expected),
      SourceTokens.read(actual),
    );

  it("is null for two layouts of one program", () => {
    expect(between("u8 a <- 1; // b", "u8\n  a<-1;\n\n// b\n")).toBeNull();
  });

  it.each([
    {
      change: "a token that is another one",
      expected: "\nu8 a <- 1 + 2;",
      actual: "u8 a <- 1 - 2;",
      message: "line 2: expected `+`, found `-`, after `u8 a <- 1`",
    },
    {
      change: "a comment that is gone",
      expected: "a; // b\n",
      actual: "a;\n",
      message:
        "line 1: expected `// b`, found the end of the file, after `a ;`",
    },
    {
      change: "a comment that is moved",
      expected: "a; /* b */",
      actual: "a /* b */;",
      message: "line 1: expected `;`, found `/* b */`, after `a`",
    },
    {
      change: "a comment that took in the next one",
      expected: "a; // b\n// c\n",
      actual: "a; // b // c\n",
      message: "line 1: expected `// b`, found `// b // c`, after `a ;`",
    },
    {
      change: "a comment nobody wrote",
      expected: "a;\n",
      actual: "a; // b\n",
      message:
        "line 2: expected the end of the file, found `// b`, after `a ;`",
    },
    {
      // Two blanks behind a define are its value, and blanks there are not text
      change: "another kind of token with the same text",
      expected: "#define FAST\n",
      actual: "#define FAST  \n",
      message:
        "line 1: expected `#define FAST` (DEFINE_FLAG), " +
        "found `#define FAST` (DEFINE_WITH_VALUE), after ``",
    },
  ])("names $change", ({ expected, actual, message }) => {
    expect(between(expected, actual)).toBe(message);
  });
});

describe("SourceTokens.besideCode", () => {
  const besideCode = (text: string): string[] => {
    const tokens = SourceTokens.read(text);
    const isBeside = SourceTokens.besideCode(tokens);
    return tokens
      .filter((token, index) => token.isComment && isBeside[index])
      .map((token) => token.text);
  };

  it("finds the comments on the line where the code before them ends", () => {
    const text = "// a\nb; /* c */ // d\n// e\nf /* g\n g */ /* h */ ;";

    expect(besideCode(text)).toEqual([
      "/* c */",
      "// d",
      "/* g\n g */",
      "/* h */",
    ]);
  });

  it("does not count a comment behind one that starts a line", () => {
    expect(besideCode("a;\n/* b */ /* c */ d;")).toEqual([]);
  });
});

describe("SourceTokens.canTouch", () => {
  const canTouch = (left: string, right: string): boolean =>
    SourceTokens.canTouch(
      SourceTokens.read(left)[0],
      SourceTokens.read(right)[0],
    );

  it("is false where two tokens would be read as something else", () => {
    expect(canTouch("u8", "a")).toBe(false);
    expect(canTouch("<", "-")).toBe(false);
    expect(canTouch("5", "u8")).toBe(false);
    expect(canTouch("/", "/* a */")).toBe(false);
    expect(canTouch("// a", "b")).toBe(false);
  });

  it("is true where the reader still sees both (control)", () => {
    expect(canTouch("a", ";")).toBe(true);
    expect(canTouch(";", "/* a */")).toBe(true);
    expect(canTouch("(", "5")).toBe(true);
  });
});

describe("SourceTokens.takesComment", () => {
  const takesComment = (text: string): boolean =>
    SourceTokens.takesComment(SourceTokens.read(text)[0]);

  it("is false for a define, whose line cnx reads as its value", () => {
    expect(takesComment("#define FAST")).toBe(false);
    expect(takesComment("#define SIZE 5")).toBe(false);
    // The reason, as the lexer has it: this is one token and no comment
    expect(textsOf("#define FAST // why")).toEqual(["#define FAST // why", ""]);
  });

  it("is true for any other token, and where there is none (control)", () => {
    expect(takesComment("#endif")).toBe(true);
    expect(takesComment("u8 a;")).toBe(true);
    expect(SourceTokens.takesComment(undefined)).toBe(true);
  });
});
