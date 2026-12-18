import { dirname, isAbsolute, resolve } from "node:path";

import STDIN_MARKER from "./STDIN_MARKER";
import type IDirectiveLine from "../../../types/IDirectiveLine";
import type IHeaderDirectives from "../../1-Discover/types/IHeaderDirectives";
import type IHeaderIncludeSite from "../../1-Discover/types/IHeaderIncludeSite";
import type IWrittenHeaders from "../../1-Discover/types/IWrittenHeaders";
import DirectiveLines from "../../../utils/DirectiveLines";
import IncludeDirectiveText from "../../../utils/IncludeDirectiveText";
import invariant from "../../../utils/invariant";

/** The name the region `-imacros` files are read in goes by */
const MACRO_REGION = "<cnx-imacros>";

/** The mark an editor may write before a file's first character */
const BYTE_ORDER_MARK = "﻿";

/** The directives that end a group, after which a skipped group resumes */
const GROUP_ENDS = new Set(["else", "elif", "elifdef", "elifndef", "endif"]);

/** A header the run's compile is handed as text, by resolved path */
interface IIncluder {
  readonly text: string;
  readonly directives: IHeaderDirectives;
  /** The macro that stands in for its `#pragma once`, if it says one */
  readonly onceGuard: string;
}

/** ADR-063 forbids `__` in a cnx name, so no cnx name is a guard's */
const ONCE_GUARD_PREFIX = "__CNX_ONCE_";

/**
 * #2745: the text a compiler reads in place of each header that includes one
 * the run writes. Such a header holds whatever an earlier run left at its
 * path, or nothing, and the run decides what it will hold: so a compile must
 * never open one. Each header whose includes reach one (1.1's `includers`)
 * is handed to the compiler as its own text between line markers, as the
 * compiler would have read it, with every include of a header the run writes
 * left out. A compile then reads such a header the same way whether the run
 * has written its outputs before or not, and whatever they held.
 *
 * Every line keeps its number: an include is replaced on its own lines, and
 * a marker says where the text resumes. A compiler ignores a marker in a
 * group it skips, so a text that inlines a header says again where it is
 * after each directive that ends a group.
 */
class WrittenHeaderText {
  private constructor(
    private readonly written: ReadonlySet<string>,
    private readonly includers: ReadonlyMap<string, IIncluder>,
  ) {}

  /**
   * The one name a header has in these facts, however a path spells it: its
   * absolute path, as 1.1 records the file an include reaches. The blanking
   * here and `WrittenHeaderMacroUse`'s warning about it compare by it alone
   * (review of #2745).
   */
  static fileOf(path: string): string {
    return resolve(path);
  }

  /** The run's headers, from 1.1's facts and texts */
  static of(
    written: IWrittenHeaders,
    texts: ReadonlyMap<string, string>,
  ): WrittenHeaderText {
    const includers = new Map<string, IIncluder>();
    for (const [path, directives] of written.includers) {
      const text = texts.get(path);
      invariant(
        text !== undefined,
        `1.1 reads the text of every header it resolves (missing ${path})`,
      );
      includers.set(WrittenHeaderText.fileOf(path), {
        text,
        directives,
        onceGuard: `${ONCE_GUARD_PREFIX}${includers.size}`,
      });
    }
    return new WrittenHeaderText(
      new Set(written.paths.map((path) => WrittenHeaderText.fileOf(path))),
      includers,
    );
  }

  /** Whether the run hands the compiler `path` as text */
  isIncluder(path: string): boolean {
    return this.includers.has(WrittenHeaderText.fileOf(path));
  }

  /** Whether the run writes `path` */
  isWritten(path: string): boolean {
    return this.written.has(WrittenHeaderText.fileOf(path));
  }

