/**
 * The token view the formatter check compares texts by. What it calls layout is
 * never compared, so a blank it wrongly calls layout is a change nobody sees.
 */
import { describe, expect, it } from "vitest";

import SourceTokens from "../format-fidelity/SourceTokens";
import type ISourceToken from "../types/ISourceToken";
import { CnxParser } from "../../src/cnx/PARSE/2-Parse/grammar/CnxParser";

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
  it.each([
    { what: "a character no token has", text: "u8 a ` ;", unread: "`" },
    { what: "one at the end", text: "u8 a; `", unread: "`" },
    // JavaScript calls these two blanks, and cnx does not
    { what: "a form feed", text: "u8\fa;", unread: "\f" },
    { what: "a no-break space", text: "u8 a;\u00a0\n", unread: "\u00a0" },
  ])("throws for $what, and calls it no blank", ({ text, unread }) => {
    expect(() => SourceTokens.read(text)).toThrow(
      `cnx cannot read ${JSON.stringify(unread)}`,
    );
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
  it("is false for a define, however it is written, and for nothing else", () => {
    const types = [...CnxParser.symbolicNames.keys()].slice(1);
    const token = (type: number): ISourceToken => ({
      ...SourceTokens.read("a")[0],
      type,
    });
    const without = types.filter(
      (type) => !SourceTokens.takesComment(token(type)),
    );

    expect(types.length).toBeGreaterThan(100);
    expect(without.map((type) => CnxParser.symbolicNames[type])).toEqual([
      "DEFINE_FUNCTION",
      "DEFINE_WITH_VALUE",
      "DEFINE_FLAG",
    ]);
  });

  it("is true where there is no token yet", () => {
    expect(SourceTokens.takesComment(undefined)).toBe(true);
  });

  it("has its reason in how cnx reads a define", () => {
    // One token and no comment, where every other directive ends at the blank
    expect(textsOf("#define FAST // why")).toEqual(["#define FAST // why", ""]);
    expect(textsOf("#endif // why")).toEqual(["#endif", "// why", ""]);
    // Directly behind the name it is a comment, up to the blank that the
    // formatter puts there
    expect(textsOf("#define FAST// why")).toEqual([
      "#define FAST",
      "// why",
      "",
    ]);
  });
});
