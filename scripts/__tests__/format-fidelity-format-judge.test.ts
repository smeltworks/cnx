/**
 * The judge of the formatter check, given formatters with one fault each. A
 * fault it does not name is one the check lets through.
 */
import { describe, expect, it } from "vitest";

import FormatJudge from "../format-fidelity/FormatJudge";
import SourceTokens from "../format-fidelity/SourceTokens";

type TFormatter = (text: string) => string;

/**
 * A formatter with no fault: one blank between two tokens, and what the author
 * may choose kept, which is a blank line and the line a comment is on.
 */
const tidy: TFormatter = (text) => {
  const tokens = SourceTokens.read(text);
  const isLast = (index: number): boolean => index === tokens.length - 1;
  return tokens
    .map((token, index) => {
      const before = tokens[index - 1];
      if (before === undefined) return token.text;
      if (isLast(index)) return "\n";
      const breaks = token.gap.split("\n").length - 1;
      const isKept = before.endsLine || token.isComment;
      const gap = isKept && breaks > 0 ? "\n".repeat(Math.min(breaks, 2)) : " ";
      return gap + token.text;
    })
    .join("");
};

const judgeOf = (format: TFormatter): FormatJudge =>
  new FormatJudge((text) => Promise.resolve(format(text)));

const PROGRAM = "u8 a <- b + c; // d\n// e\n";

describe("FormatJudge.program", () => {
  it("has nothing to say about a formatter without a fault (control)", async () => {
    for (const program of [PROGRAM, "", "// a\n\n\n// b", "#endif\n\nu8 a;"]) {
      expect(await judgeOf(tidy).program(program)).toBeNull();
    }
  });

  it("names a token that is changed", async () => {
    const problem = await judgeOf((text) =>
      tidy(text).replace("+", "-"),
    ).program(PROGRAM);

    expect(problem?.what).toBe(
      "the program is changed: " +
        "line 2: expected `+`, found `-`, after `u8 a <- b`",
    );
  });

  it("names a comment that is lost, or merged with the one before it", async () => {
    const losing = await judgeOf((text) =>
      tidy(text).replace("// e", ""),
    ).program(PROGRAM);
    const merging = await judgeOf((text) =>
      tidy(text).replace("// d\n", "// d "),
    ).program(PROGRAM);

    expect(losing?.what).toContain(
      "expected `// e`, found the end of the file",
    );
    expect(merging?.what).toContain("expected `// d`, found `// d // e`");
  });

  it("names a layout that is formatted otherwise than the others", async () => {
    // Keeps the blanks the author has before a name, as columns would need
    const problem = await judgeOf((text) =>
      tidy(text).replace(" a", /\s+a/.exec(text)![0].replace("\n", "")),
    ).program(PROGRAM);

    expect(problem).toMatchObject({
      layout: "a line break in every gap",
      what:
        "the program is kept, its layout is not: " +
        'line 1 is "u8   a <- b + c ; // d", expected "u8  \\t a <- b + c ; // d"',
    });
  });

  it("names an output that another run changes", async () => {
    const drifting = await judgeOf((text) =>
      text === tidy(text) ? text.replace(" b", "  b") : tidy(text),
    ).program(PROGRAM);

    expect(drifting?.what).toBe(
      "formatting the output changes it again: " +
        'line 1 is "u8 a <-  b + c ; // d", expected "u8 a <- b + c ; // d"',
    );
  });

  it("names a blank line that nobody wrote", async () => {
    const problem = await judgeOf((text) =>
      tidy(text).replace("// d\n", "// d\n\n").replace("\n\n\n", "\n\n"),
    ).program(PROGRAM);

    expect(problem?.what).toBe("a blank line is added before `// e`");
  });

  it("names a second blank line in a row", async () => {
    const problem = await judgeOf((text) =>
      tidy(text).replace("\n\n", "\n\n\n").replace("\n\n\n\n", "\n\n\n"),
    ).program("// a\n\n// b\n");

    expect(problem?.what).toBe(
      "more than one blank line is left before `// b`",
    );
  });

  it("names what a blank line between two tokens changes", async () => {
    const problem = await judgeOf((text) =>
      /\n\n\n\+/.test(text) ? tidy(text).replace(" +", "\n+") : tidy(text),
    ).program(PROGRAM);

    expect(problem).toMatchObject({
      layout: "a blank line in every gap",
      what:
        "the program is kept, its layout is not: " +
        'line 1 is "u8 a <- b", expected "u8 a <- b + c ; // d"',
    });
  });

  it("lets a formatter keep a blank line, or drop it (control)", async () => {
    const keeping: TFormatter = (text) => {
      const isSpaced = /\n\s*\n\s*c/.test(text);
      const output = tidy(text);
      return isSpaced
        ? output.replace(" c", "\n\nc")
        : output.replace(" c", "\nc");
    };

    expect(await judgeOf(keeping).program(PROGRAM)).toBeNull();
  });

  it("names what the formatter throws", async () => {
    const problem = await judgeOf(() => {
      throw new Error("no rule for it\n  at line 1");
    }).program(PROGRAM);

    expect(problem?.what).toBe("formatting fails: no rule for it");
  });

  it("shows the text it was given and what became of it", async () => {
    const problem = await judgeOf((text) =>
      tidy(text).replace("+", "-"),
    ).program("a + b;");

    expect(problem).toEqual({
      layout: "wide blanks in every gap",
      what: expect.any(String),
      text: " \n a  \t +  \t b  \t ; \n ",
      output: "a - b ;\n",
    });
  });
});

describe("FormatJudge.file", () => {
  it("has nothing to say when the text comes back as it is committed", async () => {
    const committed = tidy(PROGRAM);

    expect(await judgeOf(tidy).file(committed)).toBeNull();
  });

  it("says when only the layout differs, and where", async () => {
    const problem = await judgeOf(tidy).file("a\n+ b ;\n");

    expect(problem).toMatchObject({
      layout: "a line break in every gap",
      what:
        "the program is kept, its layout is not: " +
        'line 1 is "a + b ;", expected "a"',
    });
  });

  it("says when the program is another one, whatever the layout", async () => {
    const problem = await judgeOf((text) => tidy(text).replace("+", "-")).file(
      "a\n+ b ;\n",
    );

    expect(problem?.what).toContain("the program is changed: line 2");
  });

  it("throws when nothing is wrong and a gap was not moved", async () => {
    // A formatter that copies every blank would pass with such a file
    const text = "\n\n\na\n   +\n   b\n\n\n";

    await expect(judgeOf((each) => each).file(text)).rejects.toThrow(
      "The check itself is broken: a line break in every gap moves nothing " +
        "in line 4, before `a`",
    );
  });

  it("names a file nobody has formatted, whatever its gaps are", async () => {
    // Its second line is indented as the other layout indents every line
    const problem = await judgeOf(tidy).file("a\n   + b ;\n");

    expect(problem?.what).toContain("the program is kept, its layout is not");
  });
});
