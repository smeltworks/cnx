/**
 * PreprocessCache
 *
 * #1844: the outcome of each preprocessor run, so a warm run starts none. A
 * run is keyed by everything on its command line -- the toolchain, defines,
 * include path, `-imacros` predecessors -- and, for a string, its text (a
 * #985 unit's directives). Each entry is valid while every file the compiler
 * read (its `-M` dependency list) keeps the mtime it had: a header's
 * preprocessed text inlines what it includes, so its own mtime is not enough.
 * The dependency list names only the files found, so each entry also names
 * where a file added would be found ahead of one of those, earlier on the
 * search path; none of those may exist yet.
 *
 * Each run's outcome is its own file, `.cnx/cache/preprocess/<key>.json`, read
 * only when a lookup names it. One file holding every outcome passed V8's
 * longest string on an ESP32 Arduino project, and the run failed with
 * "Invalid string length": a single header's output is up to 2 MB there, and
 * its `absent` list up to a megabyte.
 *
 * Those files are all the cache is: no index lists them. Runs share the cache
 * (the tests start cnx more than a thousand times, many at once; an editor
 * and a build), and with no file that all of them write, none undoes what
 * another wrote, and how many runs there are ages no entry. A run writes an
 * entry whole, under its own name only once it is complete, and reads the
 * others' as it finds them.
 *
 * An entry is kept for `KEEP_MILLISECONDS` from when it was written, so a
 * configuration given up (old defines, an old include path) does not stay
 * forever, and one in use is run again once in that time. A run that writes
 * an entry deletes each file in the directory older than that, a part a
 * stopped run left included.
 */

import { createHash, randomUUID } from "node:crypto";
import { join } from "node:path";
import IFileSystem from "../../../types/IFileSystem";
import type ICachedRun from "./types/ICachedRun";
import type ICacheKind from "./types/ICacheKind";
import type IPreprocessCacheEntry from "./types/IPreprocessCacheEntry";
import ICacheWriter from "./types/ICacheWriter";
import packageJson from "../../../../../package.json" with { type: "json" };

/** Bump when an entry's shape or meaning changes */
const FORMAT = 4;

/** How long an entry is kept from when it was written: 30 days */
const KEEP_MILLISECONDS = 30 * 24 * 60 * 60 * 1000;

const VERSION = `${packageJson.version}:${FORMAT}`;

const ENTRY_EXTENSION = ".json";

/** What a file being written is named with, until it is whole */
const PART_EXTENSION = ".part";

class PreprocessCache<E extends ICachedRun> {
  /** A header's or a string's run: what the compiler printed */
  static readonly RUNS: ICacheKind<IPreprocessCacheEntry> = {
    name: "preprocess",
    holds: (entry): entry is IPreprocessCacheEntry =>
      "stdout" in entry &&
      typeof entry.stdout === "string" &&
      "stderr" in entry &&
      typeof entry.stderr === "string" &&
      "error" in entry &&
      (entry.error === null || typeof entry.error === "string"),
  };

  /** The index a version before this one wrote, which nothing reads */
  private readonly formerIndex: string;
  /** Where each entry's file is */
  private readonly directory: string;
  private readonly fs: IFileSystem;
  /** The entries this run recorded, written at `flush` */
  private readonly recorded = new Map<string, E>();
  /** The entries this run found changed or unreadable, deleted at `flush` */
  private readonly forgotten = new Set<string>();
  /**
   * Whether each `absent` path exists, asked once a run: `flush` ends the
   * run, and a long-lived host's next run asks again
   */
  private readonly exists = new Map<string, boolean>();

  constructor(
    projectRoot: string,
    fs: IFileSystem,
    private readonly kind: ICacheKind<E>,
  ) {
    this.fs = fs;
    this.formerIndex = join(projectRoot, ".cnx", "cache", `${kind.name}.json`);
    this.directory = join(projectRoot, ".cnx", "cache", kind.name);
  }

  /** The key of a run described by `parts`, which must be JSON */
  static keyOf(parts: readonly unknown[]): string {
    return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  }

  /** The run `key` names, if no file it read has changed since */
  lookup(key: string): E | null {
    const entry = this.recorded.get(key) ?? this.stored(key);
    if (entry === undefined) return null;
    if (entry !== null && this.unchanged(entry)) return entry;
    // Changed, or its file is unreadable: a miss, and the file goes
    this.recorded.delete(key);
    this.forgotten.add(key);
    return null;
  }

  /** `key` must be a `keyOf` digest: it names the entry's file */
  record(key: string, entry: E): void {
    this.forgotten.delete(key);
    this.recorded.set(key, entry);
  }

