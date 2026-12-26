/**
 * The judge of the formatter check, given formatters with one fault each. A
 * fault it does not name is one the check lets through.
 */
import { describe, expect, it } from "vitest";

import FormatJudge from "../format-fidelity/FormatJudge";
import SourceTokens from "../format-fidelity/SourceTokens";
import TextLayouts from "../format-fidelity/TextLayouts";
import type IFormatProblem from "../types/IFormatProblem";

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
      const breaks = SourceTokens.lineBreaksBefore(token);
      const isKept = before.endsLine || token.isComment;
      const gap = isKept && breaks > 0 ? "\n".repeat(Math.min(breaks, 2)) : " ";
      return gap + token.text;
    })
    .join("");
};

const judgeOf = (format: TFormatter): FormatJudge =>
  new FormatJudge((text) => Promise.resolve(format(text)));

const problemOf = (
  format: TFormatter,
  program = PROGRAM,
  layouts = TextLayouts.ALL,
): Promise<IFormatProblem | null> => judgeOf(format).program(program, layouts);

/** `tidy`, with one thing done otherwise in a text that has `sign` in it. */
const tidyBut =
  (sign: string, from: string, to: string): TFormatter =>
  (text) =>
    text.includes(sign) ? tidy(text).replace(from, to) : tidy(text);

const PROGRAM = "u8 a <- b + c; // d\n// e\n\n// f\n";

const FAULTS: readonly {
  fault: string;
  format: TFormatter;
  program?: string;
  what: string;
}[] = [
  {
    fault: "another token",
    format: tidyBut("", "+", "-"),
    what:
      "with wide blanks in every gap: the program is changed: " +
      "line 2: expected `+`, found `-`, after `u8 a <- b`",
  },
  {
    fault: "a comment that is lost",
    format: tidyBut("", "// f", ""),
    what:
      "with wide blanks in every gap: the program is changed: line 5: " +
      "expected `// f`, found the end of the file, after `+ c ; // d // e`",
  },
  {
    fault: "a comment that the one before it takes in",
    format: tidyBut("", "// d\n", "// d "),
    what:
      "with wide blanks in every gap: the program is changed: line 2: " +
      "expected `// d`, found `// d // e`, after `<- b + c ;`",
  },
  {
    fault: "another layout for a text with line breaks",
    format: tidyBut("\n   c", " c", "  c"),
    what:
      "with a line break in every gap: the program is kept, its layout is not: " +
      'line 9: the blanks before `c` are "  "; ' +
      'with wide blanks in every gap they are " "',
  },
  {
    fault: "another layout for a text without blanks",
    format: tidyBut("b+c", " + ", "+"),
    what:
      "with nothing in every gap: the program is kept, its layout is not: " +
      'line 1: the blanks before `+` are ""; ' +
      'with wide blanks in every gap they are " "',
  },
  {
    fault: "another layout for a text with blank lines",
    format: tidyBut("\n\n\nc", " + ", "  + "),
    what:
      "with a blank line in every gap: the program is kept, its layout is not: " +
      'line 16: the blanks before `+` are "  "; ' +
      'with wide blanks in every gap they are " "',
  },
  {
    fault: "a blank line that nobody wrote",
    format: tidyBut("", "// d\n", "// d\n\n"),
    what:
      "with wide blanks in every gap: the program is kept, its layout is not: " +
      "line 3: a blank line is added before `// e`",
  },
  {
    fault: "a second blank line below the author's",
    format: tidyBut("", "\n\n", "\n\n\n"),
    what:
      "with wide blanks in every gap: the program is kept, its layout is not: " +
      "line 5: more than one blank line is left before `// f`",
  },
  {
    fault: "a comment that leaves the line of its code",
    format: tidyBut("", " // d", "\n// d"),
    what:
      "with wide blanks in every gap: the program is kept, its layout is not: " +
      "line 2: `// d` is no longer on the line of the code before it",
  },
  {
    // The second comment goes with the first, and neither goes to another token
    fault: "a comment that goes up to the line of other code",
    format: tidyBut("", "a\n/* b */", "a /* b */"),
    program: "a\n/* b */ // c\n;",
    what:
      "with wide blanks in every gap: the program is kept, its layout is not: " +
      "line 3: `/* b */` is now on the line of the code before it",
  },
  {
    // It writes the same from every layout, and from that something else
    fault: "an output that another run changes",
    format: (text) =>
      text === tidy(text) ? text.replace(" b", "  b") : tidy(text),
    what:
      "with its own output: the program is kept, its layout is not: " +
      'line 1: the blanks before `b` are "  "; after the first run they are " "',
  },
  {
    fault: "a text cnx cannot read",
    format: tidyBut("", "+", "$"),
    what: 'with wide blanks in every gap: the program is changed: cnx cannot read "$"',
  },
  {
    fault: "an error",
    format: () => {
      throw new Error("no rule for it\n  at line 1");
    },
    what: "with wide blanks in every gap: formatting fails: no rule for it",
  },
];

