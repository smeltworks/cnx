import type { CharStream } from "antlr4ng";

/**
 * Tells GNU C's keyword `asm` from the name `asm`, which C99 allows: `int
 * asm(void);` declares a function there. The C lexer asks as it reads the
 * word. Assembly has a qualifier behind the word, or `(` and its template, a
 * string. A name has anything else behind it. A block of assembly, `asm {
 * ... }`, has no key of a tagged type in front of the word.
 */
class AssemblyStart {
  private static readonly WORD = "asm";

  private static readonly TAG_KEYS: ReadonlySet<string> = new Set([
    "struct",
    "union",
    "enum",
  ]);

  private static readonly QUALIFIERS: ReadonlySet<string> = new Set([
    "volatile",
    "__volatile",
    "__volatile__",
    "inline",
    "__inline",
    "__inline__",
    "goto",
  ]);

  private static readonly BLANK = /\s/;

  private static readonly WORD_CHARACTER = /\w/;

  /** True when assembly follows the word that ends in front of the next character of `characters` */
  static follows(characters: CharStream): boolean {
    const behindWord = AssemblyStart.pastBlanks(characters, 1);
    if (AssemblyStart.characterAt(characters, behindWord) !== "(") {
      return AssemblyStart.QUALIFIERS.has(
        AssemblyStart.wordAt(characters, behindWord),
      );
    }
    const behindBracket = AssemblyStart.pastBlanks(characters, behindWord + 1);
    return AssemblyStart.characterAt(characters, behindBracket) === '"';
  }

  /**
   * True when a block of assembly may start at the word that ends in front of
   * the next character of `characters`. `struct asm { int value; };` declares
   * a type with the tag `asm`: its braces hold members.
   */
  static mayStartBlock(characters: CharStream): boolean {
    let back = -AssemblyStart.WORD.length - 1;
    while (
      AssemblyStart.BLANK.test(AssemblyStart.characterAt(characters, back))
    ) {
      back--;
    }
    let inFront = "";
    while (
      AssemblyStart.WORD_CHARACTER.test(
        AssemblyStart.characterAt(characters, back),
      )
    ) {
      inFront = AssemblyStart.characterAt(characters, back) + inFront;
      back--;
    }
    return !AssemblyStart.TAG_KEYS.has(inFront);
  }

  /** The character `ahead` characters on, the next being 1 and the last read -1; "" past either end */
  private static characterAt(characters: CharStream, ahead: number): string {
    const code = characters.LA(ahead);
    return code < 0 ? "" : String.fromCodePoint(code);
  }

  /** Where the first character at or after `ahead` is that is no white space and in no comment */
  private static pastBlanks(characters: CharStream, ahead: number): number {
    let at = ahead;
    for (;;) {
      const past = AssemblyStart.pastCommentAt(characters, at);
      if (past !== at) {
        at = past;
      } else if (
        AssemblyStart.BLANK.test(AssemblyStart.characterAt(characters, at))
      ) {
        at++;
      } else {
        return at;
      }
    }
  }

  /** Where the character after the comment that starts at `ahead` is; `ahead` where none starts */
  private static pastCommentAt(characters: CharStream, ahead: number): number {
    const opening =
      AssemblyStart.characterAt(characters, ahead) +
      AssemblyStart.characterAt(characters, ahead + 1);
    if (opening !== "/*" && opening !== "//") return ahead;
    const closing = opening === "/*" ? "*/" : "\n";
    let at = ahead + 2;
    while (
      AssemblyStart.characterAt(characters, at) !== "" &&
      !AssemblyStart.startsAt(characters, at, closing)
    ) {
      at++;
    }
    return at + closing.length;
  }

  /** True when the characters from `ahead` on spell `text` */
  private static startsAt(
    characters: CharStream,
    ahead: number,
    text: string,
  ): boolean {
    return [...text].every(
      (character, index) =>
        AssemblyStart.characterAt(characters, ahead + index) === character,
    );
  }

  /** The word that starts at `ahead`; "" where none does */
  private static wordAt(characters: CharStream, ahead: number): string {
    let word = "";
    for (
      let at = ahead;
      AssemblyStart.WORD_CHARACTER.test(
        AssemblyStart.characterAt(characters, at),
      );
      at++
    ) {
      word += AssemblyStart.characterAt(characters, at);
    }
    return word;
  }
}

export default AssemblyStart;
