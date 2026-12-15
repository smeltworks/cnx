import CTokenSource from "../../utils/CTokenSource";
import type ICompilationToken from "./types/ICompilationToken";

/** A line marker, which names the file the lines after it come from */
const LINE_MARKER = /^[ \t]*#[ \t]*(?:line[ \t]+)?\d+[ \t]+"((?:[^"\\]|\\.)*)"/;

/**
 * One token at a time: a directive line, a comment, a raw string (before
 * the name that is its prefix), a string or character literal, a number, a
 * name, or a punctuator. `::` and `->` are one punctuator each, since a name after one
 * is no name of its own.
 */
const TOKEN = new RegExp(
  [
    String.raw`^[ \t]*#[^\n]*`,
    String.raw`/\*[\s\S]*?\*/|//[^\n]*`,
    CTokenSource.RAW_STRING_LITERAL,
    String.raw`(?:u8|[uUL])?` + CTokenSource.STRING_LITERAL,
    String.raw`[uUL]?` + CTokenSource.CHARACTER_CONSTANT,
    CTokenSource.PP_NUMBER,
    String.raw`[A-Za-z_$][\w$]*`,
    String.raw`::|->|&&`,
    String.raw`\S`,
  ].join("|"),
  "gm",
);

/**
 * ADR-015: the tokens of a C or C++ file as its build preprocessed it, each
 * with the file its line markers say it comes from
 */
class CompilationTokens {
  /** True when `content` starts as a preprocessing run's output does: with a line marker */
  static isPreprocessed(content: string): boolean {
    return LINE_MARKER.test(content.trimStart());
  }

  /** `content`, preprocessed with line markers, as tokens; `file` until a marker names one */
  static of(content: string, file: string): ICompilationToken[] {
    const tokens: ICompilationToken[] = [];
    let current = file;
    for (const match of content.matchAll(TOKEN)) {
      const text = match[0];
      const marker = LINE_MARKER.exec(text);
      if (marker !== null) {
        current = marker[1];
        continue;
      }
      // `#pragma`, `#ident`, or a comment a run asked to keep
      if (/^\s*#|^\/[/*]/.test(text)) continue;
      tokens.push({ text, name: /^[A-Za-z_$]/.test(text), file: current });
    }
    return tokens;
  }
}

export default CompilationTokens;
