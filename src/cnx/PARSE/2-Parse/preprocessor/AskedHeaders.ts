import { dirname, resolve } from "node:path";

import type IAskedHeader from "./types/IAskedHeader";

const OPERATOR = "__has_include";
/** A backslash that ends a line joins it to the next, before the compiler reads anything else */
const SPLICE = /\\\r?\n/g;
/**
 * A comment, to its first end and no further: there is one way to read a row
 * of comments, so a text that has many in a row is read once and not in every
 * way they could be told apart
 */
const BLOCK_COMMENT = String.raw`\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\/`;
/**
 * In reading order: a comment, a string, or the operator's name
 * (`__has_include`, `__has_include_next`) as a whole word. A comment is read
 * before the name inside it, and a string before the `//` inside it.
 */
const PIECE = new RegExp(
  String.raw`(${BLOCK_COMMENT}|\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*")|(?<![A-Za-z0-9_])__has_include(?:_next)?(?![A-Za-z0-9_])`,
  "g",
);
/** What may stand between two tokens of one line: blanks, and a comment */
const BETWEEN = String.raw`(?:[ \t]|${BLOCK_COMMENT})*`;
/**
 * After the name: its parenthesis, and the header it names outright as
 * `<name>` or `"name"`. A name is taken whole, whatever it holds.
 */
const NAMED = new RegExp(
  String.raw`${BETWEEN}\(${BETWEEN}(?:<([^>\n]+)>|"([^"\n]+)")`,
  "y",
);
/**
 * Before the name, on its line: what defines the operator (as a C library
 * does for a compiler that has none), only asks whether the compiler has it,
 * or makes the line the words of a message
 */
const ABOUT_THE_OPERATOR =
  /(?:#[ \t]*(?:define|undef|ifdef|ifndef|elifdef|elifndef)[ \t]+|defined[ \t]*(?:\([ \t]*)?|^[ \t]*#[ \t]*(?:error|warning)[ \t].*)$/;

/**
 * The headers a file asks a compiler about with `__has_include`.
 *
 * What a run prints depends on whether each exists, and the run names none of
 * them: a header that is asked about and not there leaves no line in what the
 * run prints. So what the run read is asked again, from its text, and a kept
 * run is true only while each place such a header would be found is as it
 * was. This says what is asked and where; the compiler run, which reads the
 * files, looks.
 */
class AskedHeaders {
  /**
   * What `text` asks about; null when that is not known: the operator is
   * named and is not given a header outright. A macro for the header's name
   * does that, and so does a macro for the operator, or its name in a string.
   *
   * The text is read as the compiler reads it where that changes what is
   * asked: lines joined by a backslash are one, a comment between two tokens
   * is a blank, and what a comment holds is not read. It is not read for
   * which branch the compiler takes: an ask in a branch it skips counts.
   */
  static of(text: string): readonly IAskedHeader[] | null {
    const joined = text.replaceAll(SPLICE, "");
    if (!joined.includes(OPERATOR)) return [];
    const asked: IAskedHeader[] = [];
    let from = 0;
    for (;;) {
      PIECE.lastIndex = from;
      const piece = PIECE.exec(joined);
      if (piece === null) return asked;
      from = PIECE.lastIndex;
      const [, comment, string] = piece;
      if (string?.includes(OPERATOR)) return null;
      if (comment !== undefined || string !== undefined) continue;
      if (ABOUT_THE_OPERATOR.test(AskedHeaders.lineUpTo(joined, piece.index))) {
        continue;
      }
      NAMED.lastIndex = from;
      const named = NAMED.exec(joined);
      if (named === null) return null;
      asked.push({
        name: named[1] ?? named[2],
        quoted: named[2] !== undefined,
      });
      from = NAMED.lastIndex;
    }
  }

  /** The line `index` is on, up to it */
  private static lineUpTo(text: string, index: number): string {
    return text.slice(text.lastIndexOf("\n", index - 1) + 1, index);
  }

  /**
   * Every place where a header that `file` asks about would be found: its
   * name under each directory of `search`, and beside `file` when it is asked
   * for in quotes. Whether each exists is what the asks answered with,
   * whichever of them the compiler looked in.
   */
  static places(
    file: string,
    asked: readonly IAskedHeader[],
    search: readonly string[],
  ): string[] {
    return asked.flatMap(({ name, quoted }) =>
      (quoted ? [dirname(file), ...search] : search).map((directory) =>
        resolve(directory, name),
      ),
    );
  }
}

export default AskedHeaders;
