import { readFileSync } from "node:fs";
import { join } from "node:path";

import CnxSourceParser from "../../src/cnx/PARSE/2-Parse/CnxSourceParser";
import type IFidelityProblem from "../types/IFidelityProblem";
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

  /** What is wrong with a file, or null. */
  async problem(file: string): Promise<IFidelityProblem | null> {
    const text = readFileSync(join(this.rootDir, file), "utf-8");
    const formatter = new ConfiguredFormatter(this.rootDir, file);
    const problem = (await formatter.isIgnored())
      ? await CommittedFiles.ignoredProblem(text, formatter)
      : await CommittedFiles.formattedProblem(text, formatter);
    return problem && { ...problem, message: `${file}: ${problem.message}` };
  }

  private static async formattedProblem(
    text: string,
    formatter: ConfiguredFormatter,
  ): Promise<IFidelityProblem | null> {
    const judge = new FormatJudge((each) => formatter.format(each));
    // The judge throws when it cannot read the text
    const problem = await judge
      .file(text)
      .catch(({ message }: Error) => ({ what: message, isLayoutOnly: false }));
    if (problem === null) return null;
    const rejection = CommittedFiles.rejection(text);
    const message =
      rejection === null
        ? problem.what
        : `cnx cannot read this file (${rejection}). If it is wrong on ` +
          "purpose, list it in .prettierignore, with the reason.";
    return { message, isLayoutOnly: problem.isLayoutOnly };
  }

  private static async ignoredProblem(
    text: string,
    formatter: ConfiguredFormatter,
  ): Promise<IFidelityProblem | null> {
    if (CommittedFiles.rejection(text) === null) {
      const message =
        "cnx reads this file, but .prettierignore or .gitignore leaves it out, " +
        "so nothing formats it. Take it out of there.";
      return { message, isLayoutOnly: false };
    }
    try {
      await formatter.format(text);
    } catch {
      return null;
    }
    const message =
      "cnx cannot read this file, but the formatter writes it all the same, " +
      "so `prettier --write` would save a guess over somebody's mistake.";
    return { message, isLayoutOnly: false };
  }

  /** Why cnx cannot read a text, or null when it can. */
  private static rejection(text: string): string | null {
    const [error] = CnxSourceParser.parse(text).parseErrors;
    return error === undefined ? null : `line ${error.line}: ${error.message}`;
  }
}

export default CommittedFiles;
