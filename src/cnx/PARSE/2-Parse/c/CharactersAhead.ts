import type { CharStream } from "antlr4ng";

/**
 * What stands ahead of a C lexer in the characters it has not read yet. A
 * lexer rule asks this where one word is a keyword or a name by what follows
 * it: `asm` (`AssemblyStart`) and `typeof` (`TypeofWord`).
 *
 * A place is counted in characters from the lexer's own, the next one being 1.
 */
class CharactersAhead {
  private static readonly BLANK = /\s/;

  private static readonly WORD_CHARACTER = /\w/;

  /** The character `ahead` characters on; "" past the end */
  static characterAt(characters: CharStream, ahead: number): string {
    const code = characters.LA(ahead);
    return code < 0 ? "" : String.fromCodePoint(code);
  }

  /** Where the first character at or after `ahead` is that is no white space and in no comment */
  static pastBlanks(characters: CharStream, ahead: number): number {
    let at = ahead;
    for (;;) {
      const past = CharactersAhead.pastCommentAt(characters, at);
      if (past !== at) {
        at = past;
      } else if (
        CharactersAhead.BLANK.test(CharactersAhead.characterAt(characters, at))
      ) {
        at++;
      } else {
        return at;
      }
    }
  }

  /** The word that starts at `ahead`; "" where none does */
  static wordAt(characters: CharStream, ahead: number): string {
    let word = "";
    for (
      let at = ahead;
      CharactersAhead.WORD_CHARACTER.test(
        CharactersAhead.characterAt(characters, at),
      );
      at++
    ) {
      word += CharactersAhead.characterAt(characters, at);
    }
    return word;
  }

  /** Where the character after the comment that starts at `ahead` is; `ahead` where none starts */
  private static pastCommentAt(characters: CharStream, ahead: number): number {
    const opening =
      CharactersAhead.characterAt(characters, ahead) +
      CharactersAhead.characterAt(characters, ahead + 1);
    if (opening !== "/*" && opening !== "//") return ahead;
    const closing = opening === "/*" ? "*/" : "\n";
    let at = ahead + 2;
    while (
      CharactersAhead.characterAt(characters, at) !== "" &&
      !CharactersAhead.startsAt(characters, at, closing)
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
        CharactersAhead.characterAt(characters, ahead + index) === character,
    );
  }
}

export default CharactersAhead;