  /**
   * `text`, a translation unit, as the run's compile reads it; null when
   * nothing in it changes.
   *
   * @param targets - The file each of the unit's includes resolved to in
   *   1.1, by the directive's text (`IncludeDirectiveText.join`). An
   *   absolute include names its own.
   */
  unit(
    text: string,
    targets: ReadonlyMap<string, string | null> | undefined,
  ): string | null {
    const directives = DirectiveLines.of(text);
    const sites = DirectiveLines.includes(directives).map(
      (include): IHeaderIncludeSite => ({
        ...include,
        target: isAbsolute(include.path)
          ? include.path
          : (targets?.get(IncludeDirectiveText.join(include)) ?? null),
      }),
    );
    const edits = this._edits(text, STDIN_MARKER, directives, sites, null, []);
    return edits === null ? null : WrittenHeaderText._applied(text, edits);
  }

  /**
   * The text a compile reads first in place of `-imacros` of `paths`, in
   * order: each file the run hands as text inlined, and every other one
   * included, between markers that name `MACRO_REGION`, so a caller can cut
   * the region's output away as `-imacros` would. Null when no file is one
   * the run hands as text, so `-imacros` reads them all.
   */
  macroRegion(paths: readonly string[]): string | null {
    if (!paths.some((path) => this.isIncluder(path))) return null;
    const text = paths.map((path) => `#include "${resolve(path)}"\n`).join("");
    const directives = DirectiveLines.of(text);
    const sites = DirectiveLines.includes(directives).map(
      (include): IHeaderIncludeSite => ({ ...include, target: include.path }),
    );
    const edits = this._edits(text, MACRO_REGION, directives, sites, null, []);
    return (
      `# 1 "${MACRO_REGION}" 1\n` +
      (edits === null ? text : WrittenHeaderText._applied(text, edits)) +
      `# 1 "${STDIN_MARKER}" 2\n`
    );
  }

  /** The name of the region `macroRegion` writes */
  static readonly MACRO_REGION = MACRO_REGION;

  /**
   * Whether `line` is a guard's `#define`, which `unit` writes: read from
   * the prefix it names the guard with, so the two cannot drift apart
   * (review of #2745)
   */
  static isOnceGuard(line: string): boolean {
    const [directive] = DirectiveLines.of(line);
    if (directive === undefined) return false;
    const name = DirectiveLines.defined(directive)?.name;
    return (
      name !== undefined &&
      directive.rest.trim() === name &&
      name.startsWith(ONCE_GUARD_PREFIX) &&
      /^\d+$/.test(name.slice(ONCE_GUARD_PREFIX.length))
    );
  }

  /**
   * Each edit `text` needs, by position, or null when it needs none.
   *
   * @param file - The name `text` goes by in a marker
   * @param ownDirectory - The directory a quoted include in `text` is found
   *   in first; null for a unit, whose compile searches none of its own
   * @param inside - The headers being inlined around `text`
   */
  private _edits(
    text: string,
    file: string,
    directives: readonly IDirectiveLine[],
    sites: readonly IHeaderIncludeSite[],
    ownDirectory: string | null,
    inside: readonly string[],
  ): Map<number, { end: number; text: string }> | null {
    const edits = new Map<number, { end: number; text: string }>();
    let inlines = false;
    for (const site of sites) {
      const edit = this._editOf(text, file, site, ownDirectory, inside);
      if (edit === null) continue;
      edits.set(site.directive.start, {
        end: site.directive.end,
        text: edit.text,
      });
      inlines ||= edit.inlines;
    }
    if (inlines) {
      for (const directive of directives) {
        if (!GROUP_ENDS.has(directive.name)) continue;
        const next = WrittenHeaderText._lastLine(text, directive) + 1;
        edits.set(directive.end, {
          end: directive.end,
          text: `\n${WrittenHeaderText._marker(next, file)}`,
        });
      }
    }
    return edits.size === 0 ? null : edits;
  }

