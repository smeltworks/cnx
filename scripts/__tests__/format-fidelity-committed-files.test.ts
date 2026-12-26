/**
 * Which files the formatter check reads, and what it says about each. Prettier
 * leaves a file out without a word, so a check that asked Prettier for the list
 * would stay green while a folder is no longer formatted.
 *
 * The scratch repository has a formatter of its own. It puts one blank between
 * two words, or two where the settings ask for a wider indentation, refuses a
 * text with the word `refused` as cnx does, and has a fault for each of the words
 * `odd`, `lossy` and `failing`. What it writes for `stuck` is in the check's own
 * layout already, so the check cannot move it.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import CommittedFiles from "../format-fidelity/CommittedFiles";
import type IFidelityProblem from "../types/IFidelityProblem";
import CnxSourceParser from "../../src/cnx/PARSE/2-Parse/CnxSourceParser";
import ScratchRepository from "./ScratchRepository";

/** What cnx says first about a text it cannot read. */
const errorIn = (text: string): string =>
  CnxSourceParser.parse(text).parseErrors[0].message;

const STUCK = "u8\n   stuck ;\n";

const PLUGIN = String.raw`
const print = ({ node: { text } }, { tabWidth }) => {
  if (text.includes("refused")) {
    throw new Error(${JSON.stringify(errorIn("u8 refused refused ;"))});
  }
  if (text.includes("failing")) throw new Error("no rule for it");
  if (text.includes("stuck")) return ${JSON.stringify(STUCK)};
  const odd = /\n\s*odd/.test(text) ? "  odd" : "odd";
  const words = text.trim().split(/\s+/).join(" ".repeat(tabWidth / 2)) + "\n";
  return words.replace("odd", odd).replace("lossy ", "");
};
${ScratchRepository.PLUGIN_EXPORTS}`;

const CONFIGURATION = JSON.stringify({
  overrides: [{ files: "*.cnx", options: { plugins: ["./plugin.mjs"] } }],
});

const FILES: Readonly<Record<string, string>> = {
  ".prettierrc": CONFIGURATION,
  ".prettierignore": [
    "# Why these are wrong on purpose",
    "left-out/",
    "wrong/listed.cnx",
    "wrong/written.cnx",
    "wrong/failing.cnx",
    "renamed/long-ago.cnx",
    "renamed/*.cnx",
    "wrong-anywhere.cnx",
    // Prettier reads each of these as the name of one file
    "renamed/blanks-behind.cnx  ",
    "renamed/windows.cnx\r",
    "/renamed-at-the-root.cnx",
    "/renamed/from-the-root.cnx",
    "",
  ].join("\n"),
  "plugin.mjs": PLUGIN,
  "tests/deep/formatted.cnx": "u8 a ;\n",
  "new-folder/unformatted.cnx": "u8   a ;\n",
  "left-out/readable.cnx": "u8 a ;\n",
  "wrong/listed.cnx": "u8 refused refused ;\n",
  "wrong/written.cnx": "u8 8 ;\n",
  "wrong/failing.cnx": "u8 failing failing ;\n",
  "wrong-unlisted.cnx": "u8 refused refused ;\n",
  "wrong-reproduced.cnx": "u8 8 ;\n",
  "stuck.cnx": STUCK,
  "wrong-character.cnx": "u8 ` ;\n",
  "tests/deep/wrong-anywhere.cnx": "u8 refused refused ;\n",
  "odd.cnx": "u8 odd ;\n",
  "lossy.cnx": "u8 a ; lossy b ;\n",
  "own-settings/.prettierrc": "{}",
  "own-settings/readable.cnx": "u8 a ;\n",
  "own-style/.prettierrc": CONFIGURATION,
  "own-style/plugin.mjs": PLUGIN.replace("tabWidth / 2", "tabWidth"),
  "own-style/formatted.cnx": "u8  a  ;\n",
  "editor-style/.editorconfig": "[*]\nindent_style = space\nindent_size = 4\n",
  "editor-style/formatted.cnx": "u8  a  ;\n",
  "git-ignored/readable.cnx": "u8 a ;\n",
  "not-cnx.txt": "u8   a ;\n",
};

