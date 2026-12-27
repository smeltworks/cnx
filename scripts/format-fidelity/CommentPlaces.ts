import type ISourceToken from "../types/ISourceToken";
import ParsedGaps from "./ParsedGaps";
import SourceTokens from "./SourceTokens";

/** The gap before one token of a program. */
interface IPlace {
  readonly tokens: readonly ISourceToken[];
  readonly at: number;
}

/**
 * The generated programs again, each with something in one gap: every sample of
 * a comment, and a blank line, in every kind of gap the grammar has.
 */
class CommentPlaces {
  /**
   * What a formatter can get wrong, in as few samples as show it. The test names
   * each thing a sample is for. Their text is spelled as no formatter would, for
   * one that tidies a comment changes what its author wrote.
   */
  private static readonly SAMPLES: readonly string[] = [
    // Two on one line. The next token must not end up in the second, and that
    // one is not spelled `//`.
    " /*c1*/ ///c2\n",
    // It ends on another line than it begins on, and code follows it there.
    " /* c1 \t\n   c1 */ ",
    // Two alike are two. More than one blank line is one.
    "\n\n// c1\n// c1\n\n// c2\n\n",
    // The second is below the first, not beside it, and code is beside the second.
    " //c1\n/* c2 */ ",
    // The second is below the last line of the first. The third is beside the
    // second, and nothing but the third ends their line.
    "\n/* c1\n   * c1\n   */\n/* c2 */ //\tc3\n",
    // It could stand beside the code before it, and the author did not put it there.
    "\n/* c1 */\n",
    // No comment. Where the formatter drops the blank line, nothing may tell.
    "\n\n",
  ];

  /**
   * Every sample in every one of `kinds`, in the first program that has it.
   * Throws when one of them is in no program, or a program has another.
   */
  static write(
    programs: readonly string[],
    kinds: ReadonlySet<string>,
  ): string[] {
    const places = new Map<string, IPlace>();
    for (const program of programs) {
      const tokens = SourceTokens.read(program);
      for (const { kind, at } of ParsedGaps.read(program)) {
        if (!kinds.has(kind)) {
          CommentPlaces.fail(`the grammar has no gap ${kind}`);
        }
        if (!places.has(kind)) places.set(kind, { tokens, at });
      }
    }
    const missing = [...kinds].filter((kind) => !places.has(kind));
    if (missing.length > 0) {
      CommentPlaces.fail(
        `no program has a gap ${missing.join(", ")}. When two alternatives ` +
          "accept the same text, the parser takes the first.",
      );
    }
    const texts = CommentPlaces.SAMPLES.flatMap((sample) =>
      [...places.values()].map((place) => CommentPlaces.insert(sample, place)),
    );
    // One gap can be the first of several kinds.
    return [...new Set(texts)];
  }

  /**
   * The text with a sample before one token. A comment on the line of a directive
   * ends that line: code behind it would be the value of a `#define`.
   */
  private static insert(sample: string, { tokens, at }: IPlace): string {
    const before = SourceTokens.write(tokens.slice(0, at)) + sample;
    const [last, end] = SourceTokens.read(before).slice(-2);
    const isLineOpen = last.endsLine && !end.gap.includes("\n");
    const [next, ...rest] = tokens.slice(at);
    const gap = isLineOpen ? "\n" : "";
    return before + SourceTokens.write([{ ...next, gap }, ...rest]);
  }

  private static fail(what: string): never {
    throw new Error(`The check itself is broken: ${what}`);
  }
}

export default CommentPlaces;
