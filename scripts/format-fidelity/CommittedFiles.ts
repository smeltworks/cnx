import { readFileSync } from "node:fs";
import { join } from "node:path";

import CnxSourceParser from "../../src/cnx/PARSE/2-Parse/CnxSourceParser";
import TrackedFiles from "../utils/TrackedFiles";
import ConfiguredFormatter from "./ConfiguredFormatter";
import FormatJudge from "./FormatJudge";

/**
 * The .cnx files of a repository, and what is wrong with how each is formatted.
 *
 * Prettier leaves a file out without a word, be it for a folder in
 * `.prettierignore` or for settings that name no plugin. So git says which files
 * there are, the parser which of them can be formatted, and Prettier has to agree.
 */
class CommittedFiles {
  constructor(private readonly rootDir: string) {}

  list(): string[] {
    return TrackedFiles.list(this.rootDir, ["*.cnx"]);
  }

  /** What is wrong with a file, in words, or null. */
  async problem(file: string): Promise<string | null> {
    const text = readFileSync(join(this.rootDir, file), "utf-8");
    const formatter = new ConfiguredFormatter(this.rootDir, file);
    if (await formatter.isIgnored()) {
      return CommittedFiles.ignoredProblem(text, formatter);
    }
    const what = await CommittedFiles.verdict(text, formatter);
    if (what === null) return null;
    const rejection = CommittedFiles.rejection(text);
    if (rejection === null) return what;
    return (
      `cnx cannot read this file (${rejection}). If it is wrong on purpose, ` +
      "list it in .prettierignore, with the reason."
    );
  }

  /** What the judge has to say, be it only that it cannot read the text. */
  private static verdict(
    text: string,
    formatter: ConfiguredFormatter,
  ): Promise<string | null> {
    const judge = new FormatJudge((each) => formatter.format(each));
    return judge.file(text).then(
      (problem) => problem?.what ?? null,
      (error: Error) => error.message,
    );
  }

  private static async ignoredProblem(
    text: string,
    formatter: ConfiguredFormatter,
  ): Promise<string | null> {
    if (CommittedFiles.rejection(text) === null) {
      return (
        "cnx reads this file, but .prettierignore or .gitignore leaves it out, " +
        "so nothing formats it. Take it out of there."
      );
    }
    try {
      await formatter.format(text);
    } catch {
      return null;
    }
    return (
      "cnx cannot read this file, but the formatter writes it all the same, " +
      "so `prettier --write` would save a guess over somebody's mistake."
    );
  }

  /** Why cnx cannot read a text, or null when it can. */
  private static rejection(text: string): string | null {
    const [error] = CnxSourceParser.parse(text).parseErrors;
    return error === undefined ? null : `line ${error.line}: ${error.message}`;
  }
}

export default CommittedFiles;
