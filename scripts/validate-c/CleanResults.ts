import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import CaughtError from "../../src/cnx/utils/CaughtError";

/** Results between two writes, so that a stopped run keeps most of its work */
const WRITE_EVERY = 100;

/**
 * The files whose last analysis was clean, each with the key of that analysis.
 *
 * A file that failed is never in here. The store can only be too small: text
 * that cannot be read as a store counts as an empty one, and every file is
 * then analyzed.
 */
class CleanResults {
  private readonly path: string;
  private readonly keys: Map<string, string>;
  private unwritten = 0;

  private constructor(path: string, keys: Map<string, string>) {
    this.path = path;
    this.keys = keys;
  }

  /** The store at `path`, without the files that are not in `current`. */
  static load(path: string, current: readonly string[]): CleanResults {
    const known = new Set(current);
    return new CleanResults(
      path,
      new Map(CleanResults.read(path).filter((entry) => known.has(entry[0]))),
    );
  }

  /** A store that knows nothing, and replaces the one at `path`. */
  static empty(path: string): CleanResults {
    return new CleanResults(path, new Map());
  }

  isClean(file: string, key: string): boolean {
    return this.keys.get(file) === key;
  }

  remember(file: string, key: string): void {
    this.keys.set(file, key);
    this.unwritten += 1;
    if (this.unwritten >= WRITE_EVERY) this.write();
  }

  /**
   * Written beside the store and renamed over it, so that a reader never sees
   * half a store. Not being able to write costs the next run time and nothing
   * else, so it is said and does not fail the check.
   */
  write(): void {
    this.unwritten = 0;
    const partial = `${this.path}.${process.pid}.partial`;
    try {
      mkdirSync(dirname(this.path), { recursive: true });
      writeFileSync(partial, JSON.stringify([...this.keys]), "utf-8");
      renameSync(partial, this.path);
    } catch (error: unknown) {
      console.warn(
        `Could not write ${this.path}, so the next run analyzes more: ${CaughtError.messageOf(error)}`,
      );
    }
  }

  private static read(path: string): [string, string][] {
    try {
      const stored: unknown = JSON.parse(readFileSync(path, "utf-8"));
      return Array.isArray(stored) ? stored.filter(CleanResults.isEntry) : [];
    } catch {
      return [];
    }
  }

  private static isEntry(value: unknown): value is [string, string] {
    return (
      Array.isArray(value) &&
      value.length === 2 &&
      value.every((part) => typeof part === "string")
    );
  }
}

export default CleanResults;
