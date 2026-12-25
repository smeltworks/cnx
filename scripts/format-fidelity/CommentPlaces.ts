import type ISourceToken from "../types/ISourceToken";
import ParsedGaps from "./ParsedGaps";
import SourceTokens from "./SourceTokens";

/**
 * The generated programs again, each with a comment in one gap: every shape of
 * comment, in every kind of gap the grammar has.
 */
class CommentPlaces {
  /** What a formatter can get wrong about a comment, one shape for each. */
  private static readonly SHAPES: readonly string[] = [
    // The next token must not end up in it, and it is not spelled `//`.
    " /// c1\n",
    // It ends on another line than it begins on, and code follows it there.
    " /* c1\n   c1 */ ",
    // The author's blank lines are kept, and only one of each.
    "\n\n// c1\n\n// c2\n\n",
    // The second is below the first, not beside it.
    " // c1\n// c2\n",
    // The same, below a comment that has more than one line.
    "\n/* c1\n   c1 */\n// c2\n",
  ];

  /**
   * Every shape in every one of `kinds`, in the first program that has it.
   * Throws when one of them is in no program, or a program has another.
   */
  static write(
    programs: readonly string[],
    kinds: ReadonlySet<string>,
  ): string[] {
    const texts = CommentPlaces.SHAPES.map(() => new Map<string, string>());
    for (const program of programs) {
      const tokens = SourceTokens.read(program);
      for (const { kind, at } of ParsedGaps.read(program)) {
        if (!kinds.has(kind))
          CommentPlaces.fail(`the grammar has no gap ${kind}`);
        CommentPlaces.SHAPES.forEach((shape, index) => {
          if (texts[index].has(kind)) return;
          const text = CommentPlaces.insert(tokens, at, shape);
          if (text !== null) texts[index].set(kind, text);
        });
      }
    }
    CommentPlaces.SHAPES.forEach((shape, index) => {
      const missing = [...kinds].filter((kind) => !texts[index].has(kind));
      if (missing.length === 0) return;
      CommentPlaces.fail(
        `no program takes a comment written ${JSON.stringify(shape)} at ${missing.join(", ")}`,
      );
    });
    return texts.flatMap((each) => [...each.values()]);
  }

  /** The text with a comment before one token, or null where none may stand. */
  private static insert(
    tokens: readonly ISourceToken[],
    at: number,
    shape: string,
  ): string | null {
    const isBeside = !shape.startsWith("\n");
    if (isBeside && !SourceTokens.takesComment(tokens[at - 1])) return null;
    const [next, ...rest] = tokens.slice(at);
    return (
      SourceTokens.write(tokens.slice(0, at)) +
      shape +
      SourceTokens.write([{ ...next, gap: "" }, ...rest])
    );
  }

  private static fail(what: string): never {
    throw new Error(`The check itself is broken: ${what}`);
  }
}

export default CommentPlaces;