  /**
   * Delete the entries this run found changed, write the ones it recorded,
   * and, if it wrote one, delete each file older than an entry is kept. A
   * run that only read entries changes no file.
   *
   * #1443: changed by the caller, not here. 3.1 Write owns the filesystem's
   * side effects, and 1.2 may not import a later pass; the host, which owns
   * the cache's lifetime, passes 3.1's writer in.
   */
  flush(writer: ICacheWriter): void {
    this.exists.clear();
    for (const key of this.forgotten) this.remove(writer, this.fileOf(key));
    this.forgotten.clear();
    let written: string | null = null;
    for (const [key, entry] of this.recorded) {
      written = this.write(writer, key, entry);
    }
    this.recorded.clear();
    if (written !== null) this.sweep(writer, written);
  }

  /**
   * Write `key`'s entry under a name of this run's own, then move it to the
   * entry's: a run reading the cache meanwhile finds the entry whole or not
   * at all, and two runs writing one entry never write one file. A move that
   * fails leaves the run to fail only when no entry is there: where a system
   * refuses to replace a file another run holds open, that run's entry stays.
   */
  private write(writer: ICacheWriter, key: string, entry: E): string {
    const path = this.fileOf(key);
    const part = `${path}.${randomUUID()}${PART_EXTENSION}`;
    writer.file(part, JSON.stringify({ version: VERSION, run: entry }));
    try {
      writer.move(part, path);
    } catch (error) {
      this.remove(writer, part);
      if (!this.fs.exists(path)) throw error;
    }
    return path;
  }

  /**
   * Delete each file older than an entry is kept, and the index a version
   * before this one wrote. Age is counted from `written`, a file this run
   * wrote just now: both times are the filesystem's own, whatever this
   * machine's clock says.
   */
  private sweep(writer: ICacheWriter, written: string): void {
    const now = this.modified(written);
    if (now === null) return;
    for (const name of this.fs.readdir(this.directory)) {
      const path = join(this.directory, name);
      const modified = this.modified(path);
      if (modified !== null && now - modified > KEEP_MILLISECONDS) {
        this.remove(writer, path);
      }
    }
    if (this.fs.exists(this.formerIndex)) {
      this.remove(writer, this.formerIndex);
    }
  }

  /** When `path` was last written, or null when another run deleted it */
  private modified(path: string): number | null {
    try {
      return this.fs.stat(path).mtimeMs;
    } catch {
      return null;
    }
  }

  /**
   * Delete `path`, which another run sharing this cache may have deleted
   * first: a removal that fails leaves the run to fail only when the file is
   * still there
   */
  private remove(writer: ICacheWriter, path: string): void {
    try {
      writer.remove(path);
    } catch (error) {
      if (this.fs.exists(path)) throw error;
    }
  }

  private fileOf(key: string): string {
    return join(this.directory, `${key}${ENTRY_EXTENSION}`);
  }

  /**
   * The entry `key`'s file holds: undefined when there is no file, null when
   * it is unreadable, not an entry's shape or another version's
   */
  private stored(key: string): E | null | undefined {
    const path = this.fileOf(key);
    if (!this.fs.exists(path)) return undefined;
    try {
      const stored: unknown = JSON.parse(this.fs.readFile(path));
      if (
        typeof stored !== "object" ||
        stored === null ||
        !("version" in stored) ||
        stored.version !== VERSION ||
        !("run" in stored)
      ) {
        return null;
      }
      return this.isEntry(stored.run) ? stored.run : null;
    } catch {
      return null;
    }
  }

  private unchanged(entry: ICachedRun): boolean {
    try {
      return (
        entry.deps.every(
          ([path, mtimeMs]) => this.fs.stat(path).mtimeMs === mtimeMs,
        ) && entry.absent.every((path) => !this.existsNow(path))
      );
    } catch {
      return false; // a file it read is gone
    }
  }

  private existsNow(path: string): boolean {
    let found = this.exists.get(path);
    if (found === undefined) {
      found = this.fs.exists(path);
      this.exists.set(path, found);
    }
    return found;
  }

  private isEntry(value: unknown): value is E {
    return PreprocessCache.isRun(value) && this.kind.holds(value);
  }

  /** True for what any entry holds: the files its run read, and where one added would be found first */
  private static isRun(value: unknown): value is ICachedRun {
    if (typeof value !== "object" || value === null) return false;
    const deps: unknown = "deps" in value ? value.deps : null;
    const absent: unknown = "absent" in value ? value.absent : null;
    return (
      Array.isArray(deps) &&
      deps.every(
        (dep: unknown) =>
          Array.isArray(dep) &&
          dep.length === 2 &&
          typeof dep[0] === "string" &&
          typeof dep[1] === "number",
      ) &&
      Array.isArray(absent) &&
      absent.every((path: unknown) => typeof path === "string")
    );
  }
}

export default PreprocessCache;
