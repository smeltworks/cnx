/**
 * How the formatter check is put together: which texts it tries, at which width
 * and in which layouts. Each fault below shows in one of its three parts only,
 * so a part that is taken out, or that no longer tries its texts in the way that
 * shows the fault, lets it through.
 */
import { afterEach, describe, expect, it } from "vitest";

import FidelityCheck from "../format-fidelity/FidelityCheck";
import ParsedGaps from "../format-fidelity/ParsedGaps";
import type ICheckOutcome from "../types/ICheckOutcome";
import ScratchRepository from "./ScratchRepository";

/**
 * A formatter that puts one blank between two tokens, and keeps the line breaks
 * at a comment. `write` is what it does with a token, where the fault goes.
 */
const plugin = (write: string): string => String.raw`
const write = ${write};
const print = ({ node: { text } }, { printWidth }) => {
  let written = "";
  let before = "";
  for (const [, gap, token] of text.trim().matchAll(
    /(\s*)(\/\/.*\S|\/\*[^]*?\*\/|\w+|\S)/g,
  )) {
    const blankLine = /\n\s*\n/.test(gap) ? "\n\n" : "";
    const isKept = token.startsWith("/") || before.startsWith("//");
    const lineBreak = gap.includes("\n") ? "\n" : " ";
    const blanks = isKept ? blankLine || lineBreak : " ";
    written += (before && blanks) + write({ token, blankLine, isKept, printWidth });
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
          "20 generated programs with a comment, and 1 committed files.",
      ],
    });
  });

  it.each([
    {
      fault: "loses a token when a line breaks",
      write: '({ token, printWidth }) => (printWidth === 1 ? "" : token)',
      found: "1 of 1 generated programs fail",
    },
    {
      fault: "keeps a blank line inside a statement",
      write:
        "({ token, blankLine, isKept }) => (isKept ? '' : blankLine) + token",
      found: "1 of 1 generated programs fail",
    },
    {
      fault: "loses every comment",
      write: '({ token }) => (token.startsWith("/") ? "" : token)',
      found: "20 of 20 generated programs with a comment fail",
    },
    {
      fault: "loses a word that only a file has",
      write: '({ token }) => (token === "inFile" ? "" : token)',
      found: "1 of 1 committed files fail",
    },
  ])("notices a formatter that $fault", async ({ write, found }) => {
    const { ok, errors } = await outcomeWith(write);

    expect(ok).toBe(false);
    expect(errors.filter((line) => / of \d+ .* fail, /.test(line))).toEqual([
      expect.stringContaining(`${found}, `),
    ]);
  });
});
