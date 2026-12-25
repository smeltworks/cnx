import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import CnxSourceParser from "../../src/cnx/PARSE/2-Parse/CnxSourceParser";
import type ITranspileError from "../../src/cnx/types/ITranspileError";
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

  /**
   * Every .cnx file that git tracks or `.prettierignore` names. A name there
   * whose file is gone would exempt the next file that gets it.
   */
  list(): string[] {
    const tracked = TrackedFiles.list(this.rootDir, ["*.cnx"]);
    return [...new Set([...tracked, ...this.exemptedNames()])];
  }

  /** What is wrong with a file, or null. */
  async problem(file: string): Promise<IFidelityProblem | null> {
    const path = join(this.rootDir, file);
    if (!existsSync(path)) {
      const message =
        `${file}: there is no such file. Take it out of .prettierignore, ` +
        "and out of git if it is tracked.";
      return { message, isLayoutOnly: false };
    }
    const text = readFileSync(path, "utf-8");
    const formatter = new ConfiguredFormatter(this.rootDir, file);
    const problem = (await formatter.isIgnored())
      ? await CommittedFiles.ignoredProblem(text, formatter)
      : await CommittedFiles.formattedProblem(text, formatter);
    return problem && { ...problem, message: `${file}: ${problem.message}` };
  }

  /**
   * The lines of `.prettierignore` that name one .cnx file. A name without a
   * folder is a pattern, as `*.cnx` is: it stands for one in every folder.
   */
  private exemptedNames(): string[] {
    const path = join(this.rootDir, ".prettierignore");
    if (!existsSync(path)) return [];
    const lines = readFileSync(path, "utf-8").split("\n");
    return lines.filter((line) => /^[^#!*?[]+\/[^*?[]+\.cnx$/.test(line));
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
        : `${CommittedFiles.unreadable(rejection)}. If it is wrong on ` +
          "purpose, list it in .prettierignore, with the reason.";
    return { message, isLayoutOnly: problem.isLayoutOnly };
  }

  private static async ignoredProblem(
    text: string,
    formatter: ConfiguredFormatter,
  ): Promise<IFidelityProblem | null> {
    const rejection = CommittedFiles.rejection(text);
    if (rejection === null) {
      const message =
        "cnx reads this file, but .prettierignore or .gitignore leaves it out, " +
        "so nothing formats it. Take it out of there.";
      return { message, isLayoutOnly: false };
    }
    const failure = await formatter.format(text).then(
      () => null,
      // Below its first line Prettier shows the text around the error
      (error: Error) => error.message.split("\n")[0],
    );
    if (failure === rejection.message) return null;
    const what =
      failure === null
        ? "writes it all the same"
        : `fails on it with another error, ${JSON.stringify(failure)}`;
    const message =
      `${CommittedFiles.unreadable(rejection)}, but the formatter ${what}. ` +
      "It has to refuse the file with the error of cnx, or `prettier --write` " +
      "saves a guess over somebody's mistake.";
    return { message, isLayoutOnly: false };
  }

  /** The first thing cnx cannot read in a text, or null when it reads it all. */
  private static rejection(text: string): ITranspileError | null {
    return CnxSourceParser.parse(text).parseErrors[0] ?? null;
  }

  private static unreadable({ line, message }: ITranspileError): string {
    return `cnx cannot read this file (line ${line}: ${message})`;
  }
}

export default CommittedFiles;
