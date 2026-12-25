/**
 * Which files the formatter check reads, and what it says about each. Prettier
 * leaves a file out without a word, so a check that asked Prettier for the list
 * would stay green while a folder is no longer formatted.
 *
 * The scratch repository has a formatter of its own. It puts one blank between
 * two words, refuses a text with the word `refused`, and has a fault for the
 * word `odd` and another for `lossy`.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import CommittedFiles from "../format-fidelity/CommittedFiles";
import type IFidelityProblem from "../types/IFidelityProblem";
import TrackedFiles from "../utils/TrackedFiles";

const PLUGIN = String.raw`
const print = ({ node: { text } }) => {
  if (text.includes("refused")) throw new Error("no rule for it");
  const odd = /\n\s*odd/.test(text) ? "  odd" : "odd";
  const words = text.trim().split(/\s+/).join(" ") + "\n";
  return words.replace("odd", odd).replace("lossy ", "");
};
export const languages = [
  { name: "cnx", parsers: ["cnx"], extensions: [".cnx"] },
];
export const parsers = {
  cnx: {
    astFormat: "cnx",
    parse: (text) => ({ text }),
    locStart: () => 0,
    locEnd: ({ text }) => text.length,
  },
};
export const printers = { cnx: { print } };
`;

const CONFIGURATION = JSON.stringify({
  overrides: [{ files: "*.cnx", options: { plugins: ["./plugin.mjs"] } }],
});

const FILES: Readonly<Record<string, string>> = {
  ".prettierrc": CONFIGURATION,
  ".prettierignore": "left-out/\nwrong-listed.cnx\nwrong-written.cnx\n",
  "plugin.mjs": PLUGIN,
  "tests/deep/formatted.cnx": "u8 a ;\n",
  "new-folder/unformatted.cnx": "u8   a ;\n",
  "left-out/readable.cnx": "u8 a ;\n",
  "wrong-listed.cnx": "u8 refused refused ;\n",
  "wrong-written.cnx": "u8 8 ;\n",
  "wrong-unlisted.cnx": "u8 refused refused ;\n",
  "wrong-character.cnx": "u8 ` ;\n",
  "odd.cnx": "u8 odd ;\n",
  "lossy.cnx": "u8 a ; lossy b ;\n",
  "own-settings/.prettierrc": "{}",
  "own-settings/readable.cnx": "u8 a ;\n",
  "own-style/.prettierrc": CONFIGURATION,
  "own-style/plugin.mjs": PLUGIN.replace('.join(" ")', '.join("  ")'),
  "own-style/formatted.cnx": "u8  a  ;\n",
  "not-cnx.txt": "u8   a ;\n",
};

describe("CommittedFiles", () => {
  let rootDir = "";
  const git = (...args: string[]): string =>
    execFileSync("git", args, {
      cwd: rootDir,
      encoding: "utf8",
      env: TrackedFiles.gitEnvironment(),
    });
  const problem = (file: string): Promise<IFidelityProblem | null> =>
    new CommittedFiles(rootDir).problem(file);

  beforeAll(() => {
    rootDir = mkdtempSync(join(tmpdir(), "committed-files-"));
    for (const [file, text] of Object.entries(FILES)) {
      mkdirSync(dirname(join(rootDir, file)), { recursive: true });
      writeFileSync(join(rootDir, file), text);
    }
    git("init", "-q");
    git("add", ".");
    writeFileSync(join(rootDir, "untracked.cnx"), "u8   a ;\n");
  });

  afterAll(() => rmSync(rootDir, { recursive: true, force: true }));

  it("lists every tracked .cnx file, a new folder's and an ignored one's", () => {
    const cnxFiles = Object.keys(FILES).filter((file) => file.endsWith(".cnx"));

    expect(new Set(new CommittedFiles(rootDir).list())).toEqual(
      new Set(cnxFiles),
    );
  });

  it.each([
    { file: "tests/deep/formatted.cnx", reason: "it is formatted" },
    { file: "wrong-listed.cnx", reason: "nothing reads it, and it is listed" },
    { file: "own-style/formatted.cnx", reason: "its own plugin writes it so" },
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
      file: "wrong-written.cnx",
      isLayoutOnly: false,
      what:
        "cnx cannot read this file, but the formatter writes it all the same, " +
        "so `prettier --write` would save a guess over somebody's mistake.",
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

  it.each(["wrong-unlisted.cnx", "wrong-character.cnx"])(
    "notices that cnx cannot read %s and nobody listed it",
    async (file) => {
      const found = await problem(file);

      expect(found?.isLayoutOnly).toBe(false);
      expect(found?.message).toContain(
        `${file}: cnx cannot read this file (line 1: `,
      );
      expect(found?.message).toContain(
        "If it is wrong on purpose, list it in .prettierignore, with the reason.",
      );
    },
  );
});