describe("CommittedFiles", () => {
  let repository: ScratchRepository;
  const problem = (file: string): Promise<IFidelityProblem | null> =>
    new CommittedFiles(repository.rootDir).problem(file);

  beforeAll(() => {
    repository = new ScratchRepository(FILES);
    repository.write({
      "untracked.cnx": "u8   a ;\n",
      // Git goes on tracking what is there already
      ".gitignore": "git-ignored/\n",
    });
  });

  afterAll(() => repository.remove());

  it("lists every tracked .cnx file, a new folder's and an ignored one's", () => {
    const files = new CommittedFiles(repository.rootDir).list();
    const tracked = Object.keys(FILES).filter((file) => file.endsWith(".cnx"));

    // Each once, and those that only .prettierignore names. A pattern is no
    // name, nor is a name without a `/`, which stands for one in every folder.
    const gone = [
      "renamed/long-ago.cnx",
      "renamed/blanks-behind.cnx",
      "renamed/windows.cnx",
      "renamed-at-the-root.cnx",
      "renamed/from-the-root.cnx",
    ];
    expect(files).toHaveLength(tracked.length + gone.length);
    expect(new Set(files)).toEqual(new Set([...tracked, ...gone]));
  });

  it.each([
    { file: "tests/deep/formatted.cnx", reason: "it is formatted" },
    { file: "wrong/listed.cnx", reason: "nothing reads it, and it is listed" },
    {
      file: "tests/deep/wrong-anywhere.cnx",
      reason: "its name is listed without its folder",
    },
    { file: "own-style/formatted.cnx", reason: "its own plugin writes it so" },
    { file: "editor-style/formatted.cnx", reason: ".editorconfig asks for it" },
  ])("has nothing to say about $file: $reason (control)", async ({ file }) => {
    expect(await problem(file)).toBeNull();
  });

  it.each([
    {
      file: "left-out/readable.cnx",
      isLayoutOnly: false,
      what:
        "cnx reads this file, but .prettierignore or .gitignore leaves it out, " +
        "so nothing formats it. Take it out of there.",
    },
    {
      file: "git-ignored/readable.cnx",
      isLayoutOnly: false,
      what:
        "cnx reads this file, but .prettierignore or .gitignore leaves it out, " +
        "so nothing formats it. Take it out of there.",
    },
    {
      file: "wrong/written.cnx",
      isLayoutOnly: false,
      what:
        `cnx cannot read this file (line 1: ${errorIn("u8 8 ;")}), but the ` +
        "formatter writes it all the same. It has to refuse the file with the " +
        "error of cnx, or `prettier --write` saves a guess over somebody's " +
        "mistake.",
    },
    {
      // It fails by accident, and might write the next file with that mistake
      file: "wrong/failing.cnx",
      isLayoutOnly: false,
      what:
        `cnx cannot read this file (line 1: ${errorIn("u8 failing failing ;")}), ` +
        'but the formatter fails on it with another error, "no rule for it". ' +
        "It has to refuse the file with the error of cnx, or " +
        "`prettier --write` saves a guess over somebody's mistake.",
    },
    {
      file: "renamed/long-ago.cnx",
      isLayoutOnly: false,
      what:
        "there is no such file. Take it out of .prettierignore, " +
        "and out of git if it is tracked.",
    },
    {
      file: "new-folder/unformatted.cnx",
      isLayoutOnly: true,
      what:
        "with its own blanks: the program is kept, its layout is not: line 1: " +
        'the blanks before `a` are " "; in the file they are "   ". ' +
        "If the formatter is right, run `npm run prettier:fix`.",
    },
    {
      file: "odd.cnx",
      isLayoutOnly: true,
      what:
        "with a line break in every gap: the program is kept, its layout is " +
        'not: line 1: the blanks before `odd` are "   "; ' +
        'in the file they are " "',
    },
    {
      file: "lossy.cnx",
      isLayoutOnly: false,
      what:
        "with a line break in every gap: the program is changed: line 1: " +
        "expected `lossy`, found `b`, after `u8 a ;`",
    },
  ])("says what is wrong with $file", async ({ file, isLayoutOnly, what }) => {
    const message = `${file}: ${what}`;

    expect(await problem(file)).toEqual({ message, isLayoutOnly });
  });

  it("notices a file whose settings no longer name the plugin", async () => {
    const found = await problem("own-settings/readable.cnx");

    expect(found?.message).toContain(
      "formatting fails: Prettier has no plugin for this file. The settings " +
        "nearest to it have to name one, as .prettierrc at the root does.",
    );
  });

  it("names the file for which the check itself is broken", async () => {
    const found = await problem("stuck.cnx");

    expect(found?.message).toContain(
      "stuck.cnx: The check itself is broken: a line break in every gap moves " +
        "nothing in line 2",
    );
  });

  it.each([
    "wrong-unlisted.cnx",
    "wrong-character.cnx",
    // The formatter writes this one back as it is
    "wrong-reproduced.cnx",
  ])("notices that cnx cannot read %s and nobody listed it", async (file) => {
    const found = await problem(file);

    expect(found?.isLayoutOnly).toBe(false);
    expect(found?.message).toContain(
      `${file}: cnx cannot read this file (line 1: `,
    );
    expect(found?.message).toContain(
      "If it is wrong on purpose, list it in .prettierignore, with the reason.",
    );
  });
});
