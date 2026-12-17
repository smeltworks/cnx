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
 * only when a lookup names it; `.cnx/cache/preprocess.json`, beside
 * `symbols.json`, is the index of which generation last used each. One file
 * holding every outcome passed V8's longest string on an ESP32 Arduino
 * project, and the run failed with "Invalid string length": a single header's
 * output is up to 2 MB there, and its `absent` list up to a megabyte.
 *
 * Each run that writes the index is one generation; an entry no run read or
 * wrote in the last `KEEP` of them is dropped, so a configuration given up
 * (old defines, an old include path) does not stay forever. Dropping one
 * deletes its file: the directory holds the kept entries' files and nothing
 * else after every write.
 */

import { createHash } from "node:crypto";
import { join } from "node:path";
import IFileSystem from "../../../types/IFileSystem";
import type ICachedRun from "./types/ICachedRun";
import type ICacheKind from "./types/ICacheKind";
import type IPreprocessCacheEntry from "./types/IPreprocessCacheEntry";
import ICacheWriter from "./types/ICacheWriter";
import packageJson from "../../../../../package.json" with { type: "json" };

/** Bump when an entry's shape or meaning changes */
const FORMAT = 4;

/** How many generations an entry nothing used survives */
const KEEP = 4;

const VERSION = `${packageJson.version}:${FORMAT}`;

const ENTRY_EXTENSION = ".json";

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

  /** The index */
  private readonly path: string;
  /** Where each entry's file is */
  private readonly directory: string;
  private readonly fs: IFileSystem;
  /** The generation that last read or wrote each entry */
  private readonly used: Map<string, number>;
  /** The generation on disk; this run, if it writes, is the next one */
  private readonly written: number;
  /** The entries this run recorded, written at `flush` */
  private readonly recorded = new Map<string, E>();
  /** The entries this run found changed, which no merge brings back */
  private readonly forgotten = new Set<string>();
  private dirty: boolean;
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
    this.path = join(projectRoot, ".cnx", "cache", `${kind.name}.json`);
    this.directory = join(projectRoot, ".cnx", "cache", kind.name);
    const stored = PreprocessCache.read(this.path, fs);
    this.used = stored.used;
    this.written = stored.generation;
    // An index another version wrote is replaced, with whatever it names
    this.dirty = stored.stale;
  }

  /** The key of a run described by `parts`, which must be JSON */
  static keyOf(parts: readonly unknown[]): string {
    return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  }

  /** The run `key` names, if no file it read has changed since */
  lookup(key: string): E | null {
    const used = this.used.get(key);
    if (used === undefined) return null;
    const entry = this.recorded.get(key) ?? this.stored(key);
    if (entry !== null && this.unchanged(entry)) {
      // Kept fresh on disk only when it would otherwise start to age
      if (used < this.written) this.dirty = true;
      this.used.set(key, this.written + 1);
      return entry;
    }
    // Changed, or its file is gone or unreadable: either way a miss
    this.used.delete(key);
    this.recorded.delete(key);
    this.forgotten.add(key);
    this.dirty = true;
    return null;
  }

  /** `key` must be a `keyOf` digest: it names the entry's file */
  record(key: string, entry: E): void {
    this.forgotten.delete(key);
    this.recorded.set(key, entry);
    this.used.set(key, this.written + 1);
    this.dirty = true;
  }

  /**
   * Write the entries this run recorded, delete every other file no kept
   * entry names, and write the index, if this run changed any of them.
   *
   * The index is merged with the one on disk now, not the one this run
   * read: runs that share the cache (the fixtures of one project, an editor
   * and a build) each flush, and without the merge each deleted the entries
   * the others had written since it started.
   *
   * #1443: changed by the caller, not here. 3.1 Write owns the filesystem's
   * side effects, and 1.2 may not import a later pass; the host, which owns
   * the cache's lifetime, passes 3.1's writer in.
   */
  flush(writer: ICacheWriter): void {
    this.exists.clear();
    if (!this.dirty) return;
    const generation = this.mergeIndexOnDisk() + 1;
    const kept: Record<string, number> = {};
    for (const [key, used] of this.used) {
      // This run's uses are of the generation it writes
      const last = used === this.written + 1 ? generation : used;
      if (last > generation - KEEP) kept[key] = last;
    }
    for (const [key, entry] of this.recorded) {
      if (key in kept) writer.file(this.fileOf(key), JSON.stringify(entry));
    }
    for (const name of this.filesOnDisk()) {
      if (!(PreprocessCache.keyOfFile(name) in kept)) {
        this.remove(writer, join(this.directory, name));
      }
    }
    writer.file(
      this.path,
      JSON.stringify({ version: VERSION, generation, entries: kept }),
    );
    this.recorded.clear();
    this.dirty = false;
  }

  /**
   * Take in what runs sharing the cache recorded since this one read the
   * index, except what this run found changed; the latest generation
   */
  private mergeIndexOnDisk(): number {
    const now = PreprocessCache.read(this.path, this.fs);
    const usedHere = this.written + 1;
    for (const [key, used] of now.used) {
      if (this.forgotten.has(key)) continue;
      const mine = this.used.get(key);
      // A use by this run is the latest; else the later of the two
      if (mine === undefined || (mine !== usedHere && used > mine)) {
        this.used.set(key, used);
      }
    }
    return Math.max(this.written, now.generation);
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

  /** The entry a file names, or "" for a file that is not an entry's */
  private static keyOfFile(name: string): string {
    return name.endsWith(ENTRY_EXTENSION)
      ? name.slice(0, -ENTRY_EXTENSION.length)
      : "";
  }

  private filesOnDisk(): string[] {
    return this.fs.isDirectory(this.directory)
      ? this.fs.readdir(this.directory)
      : [];
  }

  /** The entry `key`'s file holds, or null when it is gone or unreadable */
  private stored(key: string): E | null {
    try {
      const entry: unknown = JSON.parse(this.fs.readFile(this.fileOf(key)));
      return this.isEntry(entry) ? entry : null;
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

  /**
   * The generation that last used each entry, or none: an index written by
   * another version, or one that does not parse, is re-derived, never
   * trusted, and `stale` says it is there to replace.
   */
  private static read(
    path: string,
    fs: IFileSystem,
  ): {
    used: Map<string, number>;
    generation: number;
    stale: boolean;
  } {
    const used = new Map<string, number>();
    if (!fs.exists(path)) return { used, generation: 0, stale: false };
    const none = { used, generation: 0, stale: true };
    let stored: unknown;
    try {
      stored = JSON.parse(fs.readFile(path));
    } catch {
      return none;
    }
    if (
      typeof stored !== "object" ||
      stored === null ||
      !("version" in stored) ||
      stored.version !== VERSION ||
      !("generation" in stored) ||
      typeof stored.generation !== "number" ||
      !("entries" in stored) ||
      typeof stored.entries !== "object" ||
      stored.entries === null
    ) {
      return none;
    }
    for (const [key, generation] of Object.entries(stored.entries)) {
      if (typeof generation === "number") used.set(key, generation);
    }
    return { used, generation: stored.generation, stale: false };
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
