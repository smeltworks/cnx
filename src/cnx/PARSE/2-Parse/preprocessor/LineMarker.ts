import { resolve } from "node:path";

import type ILineMarker from "./types/ILineMarker";
import type IRunReads from "./types/IRunReads";

/** A line marker, the whole line */
const MARKER =
  /^[ \t]*#[ \t]*(?:line[ \t]+)?(\d+)[ \t]+"((?:[^"\\]|\\.)*)"(.*)$/;

/** Each directive line of a run's output, a marker among them */
const DIRECTIVE = /^[ \t]*#[^\n]*/gm;

/** What a marker names that is no file: `<built-in>`, `<command-line>`, `<stdin>` */
const NO_FILE = /^<[^>]*>$/;

/**
 * The line markers of a preprocessing run's output: the one reading of
 * them, for each pass that asks which file a line came from
 */
class LineMarker {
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
    const seen = new Set<string>();
    // Each marker names the file its lines are in: entered, returned to, or the same
    let current: string | null = null;
    for (const match of output.matchAll(DIRECTIVE)) {
      const marker = LineMarker.of(match[0]);
      if (marker === null) continue;
      const file = NO_FILE.test(marker.file)
        ? null
        : resolve(directory, marker.file);
      if (file !== null && !seen.has(file)) {
        seen.add(file);
        files.push(file);
        if (current !== null && marker.flags.includes("1")) {
          includerOf.set(file, current);
        }
      }
      current = file;
    }
    return { files, includerOf };
  }
}

export default LineMarker;
