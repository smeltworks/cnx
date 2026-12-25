import type IFormatProblem from "../types/IFormatProblem";
import type ISourceToken from "../types/ISourceToken";
import type ITextLayout from "../types/ITextLayout";
import SourceTokens from "./SourceTokens";
import TextLayouts from "./TextLayouts";

type TFault = Pick<IFormatProblem, "what" | "isProgramKept">;

/**
 * Decides whether a formatter keeps a text's program and gives it one layout.
 *
 * It writes the text in other layouts and formats those. Each output has to hold
 * the same tokens and comments, and each has to be the same text, or the layout
 * depends on blanks that mean nothing.
 */
class FormatJudge {
  constructor(private readonly format: (text: string) => Promise<string>) {}

  /** A committed file: it is formatted, so it is what has to come out again. */
  async file(text: string): Promise<IFormatProblem | null> {
    const problem = await this.judge(text, [TextLayouts.TALL], text);
    if (!problem?.isProgramKept) return problem;
    if ((await this.format(text)) === text) return problem;
    const what = "the file is not formatted: `npm run prettier:fix` formats it";
    return { ...problem, what };
  }

  /** A program nobody has formatted: every layout has to come out alike. */
  program(text: string): Promise<IFormatProblem | null> {
    const layouts = [
      TextLayouts.WIDE,
      TextLayouts.TALL,
      TextLayouts.TIGHT,
      TextLayouts.SPACED,
    ];
    return this.judge(text, layouts, null);
  }

  private async judge(
    text: string,
    layouts: readonly ITextLayout[],
    committed: string | null,
  ): Promise<IFormatProblem | null> {
    const tokens = SourceTokens.read(text);
    let expected = committed;
    for (const layout of layouts) {
      const laidOut = TextLayouts.write(tokens, layout);
      const source = SourceTokens.write(laidOut);
      // A message counts the lines of the text its reader has: the file, or
      // else the text that is shown with it.
      const given = committed === null ? laidOut : tokens;
      let output = "";
      let fault: TFault | null;
      try {
        output = await this.format(source);
        fault = FormatJudge.fault(given, output, expected, layout);
      } catch (error) {
        const [reason] = (error as Error).message.split("\n");
        fault = { what: `formatting fails: ${reason}`, isProgramKept: false };
      }
      if (fault !== null) {
        const what = `with ${layout.name}: ${fault.what}`;
        return { ...fault, what, text: source, output };
      }
      if (layout === TextLayouts.TALL) {
        FormatJudge.requireMoved(tokens, laidOut);
      }
      expected ??= output;
    }
    return null;
  }

  private static fault(
    given: readonly ISourceToken[],
    output: string,
    expected: string | null,
    layout: ITextLayout,
  ): TFault | null {
    if (output === expected) return null;
    const written = SourceTokens.read(output);
    const changed = SourceTokens.difference(given, written);
    if (changed !== null) {
      const what = `the program is changed: ${changed}`;
      return { what, isProgramKept: false };
    }
    // Of a blank line, the formatter may keep one. Nothing else may differ.
    const comparable = (each: string): string =>
      layout === TextLayouts.SPACED ? each.replaceAll(/\n{2,}/g, "\n") : each;
    const what =
      FormatJudge.lineFault(
        comparable(output),
        comparable(expected ?? output),
      ) ?? FormatJudge.blankLineFault(given, written);
    return what === null ? null : { what, isProgramKept: true };
  }

  /** The first line that is not as expected, or null. */
  private static lineFault(actual: string, expected: string): string | null {
    if (actual === expected) return null;
    const lines = actual.split("\n");
    const wanted = expected.split("\n");
    let at = 0;
    while (lines[at] === wanted[at]) at += 1;
    const show = (line?: string): string =>
      line === undefined ? "missing" : JSON.stringify(line);
    return (
      "the program is kept, its layout is not: " +
      `line ${at + 1} is ${show(lines[at])}, expected ${show(wanted[at])}`
    );
  }

  /** A blank line nobody wrote, or more than one of the author's, or null. */
  private static blankLineFault(
    given: readonly ISourceToken[],
    output: readonly ISourceToken[],
  ): string | null {
    for (const [index, token] of output.entries()) {
      const breaks = SourceTokens.lineBreaksBefore(token);
      const had = SourceTokens.lineBreaksBefore(given[index]);
      const where = `before ${SourceTokens.name(token)}`;
      if (breaks > 2) return `more than one blank line is left ${where}`;
      if (breaks === 2 && had < 2) return `a blank line is added ${where}`;
    }
    return null;
  }

  /** A gap that was not moved does not show whether the formatter reads it. */
  private static requireMoved(
    tokens: readonly ISourceToken[],
    laidOut: readonly ISourceToken[],
  ): void {
    const still = TextLayouts.sharedGap(tokens, laidOut);
    if (still === undefined) return;
    throw new Error(
      `The check itself is broken: ${TextLayouts.TALL.name} moves nothing ` +
        `in line ${still.line}, before ${SourceTokens.name(still)}`,
    );
  }
}

export default FormatJudge;
