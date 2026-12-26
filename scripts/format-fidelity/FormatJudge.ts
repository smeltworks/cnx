import type IFormatProblem from "../types/IFormatProblem";
import type ISourceToken from "../types/ISourceToken";
import type ITextLayout from "../types/ITextLayout";
import SourceTokens from "./SourceTokens";
import TextLayouts from "./TextLayouts";

type TFault = Pick<IFormatProblem, "what" | "isLayoutOnly">;

/** The text that has to come out, and what says so. */
type TExpected = { readonly text: string; readonly where: string };

/** What came out, when nothing is wrong with it, or else the problem. */
type TJudged =
  | { readonly problem: null; readonly output: string }
  | { readonly problem: IFormatProblem };

type TLayoutName = Pick<ITextLayout, "name">;

/**
 * Decides whether a formatter keeps a text's program and gives it one layout.
 *
 * It writes the text in other layouts and formats those. Each output has to hold
 * the same tokens and comments, and each has to be the same text, or the layout
 * depends on blanks that mean nothing.
 */
class FormatJudge {
  private static readonly AS_COMMITTED: TLayoutName = {
    name: "its own blanks",
  };

  private static readonly AS_WRITTEN: TLayoutName = { name: "its own output" };

  constructor(private readonly format: (text: string) => Promise<string>) {}

  /** A committed file: it is formatted, so it is what has to come out again. */
  async file(text: string): Promise<IFormatProblem | null> {
    const tokens = SourceTokens.read(text);
    const committed = { text, where: "in the file" };
    const tall = TextLayouts.write(tokens, TextLayouts.TALL);
    const { problem } = await this.judge(
      tall,
      TextLayouts.TALL,
      tokens,
      committed,
    );
    if (problem === null) FormatJudge.requireMoved(tokens, tall);
    if (!problem?.isLayoutOnly) return problem;
    // Either the layout depends on the blanks, or the file is not formatted.
    const own = await this.judge(
      tokens,
      FormatJudge.AS_COMMITTED,
      tokens,
      committed,
    );
    if (!own.problem?.isLayoutOnly) return own.problem ?? problem;
    const what =
      `${own.problem.what}. If the formatter is right, ` +
      "run `npm run prettier:fix`.";
    return { ...own.problem, what };
  }

  /**
   * A program nobody has formatted: the layouts have to come out alike, and
   * what comes out has to stay as it is when it is formatted again.
   */
  async program(
    text: string,
    layouts: readonly ITextLayout[],
  ): Promise<IFormatProblem | null> {
    const tokens = SourceTokens.read(text);
    let expected: TExpected | null = null;
    for (const layout of layouts) {
      const laidOut = TextLayouts.write(tokens, layout);
      const judged = await this.judge(laidOut, layout, laidOut, expected);
      if (judged.problem !== null) return judged.problem;
      expected ??= { text: judged.output, where: `with ${layout.name}` };
    }
    return expected && this.secondRun(expected.text);
  }

  private async secondRun(output: string): Promise<IFormatProblem | null> {
    const written = SourceTokens.read(output);
    const { problem } = await this.judge(
      written,
      FormatJudge.AS_WRITTEN,
      written,
      { text: output, where: "after the first run" },
    );
    return problem;
  }

  /**
   * Formats a text. A message counts the lines of `given`, the text its reader
   * has: the file, or else the text that is shown with the message.
   */
  private async judge(
    text: readonly ISourceToken[],
    layout: TLayoutName,
    given: readonly ISourceToken[],
    expected: TExpected | null,
  ): Promise<TJudged> {
    const source = SourceTokens.write(text);
    let output: string | null = null;
    let fault: TFault | null;
    try {
      output = await this.format(source);
      fault = FormatJudge.fault(given, output, expected, layout);
      if (fault === null) return { problem: null, output };
    } catch (error) {
      // The formatter threw, or it wrote what cnx cannot read.
      const failed =
        output === null ? "formatting fails" : "the program is changed";
      const [reason] = (error as Error).message.split("\n");
      fault = { what: `${failed}: ${reason}`, isLayoutOnly: false };
    }
    const what = `with ${layout.name}: ${fault.what}`;
    return { problem: { ...fault, what, text: source, output } };
  }

  private static fault(
    given: readonly ISourceToken[],
    output: string,
    expected: TExpected | null,
    layout: TLayoutName,
  ): TFault | null {
    if (output === expected?.text) return null;
    const written = SourceTokens.read(output);
    const changed = SourceTokens.difference(given, written);
    if (changed !== null) {
      const what = `the program is changed: ${changed}`;
      return { what, isLayoutOnly: false };
    }
    const moved =
      FormatJudge.blankLineFault(given, written) ??
      FormatJudge.sideFault(given, written) ??
      FormatJudge.gapFault(given, written, expected, layout);
    if (moved === null) return null;
    const what = `the program is kept, its layout is not: ${moved}`;
    return { what, isLayoutOnly: true };
  }

  /** A blank line nobody wrote, or more than one of the author's, or null. */
  private static blankLineFault(
    given: readonly ISourceToken[],
    written: readonly ISourceToken[],
  ): string | null {
    for (const [index, token] of given.entries()) {
      const breaks = SourceTokens.lineBreaksBefore(written[index]);
      const where = `before ${SourceTokens.name(token)}`;
      if (breaks > 2) {
        return `line ${token.line}: more than one blank line is left ${where}`;
      }
      if (breaks === 2 && SourceTokens.lineBreaksBefore(token) < 2) {
        return `line ${token.line}: a blank line is added ${where}`;
      }
    }
    return null;
  }

  /** A comment that left the line of its code, or came to one, or null. */
  private static sideFault(
    given: readonly ISourceToken[],
    written: readonly ISourceToken[],
  ): string | null {
    const wasBeside = SourceTokens.besideCode(given);
    const isBeside = SourceTokens.besideCode(written);
    const at = wasBeside.findIndex((was, index) => was !== isBeside[index]);
    if (at === -1) return null;
    return (
      `line ${given[at].line}: ${SourceTokens.name(given[at])} is ` +
      `${isBeside[at] ? "now" : "no longer"} on the line of the code before it`
    );
  }

  /** The first blanks that are not as expected, or null. */
  private static gapFault(
    given: readonly ISourceToken[],
    written: readonly ISourceToken[],
    expected: TExpected | null,
    layout: TLayoutName,
  ): string | null {
    if (expected === null) return null;
    const wanted = SourceTokens.read(expected.text);
    // Of a blank line the layout adds, one may stay. Nothing else may differ.
    const comparable = (gap: string): string =>
      layout === TextLayouts.SPACED ? gap.replace(/\n+/, "\n") : gap;
    const at = written.findIndex(
      ({ gap }, index) => comparable(gap) !== comparable(wanted[index].gap),
    );
    if (at === -1) return null;
    return (
      `line ${given[at].line}: the blanks before ` +
      `${SourceTokens.name(given[at])} are ${JSON.stringify(written[at].gap)}; ` +
      `${expected.where} they are ${JSON.stringify(wanted[at].gap)}`
    );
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
