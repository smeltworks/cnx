import type IDirectiveLine from "../types/IDirectiveLine";

/** The mark an editor may write before a file's first character */
const BYTE_ORDER_MARK = "\uFEFF";

/**
 * The file `#include` names: `"x.h"` or `<x.h>`. Tokens after it are ignored,
 * as C compilers ignore them, with a warning.
 */
const INCLUDED_NAME = /^\s*(?:"([^"]+)"|<([^>]+)>)/;

/** The macro `#define` names, and a `(` against it when it is function-like */
const DEFINED_NAME = /^\s*([A-Za-z_]\w*)(\()?/;

/**
 * #2745, #1829: a C or C++ file's preprocessing directives, read by C's
 * translation phases 2 and 3 (C11 5.1.1.2): a backslash-newline joins two
 * lines, and a comment is one space. A directive is a line whose first token
 * is `#` (or its digraph `%:`), so one inside a comment, a string literal or
 * a character constant is none, and one a comment or a backslash-newline
 * carries onto later lines is still one.
 *
 * The one reading of a header's directives: discovery follows a header's
 * includes from it, and 1.2 splices a header's text where it says each
 * directive is (#2745).
 */
class DirectiveLines {
  /**
   * Each `#include` of a named file among `directives`, with the directive
   * it is: `"x.h"` or `<x.h>`. An include a macro names is `MacroIncludes`'
   * to read.
   */
  static includes(
    directives: readonly IDirectiveLine[],
  ): { path: string; isLocal: boolean; directive: IDirectiveLine }[] {
    return directives.flatMap((directive) => {
      if (directive.name !== "include") return [];
      const named = INCLUDED_NAME.exec(directive.rest);
      return named
        ? [
            {
              path: named[1] ?? named[2],
              isLocal: named[1] !== undefined,
              directive,
            },
          ]
        : [];
    });
  }

  /**
   * The macro a `#define` names, and whether it is function-like: a `(`
   * against its name. Null for any other directive.
   */
  static defined(
    directive: IDirectiveLine,
  ): { name: string; isFunctionLike: boolean } | null {
    if (directive.name !== "define") return null;
    const defined = DEFINED_NAME.exec(directive.rest);
    return defined === null
      ? null
      : { name: defined[1], isFunctionLike: defined[2] !== undefined };
  }

  /** Every directive of `text`, in order */
  static of(text: string): IDirectiveLine[] {
    const directives: IDirectiveLine[] = [];
    const cursor = { index: text.startsWith(BYTE_ORDER_MARK) ? 1 : 0, line: 1 };
    let atLineStart = true;
    while (cursor.index < text.length) {
      // A comment is one space: a line that starts with one can still be a
      // directive
      if (
        DirectiveLines._splice(text, cursor) ||
        DirectiveLines._comment(text, cursor)
      ) {
        continue;
      }
      const character = text[cursor.index];
      if (character === "\n") {
        cursor.index += 1;
        cursor.line += 1;
        atLineStart = true;
      } else if (DirectiveLines._isSpace(character)) {
        cursor.index += 1;
      } else if (
        atLineStart &&
        DirectiveLines._hashLength(text, cursor.index) > 0
      ) {
        directives.push(DirectiveLines._directive(text, cursor));
      } else if (character === '"' || character === "'") {
        DirectiveLines._literal(text, cursor);
        atLineStart = false;
      } else {
        cursor.index += 1;
        atLineStart = false;
      }
    }
    return directives;
  }

  /** The directive whose `#` is at the cursor; the cursor moves to its end */
  private static _directive(
    text: string,
    cursor: { index: number; line: number },
  ): IDirectiveLine {
    const start = cursor.index;
    const line = cursor.line;
    cursor.index += DirectiveLines._hashLength(text, start);
    let body = "";
    while (cursor.index < text.length && text[cursor.index] !== "\n") {
      if (DirectiveLines._splice(text, cursor)) continue;
      if (DirectiveLines._comment(text, cursor)) {
        body += " ";
        continue;
      }
      const character = text[cursor.index];
      if (character === '"' || character === "'") {
        const from = cursor.index;
        DirectiveLines._literal(text, cursor);
        body += DirectiveLines._unspliced(text.slice(from, cursor.index));
        continue;
      }
      body += character;
      cursor.index += 1;
    }
    const name = /^\s*([A-Za-z_]\w*)/.exec(body);
    return {
      start,
      end: cursor.index,
      line,
      name: name ? name[1] : "",
      rest: name ? body.slice(name[0].length) : body,
    };
  }

  /** How long the `#` (or `%:`) at `index` is, or 0 when there is none */
  private static _hashLength(text: string, index: number): number {
    if (text[index] === "#") return 1;
    return text.startsWith("%:", index) ? 2 : 0;
  }

  /** Skip a backslash-newline at the cursor, if there is one */
  private static _splice(
    text: string,
    cursor: { index: number; line: number },
  ): boolean {
    if (text[cursor.index] !== "\\") return false;
    const length = DirectiveLines._newlineLength(text, cursor.index + 1);
    if (length === 0) return false;
    cursor.index += 1 + length;
    cursor.line += 1;
    return true;
  }

  /** 1 for `\n`, 2 for `\r\n`, 0 for anything else */
  private static _newlineLength(text: string, index: number): number {
    if (text[index] === "\n") return 1;
    return text.startsWith("\r\n", index) ? 2 : 0;
  }

  /**
   * Skip a comment at the cursor, if there is one. A line comment stops
   * before its newline, which still ends the line.
   */
  private static _comment(
    text: string,
    cursor: { index: number; line: number },
  ): boolean {
    if (text[cursor.index] !== "/") return false;
    const next = DirectiveLines._afterSplices(text, cursor.index + 1);
    if (text[next.index] === "*") {
      cursor.line += next.lines;
      cursor.index = next.index + 1;
      DirectiveLines._blockCommentBody(text, cursor);
      return true;
    }
    if (text[next.index] === "/") {
      cursor.line += next.lines;
      cursor.index = next.index + 1;
      while (cursor.index < text.length && text[cursor.index] !== "\n") {
        if (!DirectiveLines._splice(text, cursor)) cursor.index += 1;
      }
      return true;
    }
    return false;
  }

  /** Move past a block comment's `*\/`, or to the text's end */
  private static _blockCommentBody(
    text: string,
    cursor: { index: number; line: number },
  ): void {
    while (cursor.index < text.length) {
      if (text[cursor.index] === "\n") {
        cursor.line += 1;
        cursor.index += 1;
        continue;
      }
      if (text[cursor.index] === "*") {
        const next = DirectiveLines._afterSplices(text, cursor.index + 1);
        if (text[next.index] === "/") {
          cursor.line += next.lines;
          cursor.index = next.index + 1;
          return;
        }
      }
      cursor.index += 1;
    }
  }

  /** The first index at or after `index` that no backslash-newline starts */
  private static _afterSplices(
    text: string,
    index: number,
  ): { index: number; lines: number } {
    const cursor = { index, line: 0 };
    while (DirectiveLines._splice(text, cursor));
    return { index: cursor.index, lines: cursor.line };
  }

  /**
   * Skip a string literal or character constant at the cursor. One with no
   * closing quote ends at its line's end, as C's lexer gives up on it there.
   */
  private static _literal(
    text: string,
    cursor: { index: number; line: number },
  ): void {
    const quote = text[cursor.index];
    cursor.index += 1;
    while (cursor.index < text.length && text[cursor.index] !== "\n") {
      if (DirectiveLines._splice(text, cursor)) continue;
      const character = text[cursor.index];
      cursor.index += 1;
      if (character === quote) return;
      if (character === "\\" && cursor.index < text.length) {
        if (!DirectiveLines._splice(text, cursor)) cursor.index += 1;
      }
    }
  }

  /** `text` with every backslash-newline removed */
  private static _unspliced(text: string): string {
    return text.replace(/\\\r?\n/g, "");
  }

  private static _isSpace(character: string): boolean {
    return (
      character === " " ||
      character === "\t" ||
      character === "\r" ||
      character === "\f" ||
      character === "\v"
    );
  }
}

export default DirectiveLines;