describe("FormatJudge.program", () => {
  it.each(FAULTS)("names $fault", async ({ format, program, what }) => {
    expect((await problemOf(format, program))?.what).toBe(what);
  });

  it("has nothing to say about a formatter without a fault (control)", async () => {
    for (const program of [PROGRAM, "", "// a\n\n\n// b", "#endif\n\nu8 a;"]) {
      expect(await problemOf(tidy, program)).toBeNull();
    }
  });

  describe("where a layout adds a blank line", () => {
    /** Writes `gap` there, and one line break in every other layout. */
    const writing =
      (gap: string): TFormatter =>
      (text) =>
        tidy(text).replace(" c", text.includes("\n\n\nc") ? `${gap}c` : "\nc");

    it("lets a formatter keep it, or drop it (control)", async () => {
      expect(await problemOf(writing("\n\n"))).toBeNull();
      expect(await problemOf(writing("\n"))).toBeNull();
    });

    it("names another indentation below it", async () => {
      expect((await problemOf(writing("\n\n  ")))?.what).toContain(
        "with a blank line in every gap: the program is kept, its layout is " +
          `not: line 19: the blanks before \`c\` are ${JSON.stringify("\n\n  ")}; ` +
          `with wide blanks in every gap they are ${JSON.stringify("\n")}`,
      );
    });
  });

  it("lets a formatter write two comments below each other (control)", async () => {
    // Neither is on the line of the code before it, and neither goes there
    const splitting = tidyBut("", "/* b */ // c", "/* b */\n// c");

    expect(await problemOf(splitting, "a\n/* b */ // c\n;")).toBeNull();
  });

  it("adds a blank line only when it is asked to", async () => {
    // A list that is flat has to break when a blank line in it is kept
    const breaking = tidyBut("\n\n\nc", " + c", "\n+\n\nc");

    expect((await problemOf(breaking))?.what).toContain(
      "with a blank line in every gap: the program is kept, its layout is not",
    );
    expect(
      await problemOf(breaking, PROGRAM, TextLayouts.ADDING_NO_BLANK_LINE),
    ).toBeNull();
  });

  it("shows the text it was given and what became of it", async () => {
    expect(await problemOf(tidyBut("", "+", "-"), "a + b;")).toMatchObject({
      isLayoutOnly: false,
      text: " \n a  \t +  \t b  \t ; \n ",
      output: "a - b ;\n",
    });
  });

  it("tells a formatter that writes nothing from one that fails", async () => {
    const failing = (): never => {
      throw new Error("no rule for it");
    };

    expect((await problemOf(() => ""))?.output).toBe("");
    expect((await problemOf(failing))?.output).toBeNull();
  });
});

describe("FormatJudge.file", () => {
  const committed = tidy(PROGRAM);

  it("has nothing to say when the text comes back as it is committed", async () => {
    expect(await judgeOf(tidy).file(committed)).toBeNull();
  });

  it("says when only the layout differs, and where in the file", async () => {
    const problem = await judgeOf(tidyBut("\n   c", " c", "\nc")).file(
      committed,
    );

    expect(problem).toMatchObject({
      isLayoutOnly: true,
      what:
        "with a line break in every gap: the program is kept, its layout is " +
        `not: line 1: the blanks before \`c\` are ${JSON.stringify("\n")}; ` +
        'in the file they are " "',
    });
  });

  it("says when a blank line of the file is lost", async () => {
    // Only a layout that adds blank lines may lose one
    const problem = await judgeOf((text) =>
      tidy(text).replaceAll("\n\n", "\n"),
    ).file(committed);

    expect(problem).toMatchObject({
      isLayoutOnly: true,
      what:
        "with its own blanks: the program is kept, its layout is not: line 4: " +
        `the blanks before \`// f\` are ${JSON.stringify("\n")}; ` +
        `in the file they are ${JSON.stringify("\n\n")}. ` +
        "If the formatter is right, run `npm run prettier:fix`.",
    });
  });

  it("says when the program is another one, and in which line of the file", async () => {
    const problem = await judgeOf(tidyBut("", "// e", "// g")).file(committed);

    expect(problem).toMatchObject({
      isLayoutOnly: false,
      what:
        "with a line break in every gap: the program is changed: line 2: " +
        "expected `// e`, found `// g`, after `b + c ; // d`",
    });
  });

  it("says when the file is only not formatted, whatever its gaps are", async () => {
    // Its second line is indented as the other layout indents every line
    const problem = await judgeOf(tidy).file("a\n   + b ;\n");

    expect(problem).toMatchObject({
      isLayoutOnly: true,
      what:
        "with its own blanks: the program is kept, its layout is not: line 2: " +
        `the blanks before \`+\` are " "; in the file they are ${JSON.stringify("\n   ")}. ` +
        "If the formatter is right, run `npm run prettier:fix`.",
    });
  });

  it("says when formatting the file as it is would change the program", async () => {
    const problem = await judgeOf((text) =>
      text === committed
        ? tidy(text).replace("// e", "// g")
        : tidy(text).replace(" c", "  c"),
    ).file(committed);

    // Nobody is told to run `prettier:fix`, which would save that
    expect(problem).toMatchObject({
      isLayoutOnly: false,
      what:
        "with its own blanks: the program is changed: line 2: " +
        "expected `// e`, found `// g`, after `b + c ; // d`",
    });
  });

  it("throws when nothing is wrong and a gap was not moved", async () => {
    // A formatter that copies every blank would pass with such a file
    const text = "\n\n\na\n   +\n   b\n\n\n";

    await expect(judgeOf((each) => each).file(text)).rejects.toThrow(
      "The check itself is broken: a line break in every gap moves nothing " +
        "in line 4, before `a`",
    );
  });
});
