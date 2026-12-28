import { resolve } from "node:path";

import CTokenSource from "../../../utils/CTokenSource";
import type IAskedHeader from "./types/IAskedHeader";

const OPERATOR = "__has_include";
const OPERATORS: ReadonlySet<string> = new Set([
  OPERATOR,
  "__has_include_next",
]);
/** A backslash that ends a line joins it to the next, before the compiler reads anything else */
const SPLICE = /\\\r?\n/g;
/**
 * A header named in brackets where the compiler reads one, taken whole: what
 * it holds begins no comment and no literal
 */
const BRACKETED_HEADER = String.raw`(?<![\w$])(?:__has_include(?:_next)?[ \t]*\(|include(?:_next)?|import|embed)[ \t]*<[^>\n]*>`;
/**
 * Every token that is read whole, a comment among them (group 2), so that a
 * comment is not read inside a literal, nor a literal inside a comment, nor a
 * name inside either. The raw string is first: its tag is group 1.
 */
const WRITTEN = CTokenSource.anyOf(
  [
    CTokenSource.RAW_STRING_LITERAL,
    BRACKETED_HEADER,
    CTokenSource.STRING_LITERAL,
    CTokenSource.CHARACTER_CONSTANT,
    `(${CTokenSource.BLOCK_COMMENT}|${CTokenSource.LINE_COMMENT})`,
    CTokenSource.PP_NUMBER,
    CTokenSource.NAME,
  ],
  "g",
);
/** The tokens of code that holds no comment; a name is group 2 */
const TOKEN = CTokenSource.anyOf(
  [
    CTokenSource.RAW_STRING_LITERAL,
    CTokenSource.STRING_LITERAL,
    CTokenSource.CHARACTER_CONSTANT,
    CTokenSource.PP_NUMBER,
    CTokenSource.NAME,
  ],
  "g",
);
/**
 * After the operator's name: its parenthesis, and the header it names
 * outright as `<name>` or `"name"`
 */
const NAMED = /[ \t]*\([ \t]*(?:<([^>\n]+)>|"([^"\n]+)")/y;
/**
 * Before the operator's name, on its line: what makes the line the words of
 * a message, defines the operator (as a C library does for a compiler that
 * has none), or only asks whether the compiler has it
 */
const ABOUT_THE_OPERATOR =
  /^[ \t]*#[ \t]*(?:(?:error|warning)(?![\w$])|(?:define|undef|ifdef|ifndef|elifdef|elifndef)[ \t]+$)|(?<![\w$])defined[ \t]*(?:\([ \t]*)?$/;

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
   * does that, and so does a macro for the operator, or its name in a
   * literal.
   *
   * The text is read as the compiler reads it where that changes what is
   * asked: lines joined by a backslash are one, a comment is a blank, and a
   * token is read whole (`CTokenSource`), so no name is read inside a longer
   * one, a literal or a comment. It is not read for which branch the compiler
   * takes: an ask in a branch it skips counts.
   */
  static of(text: string): readonly IAskedHeader[] | null {
    const joined = text.replaceAll(SPLICE, "");
    if (!joined.includes(OPERATOR)) return [];
    const code = joined.replaceAll(
      WRITTEN,
      (token: string, _tag?: string, comment?: string) =>
        comment === undefined ? token : " ",
    );
    const asked: IAskedHeader[] = [];
    let from = 0;
    for (;;) {
      TOKEN.lastIndex = from;
      const token = TOKEN.exec(code);
      if (token === null) return asked;
      const ask = AskedHeaders.askAt(code, token, TOKEN.lastIndex);
      if (ask === null) return null;
      if (ask.header !== null) asked.push(ask.header);
      from = ask.end;
    }
  }

  /**
   * What `token`, which ends at `end` in `code`, asks about, and where the
   * next token is read from: past the header, when it asks about one. Null
   * when what it asks about is not known.
   */
  private static askAt(
    code: string,
    token: RegExpExecArray,
    end: number,
  ): { readonly header: IAskedHeader | null; readonly end: number } | null {
    const name = token[2];
    if (name === undefined) {
      // A literal that holds the operator's name may be made into code
      return token[0].includes(OPERATOR) ? null : { header: null, end };
    }
    if (
      !OPERATORS.has(name) ||
      ABOUT_THE_OPERATOR.test(AskedHeaders.lineUpTo(code, token.index))
    ) {
      return { header: null, end };
    }
    NAMED.lastIndex = end;
    const named = NAMED.exec(code);
    return (
      named && {
        header: { name: named[1] ?? named[2], quoted: named[2] !== undefined },
        end: NAMED.lastIndex,
      }
    );
  }

  /**
   * True when one of a command's arguments names the operator: a macro it
   * defines asks, and no file's text holds the ask, so what the command asks
   * about is not known
   */
  static inArguments(args: readonly string[]): boolean {
    return args.some((argument) => argument.includes(OPERATOR));
  }

  /**
   * Every place where a header among `asked` would be found: its name under
   * each directory of `search`, and, when it is asked for in quotes, in each
   * directory of `beside`, the directories of the files the run read. A
   * quoted ask looks beside the file the compiler is reading when it answers
   * the ask, and for an ask a macro holds that is whichever file uses the
   * macro. Whether each exists is what the asks answered with, whichever of
   * them the compiler looked in.
   */
  static places(
    asked: readonly IAskedHeader[],
    beside: readonly string[],
    search: readonly string[],
  ): string[] {
    return asked.flatMap(({ name, quoted }) =>
      (quoted ? [...beside, ...search] : search).map((directory) =>
        resolve(directory, name),
      ),
    );
  }

  /** The line `index` is on, up to it */
  private static lineUpTo(text: string, index: number): string {
    return text.slice(text.lastIndexOf("\n", index - 1) + 1, index);
  }
}

export default AskedHeaders;