  /** What replaces one include, or null when it stays as written */
  private _editOf(
    text: string,
    file: string,
    site: IHeaderIncludeSite,
    ownDirectory: string | null,
    inside: readonly string[],
  ): { text: string; inlines: boolean } | null {
    const kept = WrittenHeaderText._blank(text, site.directive);
    if (site.target === null) return null;
    // 1.1 names it absolute (`fileOf`)
    const target = site.target;
    if (this.written.has(target) || inside.includes(target)) {
      // A cycle stops where the header's guard would stop it
      return { text: kept, inlines: false };
    }
    const includer = this.includers.get(target);
    if (includer !== undefined) {
      return {
        text: this._block(text, file, site.directive, target, includer, inside),
        inlines: true,
      };
    }
    // Text read from a marker is not in its file's directory: a quoted
    // include the compiler would find there is named by its path
    if (
      ownDirectory !== null &&
      site.isLocal &&
      !target.includes('"') &&
      resolve(ownDirectory, site.path) === target
    ) {
      return { text: `#include "${target}"${kept}`, inlines: false };
    }
    return null;
  }

  /**
   * `includer`'s text between markers, in place of `directive`, an include
   * of it. One that says `#pragma once` is read once, as the pragma would
   * have it: the pragma defines its guard, and the guard is asked outside
   * the markers, so a skipped copy leaves no marker to resume after.
   */
  private _block(
    text: string,
    file: string,
    directive: IDirectiveLine,
    path: string,
    includer: IIncluder,
    inside: readonly string[],
  ): string {
    const own = this._edits(
      includer.text,
      path,
      includer.directives.directives,
      includer.directives.includes,
      dirname(path),
      [...inside, path],
    );
    const once = includer.directives.directives.filter(
      (candidate) =>
        candidate.name === "pragma" && candidate.rest.trim() === "once",
    );
    const edits = own ?? new Map<number, { end: number; text: string }>();
    for (const pragma of once) {
      edits.set(pragma.start, {
        end: pragma.end,
        text: `#define ${includer.onceGuard}`,
      });
    }
    const inlined = WrittenHeaderText._ended(
      WrittenHeaderText._applied(includer.text, edits),
    );
    const last = WrittenHeaderText._lastLine(text, directive);
    const entered = `${WrittenHeaderText._marker(1, path)} 1\n${inlined}`;
    if (once.length === 0) {
      return `${entered}${WrittenHeaderText._marker(last + 1, file)} 2`;
    }
    return (
      `#ifndef ${includer.onceGuard}\n` +
      entered +
      `${WrittenHeaderText._marker(last, file)} 2\n` +
      "#endif\n" +
      WrittenHeaderText._marker(last + 1, file)
    );
  }

  /** `text` with each edit made, from the end so no position moves */
  private static _applied(
    text: string,
    edits: ReadonlyMap<number, { end: number; text: string }>,
  ): string {
    let result = text;
    for (const start of [...edits.keys()].sort((a, b) => b - a)) {
      const edit = edits.get(start)!;
      result = result.slice(0, start) + edit.text + result.slice(edit.end);
    }
    return result.startsWith(BYTE_ORDER_MARK) ? result.slice(1) : result;
  }

  /** The newlines a directive spans, so a blanked one keeps its lines */
  private static _blank(text: string, directive: IDirectiveLine): string {
    return "\n".repeat(
      [...text.slice(directive.start, directive.end)].filter(
        (character) => character === "\n",
      ).length,
    );
  }

  /** The last line a directive is on */
  private static _lastLine(text: string, directive: IDirectiveLine): number {
    return directive.line + WrittenHeaderText._blank(text, directive).length;
  }

  /** A marker saying the next line is `line` of `file` */
  private static _marker(line: number, file: string): string {
    return `# ${line} "${file.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
  }

  /** `text`, ending in a newline */
  private static _ended(text: string): string {
    return text === "" || text.endsWith("\n") ? text : `${text}\n`;
  }
}

export default WrittenHeaderText;
