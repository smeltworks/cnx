/**
 * How the formatter check is put together: which texts it tries, at which width
 * and in which layouts. Each fault below shows in one of its three parts only,
 * and most of them in one layout of it. So a part or a layout that is taken out,
 * or that no longer tries its texts in the way that shows the fault, lets it
 * through.
 */
import { afterEach, describe, expect, it } from "vitest";

import FidelityCheck from "../format-fidelity/FidelityCheck";
import ParsedGaps from "../format-fidelity/ParsedGaps";
import TextLayouts from "../format-fidelity/TextLayouts";
import type ICheckOutcome from "../types/ICheckOutcome";
import ScratchRepository from "./ScratchRepository";

/**
 * A formatter that puts one blank between two tokens, and keeps the line breaks
 * at a comment. `write` is what it does with a token, where the fault goes.
 */
const plugin = (write: string): string => String.raw`
const write = ${write};
const print = ({ node: { text } }, { printWidth }) => {
  const hasComment = /\/[/*]/.test(text);
  const isFile = text.includes("inFile");
  let written = "";
  let before = "";
  for (const [, gap, token] of text.trim().matchAll(
    /(\s*)(\/\/.*\S|\/\*[^]*?\*\/|\w+|\S)/g,
  )) {
    const blankLine = /\n\s*\n/.test(gap) ? "\n\n" : "";
    const isKept = token.startsWith("/") || before.startsWith("//");
    const lineBreak = gap.includes("\n") ? "\n" : " ";
    const blanks = isKept ? blankLine || lineBreak : " ";
    written += (before && blanks) +
      write({ token, gap, blankLine, isKept, hasComment, isFile, printWidth });
    before = token;
  }
  return written + "\n";
};
${ScratchRepository.PLUGIN_EXPORTS}`;

const PROGRAM = "u8\nname\n;\n";

/** One program is all this grammar has. */
const GRAMMAR = {
  all: () => [PROGRAM],
  gapKinds: () => new Set(ParsedGaps.read(PROGRAM).map(({ kind }) => kind)),
};

describe("FidelityCheck", () => {
  let repository: ScratchRepository;
  const outcomeWith = (write: string): Promise<ICheckOutcome> => {
    repository = new ScratchRepository({
      ".prettierrc": JSON.stringify({ plugins: ["./plugin.mjs"] }),
      "plugin.mjs": plugin(write),
      "committed.cnx": "u8 inFile ;\n",
    });
    return new FidelityCheck(repository.rootDir, GRAMMAR).outcome();
  };

  afterEach(() => repository.remove());

  it("has nothing to say about a formatter without a fault (control)", async () => {
    expect(await outcomeWith("({ token }) => token")).toEqual({
      ok: true,
      errors: [],
      info: [
        "Formatting keeps all of 1 generated programs, " +
          "28 generated programs with a comment or a blank line, " +
          "and 1 committed files.",
      ],
    });
  });

  /** The parts that find something wrong. */
  const partsFailing = async (write: string): Promise<string[]> => {
    const { ok, errors } = await outcomeWith(write);
    expect(ok).toBe(errors.length === 0);
    return errors.flatMap(
      (line) => /^\d+ of \d+ (.*) fail, /.exec(line)?.slice(1) ?? [],
    );
  };

  it.each([
    {
      fault: "loses a token when a line breaks",
      write: '({ token, printWidth }) => (printWidth === 1 ? "" : token)',
      part: "generated programs",
    },
    {
      fault: "keeps a blank line inside a statement",
      write:
        "({ token, blankLine, isKept, hasComment }) => " +
        "(isKept || hasComment ? '' : blankLine) + token",
      part: "generated programs",
    },
    {
      fault: "loses every comment",
      write: '({ token }) => (token.startsWith("/") ? "" : token)',
      part: "generated programs with a comment or a blank line",
    },
    {
      fault: "loses a token beside a comment where nothing has to break",
      write:
        "({ token, hasComment, printWidth }) => " +
        '(hasComment && printWidth > 1 && token === ";" ? "" : token)',
      part: "generated programs with a comment or a blank line",
    },
    {
      // The next run finds no blank line there, and writes no line break
      fault: "breaks the line at a blank line that it drops",
      write:
        "({ token, blankLine, isKept, printWidth }) => " +
        "(blankLine && !isKept && printWidth > 1 ? '\\n' : '') + token",
      part: "generated programs with a comment or a blank line",
    },
    {
      fault: "loses a word that only a file has",
      write: '({ token }) => (token === "inFile" ? "" : token)',
      part: "committed files",
    },
  ])("notices a formatter that $fault", async ({ write, part }) => {
    expect(await partsFailing(write)).toEqual([part]);
  });

  const { WIDE, TALL, TIGHT, SPACED } = TextLayouts;

  it.each([
    ...[WIDE, TALL, TIGHT, SPACED].map((layout) => ({
      part: "generated programs",
      isThere: "printWidth === 1",
      layout,
    })),
    ...[WIDE, TALL, TIGHT].map((layout) => ({
      part: "generated programs with a comment or a blank line",
      isThere: "hasComment",
      layout,
    })),
    { part: "committed files", isThere: "isFile", layout: TALL },
  ])(
    "notices a formatter that reads $layout.name of $part",
    async ({ part, isThere, layout }) => {
      // `name;` is what `name ;` is in the layout without blanks
      const gap = layout === TIGHT ? "" : layout.free;
      const write =
        "({ token, gap, hasComment, isFile, printWidth }) => " +
        `(${isThere} && token === ";" && gap === ${JSON.stringify(gap)} ` +
        "? ' ' : '') + token";

      expect(await partsFailing(write)).toEqual([part]);
    },
  );

  it("stops when the grammar has a gap that no program has", async () => {
    repository = new ScratchRepository({ "committed.cnx": "u8 a;\n" });
    const kinds = GRAMMAR.gapKinds().add("statement 1 > 2");
    const grammar = { ...GRAMMAR, gapKinds: () => kinds };
    const check = new FidelityCheck(repository.rootDir, grammar);

    await expect(check.outcome()).rejects.toThrow(
      "The check itself is broken: no program has a gap statement 1 > 2.",
    );
  });
});
