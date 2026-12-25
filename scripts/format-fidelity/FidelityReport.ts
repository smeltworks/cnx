import type ICheckOutcome from "../types/ICheckOutcome";
import type IFidelityPart from "../types/IFidelityPart";
import type IFidelityProblem from "../types/IFidelityProblem";
import type IFormatProblem from "../types/IFormatProblem";

/** What the check tried and found, and how it says so. */
class FidelityReport {
  /** One defect can be in hundreds of texts, and the first are the shortest. */
  private static readonly SHOWN = 5;

  private static readonly ADVICE: readonly string[] = [
    "",
    "Each of these is a defect of the formatter, prettier-plugin/src, unless it",
    "says what else to do. Put the text into prettier-plugin/tests with the output",
    "it should have, repair the printer, and run `npm run plugin:build`, because",
    "this check loads the build. Do not run `prettier --write` before: it would",
    "save what is wrong. scripts/format-fidelity.ts says what is checked.",
  ];

  /** Asks what is wrong with each text, one after the other. */
  static async part(
    name: string,
    texts: readonly string[],
    problemOf: (text: string) => Promise<IFidelityProblem | null>,
  ): Promise<IFidelityPart> {
    const problems: IFidelityProblem[] = [];
    for (const text of texts) {
      const problem = await problemOf(text);
      if (problem !== null) problems.push(problem);
    }
    return { name, tried: texts.length, problems };
  }

  static outcome(parts: readonly IFidelityPart[]): ICheckOutcome {
    const errors = parts.flatMap((part) => FidelityReport.errorsOf(part));
    if (errors.length > 0) {
      return {
        ok: false,
        errors: [...errors, ...FidelityReport.ADVICE],
        info: [],
      };
    }
    const tried = new Intl.ListFormat("en").format(
      parts.map((part) => `${part.tried} ${part.name}`),
    );
    return {
      ok: true,
      errors: [],
      info: [`Formatting keeps all of ${tried}.`],
    };
  }

  /** A problem with a text no file has, so that the text can go into a test. */
  static withTexts(problem: IFormatProblem): IFidelityProblem {
    const lines = [problem.what, `  given:   ${JSON.stringify(problem.text)}`];
    if (problem.output !== null) {
      lines.push(`  written: ${JSON.stringify(problem.output)}`);
    }
    return { message: lines.join("\n"), isLayoutOnly: problem.isLayoutOnly };
  }

  private static errorsOf(part: IFidelityPart): string[] {
    if (part.tried === 0) {
      return [`The check itself is broken: it found no ${part.name}`];
    }
    const count = part.problems.length;
    if (count === 0) return [];
    // Layouts that are wrong must not hide what `prettier --write` would save.
    const worse = part.problems.filter((each) => !each.isLayoutOnly);
    const layouts = part.problems.filter((each) => each.isLayoutOnly);
    const shown = [...worse, ...layouts].slice(0, FidelityReport.SHOWN);
    const hidden = count - shown.length;
    return [
      `${count} of ${part.tried} ${part.name} fail, ` +
        `${worse.length} of them in more than their layout:`,
      ...shown.map((each) => each.message),
      ...(hidden > 0 ? [`... and ${hidden} more`] : []),
      "",
    ];
  }
}

export default FidelityReport;
