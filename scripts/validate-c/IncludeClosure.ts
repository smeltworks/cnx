import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import CaughtError from "../../src/cnx/utils/CaughtError";
import IIncludeClosure from "../types/IIncludeClosure";
import ContentHash from "./ContentHash";

const FORCED_INCLUDE = "--include=";

/** Blanks between the parts of a directive, after comments are wiped to spaces. */
const GAP = String.raw`[^\S\r\n]*`;

/** An `#include` at the start of a logical line, up to the start of its operand. */
const DIRECTIVE = new RegExp(
  String.raw`^${GAP}(?:#|%:|\?\?=)${GAP}include(?:_next)?\b${GAP}`,
  "gm",
);

/** The operand that names its header, rather than a macro for one. */
const HEADER_NAME = /"([^"\n]+)"|<([^>\n]+)>/y;

/**
 * A string or character literal, which is kept, or a comment, which becomes
 * whitespace so a directive inside it is not read as one.
 */
const LITERAL_OR_COMMENT =
  /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g;

/**
 * Which files cppcheck can read for one C file, from the arguments it is run
 * with.
 *
 * It follows every `#include`, whatever `#if` it is under, and looks in the
 * including file's directory and every `-I` directory. It does not stop at the
 * first header it finds, as cppcheck does: it takes them all. So the digest
 * also changes when a header appears earlier in the search than the one that is
 * read today. Too many files here costs an analysis nobody needed; one too few
 * would hide a violation.
 */
class IncludeClosure {
  /**
   * The closure, or null when the text does not say which files are read: an
   * `#include` of a macro, a `__has_include`, or a file that cannot be read.
   *
   * @param file - the C file cppcheck analyzes, as an absolute path
   * @param args - every argument cppcheck gets
   */
  static of(file: string, args: readonly string[]): IIncludeClosure | null {
    const searchDirs = args.filter((_, index) => args[index - 1] === "-I");
    const forced = args
      .filter((arg) => arg.startsWith(FORCED_INCLUDE))
      .map((arg) => arg.slice(FORCED_INCLUDE.length));

    const files = new Set<string>();
    const record: string[] = [];
    // A Set gives each path once, and a `for` over it sees paths added below
    const candidates = new Set([file, ...forced].map((path) => resolve(path)));
    for (const path of candidates) {
      const content = IncludeClosure.read(path);
      if (content === null) return null;
      if (content === undefined) continue;
      const names = IncludeClosure.includedNames(content);
      if (names === null) return null;
      files.add(path);
      record.push(path, ContentHash.of(content));
      for (const name of names) {
        for (const dir of [dirname(path), ...searchDirs]) {
          candidates.add(resolve(dir, name));
        }
      }
    }
    return { files, digest: ContentHash.of(JSON.stringify(record)) };
  }

  /** The content, undefined when nothing is there, null when it cannot be read. */
  private static read(path: string): Buffer | undefined | null {
    try {
      return readFileSync(path);
    } catch (error: unknown) {
      const code = CaughtError.systemCodeOf(error);
      return code === "ENOENT" || code === "ENOTDIR" ? undefined : null;
    }
  }

  /** The headers a file names, or null when one is not named literally. */
  private static includedNames(content: Buffer): string[] | null {
    // Line splices first, since one may split a directive
    const text = content
      .toString("utf-8")
      .replace(/\\\r?\n/g, "")
      .replace(
        LITERAL_OR_COMMENT,
        (match: string, literal: string | undefined) => {
          if (literal !== undefined) return match;
          return match.startsWith("//")
            ? match.replace(/[^\n]/g, " ")
            : " ".repeat(match.length);
        },
      );
    if (text.includes("__has_include")) return null;
    const names: string[] = [];
    for (const directive of text.matchAll(DIRECTIVE)) {
      HEADER_NAME.lastIndex = directive.index + directive[0].length;
      const name = HEADER_NAME.exec(text);
      if (name === null) return null;
      names.push(name[1] ?? name[2]!);
    }
    return names;
  }
}

export default IncludeClosure;
