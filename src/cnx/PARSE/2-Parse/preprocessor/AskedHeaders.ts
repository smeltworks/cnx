import { dirname, resolve } from "node:path";

import IFileSystem from "../../../types/IFileSystem";
import type IAskedHeader from "./types/IAskedHeader";

const OPERATOR = "__has_include";
/**
 * `__has_include` or `__has_include_next`, its parenthesis, and the header it
 * names outright as `<name>` or `"name"`. Neither group holds anything when
 * what follows is something else: a macro for the name.
 */
const ASK = /__has_include(?:_next)?\s*\(\s*(?:<([^>\n]+)>|"([^"\n]+)")?/g;
/** A line that defines the operator itself, as a C library does for a compiler that has none */
const DEFINES_IT = /^[ \t]*#[ \t]*define[ \t]+__has_include.*$/gm;

/**
 * The headers that files ask a compiler about with `__has_include`.
 *
 * What a run prints depends on whether each exists, and the run names none of
 * them: a header that is asked about and not there leaves no line in what the
 * run prints. So what the run read is asked again here, from its text, and a
 * kept run is true only while each place such a header would be found is as
 * it was.
 */
class AskedHeaders {
  /** By path: the mtime a file had when it was read, and what it asks */
  private readonly known = new Map<
    string,
    readonly [mtimeMs: number, asked: readonly IAskedHeader[] | null]
  >();

  constructor(private readonly fs: IFileSystem) {}

  /**
   * What `text` asks about; null when it asks without naming a header
   * outright, so that what it asks about is not known. The text is read as it
   * is written: an ask inside a comment, or in a branch the compiler skips,
   * counts as one.
   */
  static of(text: string): readonly IAskedHeader[] | null {
    if (!text.includes(OPERATOR)) return [];
    const asked: IAskedHeader[] = [];
    for (const [, angled, quoted] of text
      .replaceAll(DEFINES_IT, "")
      .matchAll(ASK)) {
      const name = angled ?? quoted;
      if (name === undefined) return null;
      asked.push({ name, quoted: quoted !== undefined });
    }
    return asked;
  }

  /**
   * Every place where a header that one of `files` asks about would be found:
   * its name under each directory of `search`, and beside the asking file when
   * it is asked for in quotes. Whether each exists is what the asks answered
   * with, whichever of them the compiler looked in; so the places are given
   * as those that are `there` now and those that are `missing`.
   *
   * Null when a file asks about a header that is not known (`of`), or cannot
   * be read. Each file is read once for each mtime it has.
   */
  places(
    files: readonly (readonly [string, number])[],
    search: readonly string[],
  ): { readonly there: string[]; readonly missing: string[] } | null {
    const places = new Set<string>();
    for (const [file, mtimeMs] of files) {
      const asked = this.askedBy(file, mtimeMs);
      if (asked === null) return null;
      for (const { name, quoted } of asked) {
        const directories = quoted ? [dirname(file), ...search] : search;
        for (const directory of directories) {
          places.add(resolve(directory, name));
        }
      }
    }
    const there: string[] = [];
    const missing: string[] = [];
    for (const place of places) {
      (this.fs.exists(place) ? there : missing).push(place);
    }
    return { there, missing };
  }

  private askedBy(
    file: string,
    mtimeMs: number,
  ): readonly IAskedHeader[] | null {
    const known = this.known.get(file);
    if (known?.[0] === mtimeMs) return known[1];
    let asked: readonly IAskedHeader[] | null = null;
    try {
      asked = AskedHeaders.of(this.fs.readFile(file));
    } catch {
      // Not known: as a file that asks about a header it does not name
    }
    this.known.set(file, [mtimeMs, asked]);
    return asked;
  }
}

export default AskedHeaders;
