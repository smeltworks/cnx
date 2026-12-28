import { resolve } from "node:path";

import type ILineMarker from "./types/ILineMarker";
import type IRunReads from "./types/IRunReads";

/**
 * gcc/clang line marker, the whole line: `# 958 "/path/to/task.h" 2`, or
 * `#line 958 "..."`
 */
const MARKER =
  /^[ \t]*#[ \t]*(?:line[ \t]+)?(\d+)[ \t]+"((?:[^"\\]|\\.)+)"(.*)$/;

/** Each directive line of a run's output, a marker among them */
const DIRECTIVE = /^[ \t]*#[^\n]*/gm;

/**
 * The compiler's line markers in preprocessed output, which say which file
 * each line came from: the one reading of them.
 */
class LineMarkers {
  /** The marker `line` is, the whole line; null when it is none */
  static of(line: string): ILineMarker | null {
    const match = MARKER.exec(line);
    if (match === null) return null;
    const flags = match[3].trim();
    return {
      line: Number(match[1]),
      file: match[2],
      flags: flags === "" ? [] : flags.split(/[ \t]+/),
    };
  }

  /**
   * Each file a run's `output` says it read, resolved from `directory`, where
   * the run ran, and the file it entered each from
   */
  static readsOf(output: string, directory: string): IRunReads {
    const files: string[] = [];
    const includerOf = new Map<string, string>();
    const forced: string[] = [];
    const seen = new Set<string>();
    // Each marker names the file its lines are in: entered, returned to, or the same
    let current: string | null = null;
    for (const match of output.matchAll(DIRECTIVE)) {
      const marker = LineMarkers.of(match[0]);
      // Where the run ran is no file, and the lines after it are not its lines
      if (marker === null || LineMarkers._isWorkingDirectory(marker)) continue;
      const name = LineMarkers._nameOf(marker);
      const file = name.startsWith("<") ? null : resolve(directory, name);
      if (file !== null && !seen.has(file)) {
        seen.add(file);
        files.push(file);
        if (marker.flags.includes("1")) {
          LineMarkers._enteredFrom(current, file, includerOf, forced);
        }
      }
      current = file;
    }
    return { files, includerOf, forced };
  }

  /** Notes where `file` was entered from: the file `from`, or no file */
  private static _enteredFrom(
    from: string | null,
    file: string,
    includerOf: Map<string, string>,
    forced: string[],
  ): void {
    if (from === null) forced.push(file);
    else includerOf.set(file, from);
  }

  /** `content` without its markers */
  static strip(content: string): string {
    return content
      .split("\n")
      .filter((line) => LineMarkers.of(line) === null)
      .join("\n");
  }

  /**
   * #1844: the lines `content` holds from `file` itself, without the files it
   * includes -- the header's own text as a C compile meets it. Null when the
   * compile never entered `file`; "" when it entered it and kept no line.
   * Output with no marker at all is all `file`'s: nothing says otherwise.
   */
  static ownText(content: string, file: string): string | null {
    if (!content.split("\n").some((line) => LineMarkers.of(line) !== null)) {
      return content;
    }
    return LineMarkers.byFile(content).get(resolve(file)) ?? null;
  }

  /**
   * #2096: `file`'s own lines from `content`, each on the line it has in
   * `file`, so a declaration keeps its position; a line the compile dropped,
   * such as one in an inactive `#if` branch, is blank. Null when the compile
   * never entered `file`.
   */
  static ownLinesInPlace(content: string, file: string): string | null {
    const target = resolve(file);
    const lines: string[] = [];
    let inFile = false;
    let entered = false;
    let next = 0;
    for (const line of content.split("\n")) {
      const marker = LineMarkers.of(line);
      if (marker) {
        const name = LineMarkers._nameOf(marker);
        inFile = !name.startsWith("<") && resolve(name) === target;
        if (inFile) {
          entered = true;
          next = marker.line - 1;
        }
        continue;
      }
      if (!inFile) continue;
      // A line past the end leaves holes, which `join` writes as blank lines
      lines[next] = line;
      next++;
    }
    return entered ? lines.join("\n") : null;
  }

  /**
   * #1844: each file `content` entered, by resolved path, with its own lines
   * there -- "" for one entered that kept none.
   */
  static byFile(content: string): ReadonlyMap<string, string> {
    const files = new Map<string, string[]>();
    let current: string[] | null = null;
    for (const line of content.split("\n")) {
      const marker = LineMarkers.of(line);
      if (marker) {
        const name = LineMarkers._nameOf(marker);
        if (name.startsWith("<")) {
          current = null;
          continue;
        }
        const path = resolve(name);
        current = files.get(path) ?? [];
        files.set(path, current);
      } else {
        current?.push(line);
      }
    }
    return new Map([...files].map(([path, lines]) => [path, lines.join("\n")]));
  }

  /**
   * #1844: the files a compile of `file` opened from inside it -- each one
   * entered after `file` was, so not those `-imacros` read before it, nor the
   * file that included `file`, which the compile returns to after it.
   */
  static entered(content: string, file: string): ReadonlySet<string> {
    const target = resolve(file);
    const files = new Set<string>();
    let started = false;
    for (const line of content.split("\n")) {
      const marker = LineMarkers.of(line);
      if (!marker) continue;
      const name = LineMarkers._nameOf(marker);
      if (name.startsWith("<")) continue;
      const path = resolve(name);
      const enters = marker.flags.includes("1");
      if (path === target) {
        // Entered from an includer (flag 1), or `file` is the main file,
        // whose first line follows the command line's (line 0)
        started ||= enters || marker.line !== 0;
      } else if (started && enters) {
        files.add(path);
      }
    }
    return files;
  }

  /**
   * #2745: `content` without the region a marker entering `name` begins, up to
   * and with the marker that returns from it: the lines read there, and
   * those of every file entered from there.
   */
  static withoutRegion(content: string, name: string): string {
    const kept: string[] = [];
    let depth = 0;
    for (const line of content.split("\n")) {
      const marker = LineMarkers.of(line);
      const flags = marker?.flags ?? [];
      if (depth === 0) {
        if (
          marker &&
          flags.includes("1") &&
          LineMarkers._nameOf(marker) === name
        ) {
          depth = 1;
        } else {
          kept.push(line);
        }
        continue;
      }
      if (flags.includes("1")) depth++;
      if (flags.includes("2")) depth--;
    }
    return kept.join("\n");
  }

  /**
   * True for the marker GCC prints for the directory a run ran in, which is
   * that directory and two slashes. `-fworking-directory` turns that marker
   * on, and a run keeps that option of a build's command.
   */
  private static _isWorkingDirectory(marker: ILineMarker): boolean {
    return marker.file.endsWith("//");
  }

  /** The compiler escapes a backslash or quote in the name it prints */
  private static _nameOf(marker: ILineMarker): string {
    return marker.file.replaceAll(/\\(.)/g, "$1");
  }
}

export default LineMarkers;
