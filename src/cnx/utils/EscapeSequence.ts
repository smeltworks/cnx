import invariant from "./invariant";
import type IEscapeProblem from "./types/IEscapeProblem";

/** An escape as C reads its length: up to three octal digits, every hex digit after `\x`, or one character */
const ESCAPE = /^\\(?:[0-7]{1,3}|x[\da-fA-F]*|[\s\S])/;

/** The escapes C defines by one character after the backslash */
const SIMPLE = new Set([
  "'",
  '"',
  "?",
  "\\",
  "a",
  "b",
  "f",
  "n",
  "r",
  "t",
  "v",
]);

/** The largest code a character holds, and so an octal or hex escape */
const CHARACTER_MAX = 0xff;

/** A universal character name's letter and the hex digits after it, as many as it takes */
const UNIVERSAL: Readonly<Record<"u" | "U", RegExp>> = {
  u: /^\\u[\da-fA-F]{0,4}/,
  U: /^\\U[\da-fA-F]{0,8}/,
};

/** The code points a universal character name may name below U+00A0 */
const UNIVERSAL_BELOW_A0 = new Set([0x24, 0x40, 0x60]);

const HELP_ESCAPES = String.raw`C's escapes are \' \" \? \\ \a \b \f \n \r \t \v, an octal or \x hex code, and \u or \U with a code point.`;

/**
 * An escape sequence in a cnx string or character literal. The output carries
 * a literal as written, so cnx reads each escape as C does (C11 6.4.4.4,
 * 6.4.3), and rejects one C requires a compiler to reject.
 */
class EscapeSequence {
  /** The escape starting at `from`, a backslash in `text`, as long as C reads it */
  static at(text: string, from: number): string {
    return ESCAPE.exec(text.slice(from))?.[0] ?? text.slice(from, from + 1);
  }

  /** The code an octal or hex escape spells; null for any other escape */
  static code(escape: string): number | null {
    if (/^\\[0-7]/.test(escape)) {
      return Number.parseInt(escape.slice(1), 8);
    }
    if (/^\\x[\da-fA-F]/.test(escape)) {
      return Number.parseInt(escape.slice(2), 16);
    }
    return null;
  }

  /**
   * A string literal's text, split after each octal or hex escape another
   * character follows, `"\377b"` as the pieces `"\377"` and `"b"`: an escape
   * then ends where the next escape or the literal does (MISRA C:2012 Rule
   * 4.1). Null when every escape already does.
   */
  static terminatedPieces(literal: string): string[] | null {
    const pieces: string[] = [];
    let start = 1;
    let at = 1;
    const end = literal.length - 1;
    while (at < end) {
      if (literal[at] !== "\\") {
        at += 1;
        continue;
      }
      const escape = EscapeSequence.at(literal, at);
      at += escape.length;
      const next = literal[at];
      if (EscapeSequence.code(escape) !== null && at < end && next !== "\\") {
        pieces.push(`"${literal.slice(start, at)}"`);
        start = at;
      }
    }
    if (pieces.length === 0) return null;
    pieces.push(`"${literal.slice(start, end)}"`);
    return pieces;
  }

  /**
   * Why C rejects the escape at `from`, a backslash in `text`, or leaves
   * C requires a compiler to reject it; null for one C reads as a character
   */
  static problem(text: string, from: number): IEscapeProblem | null {
    const escape = EscapeSequence.at(text, from);
    const letter = escape.charAt(1);
    invariant(letter !== "", "the lexer gives every backslash a character");
    if (SIMPLE.has(letter)) return null;
    if (/[0-7]/.test(letter)) return EscapeSequence.octal(escape);
    if (letter === "x") return EscapeSequence.hex(escape);
    if (letter === "u" || letter === "U") {
      return EscapeSequence.universal(text, from, letter);
    }
    return {
      message: `'${escape}' is no escape C defines, and C requires a compiler to reject it`,
      help: String.raw`Write \\ for a backslash. ${HELP_ESCAPES}`,
    };
  }

  private static octal(escape: string): IEscapeProblem | null {
    const code = EscapeSequence.code(escape) ?? 0;
    if (code <= CHARACTER_MAX) return null;
    return {
      message: `'${escape}' is ${code} (octal ${escape.slice(1)}), past the ${CHARACTER_MAX} a character holds`,
      help: String.raw`Write the character's code as \0 to \377 in octal, or \x00 to \xFF in hex.`,
    };
  }

  private static hex(escape: string): IEscapeProblem | null {
    const code = EscapeSequence.code(escape);
    if (code === null) {
      return {
        message: String.raw`'\x' has no hex digit after it, which C requires`,
        help: String.raw`Write \\x for a backslash and an x, or give the escape its digits, as in \x41.`,
      };
    }
    if (code <= CHARACTER_MAX) return null;
    return {
      message: String.raw`'${escape}' is 0x${code.toString(16).toUpperCase()}, past the 0xFF a character holds: C reads every hex digit after \x as one escape`,
      help: String.raw`Write each character after the escape as an escape too, as in \x41\x62 for "Ab", or write the character itself.`,
    };
  }

  /** A `\u` or `\U` name: four or eight hex digits, naming a code point C allows */
  private static universal(
    text: string,
    from: number,
    letter: "u" | "U",
  ): IEscapeProblem | null {
    const digits = letter === "u" ? 4 : 8;
    const written =
      UNIVERSAL[letter].exec(text.slice(from))?.[0] ??
      text.slice(from, from + 2);
    if (written.length !== 2 + digits) {
      return {
        message: `'${written}' has ${written.length - 2} hex digits, but ${written.slice(0, 2)} takes ${digits}, so it is no universal character name`,
        help: String.raw`Write every digit of the code point: \u takes four, as in \u00E9, and \U eight.`,
      };
    }
    const point = Number.parseInt(written.slice(2), 16);
    const allowed =
      (point >= 0xa0 || UNIVERSAL_BELOW_A0.has(point)) &&
      (point < 0xd800 || point > 0xdfff) &&
      point <= 0x10ffff;
    if (allowed) return null;
    return {
      message: `'${written}' names a code point C forbids a universal character name: one below U+00A0 other than $, @ and \`, a surrogate from U+D800 to U+DFFF, or one past U+10FFFF`,
      help: String.raw`Write the character itself, or its code as an octal or \x hex escape.`,
    };
  }
}

export default EscapeSequence;
