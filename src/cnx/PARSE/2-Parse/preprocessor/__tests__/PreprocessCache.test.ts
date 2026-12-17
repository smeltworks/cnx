import {
  utimesSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import NodeFileSystem from "../../../1-Discover/NodeFileSystem";
import PreprocessCache from "../PreprocessCache";
import Write from "../../../../WRITE/1-Write/Write";
import ICacheWriter from "../types/ICacheWriter";

describe("PreprocessCache keeps only recent configurations (#1844)", () => {
  let root: string;
  let read: string;
  const fs = NodeFileSystem.instance;
  /** 3.1's writer, as the host passes it */
  const writer: ICacheWriter = {
    file: (path, content) => Write.file(fs, path, content),
    remove: (path) => Write.remove(fs, path),
  };
  const entry = (stdout = "int x;") => ({
    stdout,
    stderr: "",
    error: null,
    deps: [[read, fs.stat(read).mtimeMs] as const],
    absent: [],
  });
  /** One run: what it looks up, then what it records */
  const run = (lookups: string[], records: string[]): (string | null)[] => {
    const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    const found = lookups.map((key) => (cache.lookup(key) ? key : null));
    for (const key of records) cache.record(key, entry());
    cache.flush(writer);
    return found;
  };
  const index = (): string =>
    readFileSync(join(root, ".cnx/cache/preprocess.json"), "utf-8");
  const stored = (): string[] => Object.keys(JSON.parse(index()).entries);
  const entryFiles = (): string[] =>
    readdirSync(join(root, ".cnx/cache/preprocess")).sort();

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "cnx-preprocess-cache-"));
    read = join(root, "a.h");
    writeFileSync(read, "int x;\n");
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("drops an entry no run used in the last 4 that wrote the cache", () => {
    for (let level = 1; level <= 6; level++) run([], [`LEVEL=${level}`]);

    expect(stored()).toEqual(["LEVEL=3", "LEVEL=4", "LEVEL=5", "LEVEL=6"]);
    // A dropped entry's file goes with it
    expect(entryFiles()).toEqual([
      "LEVEL=3.json",
      "LEVEL=4.json",
      "LEVEL=5.json",
      "LEVEL=6.json",
    ]);
  });

  it("keeps an entry a run between them read", () => {
    run([], ["A"]);
    for (let level = 1; level <= 6; level++) {
      run([], [`LEVEL=${level}`]);
      expect(run(["A"], [])).toEqual(["A"]);
    }

    expect(stored()).toContain("A");
  });

  it("control: a run that only reads fresh entries writes nothing", () => {
    run([], ["A"]);
    const before = index();

    expect(run(["A"], [])).toEqual(["A"]);
    expect(index()).toBe(before);
  });
});

describe("PreprocessCache keeps each run's outcome in its own file", () => {
  let root: string;
  let read: string;
  const fs = NodeFileSystem.instance;
  const writer: ICacheWriter = {
    file: (path, content) => Write.file(fs, path, content),
    remove: (path) => Write.remove(fs, path),
  };
  const entry = (stdout: string) => ({
    stdout,
    stderr: "",
    error: null,
    deps: [[read, fs.stat(read).mtimeMs] as const],
    absent: [join(root, "earlier", "a.h")],
  });
  const cachePath = (...parts: string[]) => join(root, ".cnx/cache", ...parts);

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "cnx-preprocess-files-"));
    read = join(root, "a.h");
    writeFileSync(read, "int x;\n");
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("writes no file that holds more than one run's output", () => {
    const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    cache.record("A", entry("int from_a;"));
    cache.record("B", entry("int from_b;"));
    cache.flush(writer);

    // One string holding every output passed V8's longest on ESP32 Arduino
    const indexText = readFileSync(cachePath("preprocess.json"), "utf-8");
    expect(indexText).not.toContain("from_a");
    expect(indexText).not.toContain("from_b");
    const a = readFileSync(cachePath("preprocess", "A.json"), "utf-8");
    const b = readFileSync(cachePath("preprocess", "B.json"), "utf-8");
    expect(a).toContain("from_a");
    expect(a).not.toContain("from_b");
    expect(b).toContain("from_b");
    expect(b).not.toContain("from_a");

    const warm = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    expect(warm.lookup("A")?.stdout).toBe("int from_a;");
    expect(warm.lookup("B")?.stdout).toBe("int from_b;");
  });

  // A long-lived run (an editor's) holds one cache across its runs
  it("misses, in a later run of the same cache, once a file is added ahead", () => {
    const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    cache.record("A", entry("int a;"));
    cache.flush(writer);
    expect(cache.lookup("A")?.stdout).toBe("int a;");
    cache.flush(writer);
    mkdirSync(join(root, "earlier"));
    writeFileSync(join(root, "earlier", "a.h"), "int earlier;\n");

    expect(cache.lookup("A")).toBeNull();
  });

  it("misses an entry whose file is gone, and forgets it", () => {
    const first = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    first.record("A", entry("int a;"));
    first.record("B", entry("int b;"));
    first.flush(writer);
    unlinkSync(cachePath("preprocess", "A.json"));

    const second = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    expect(second.lookup("A")).toBeNull();
    expect(second.lookup("B")?.stdout).toBe("int b;");
    second.flush(writer);

    expect(
      Object.keys(
        JSON.parse(readFileSync(cachePath("preprocess.json"), "utf-8")).entries,
      ),
    ).toEqual(["B"]);
  });

  it("misses an entry whose file does not parse, and deletes it", () => {
    const first = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    first.record("A", entry("int a;"));
    first.flush(writer);
    writeFileSync(cachePath("preprocess", "A.json"), "{ not json");

    const second = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    expect(second.lookup("A")).toBeNull();
    second.flush(writer);

    expect(existsSync(cachePath("preprocess", "A.json"))).toBe(false);
  });

  it("misses an entry whose file is not an entry's shape", () => {
    const first = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    first.record("A", entry("int a;"));
    first.flush(writer);
    // Nothing it read has changed, and it holds no output
    writeFileSync(
      cachePath("preprocess", "A.json"),
      JSON.stringify({ deps: [], absent: [] }),
    );

    expect(
      new PreprocessCache(root, fs, PreprocessCache.RUNS).lookup("A"),
    ).toBeNull();
  });

  it("deletes a file no kept entry names", () => {
    const first = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    first.record("A", entry("int a;"));
    first.flush(writer);
    // Left by a run that wrote entries and stopped before its index
    writeFileSync(cachePath("preprocess", "orphan.json"), "{}");

    const second = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    second.record("B", entry("int b;"));
    second.flush(writer);

    expect(readdirSync(cachePath("preprocess")).sort()).toEqual([
      "A.json",
      "B.json",
    ]);
  });

  it("keeps what a run that shares the cache wrote while this one ran", () => {
    // Both start from the same index, as two fixtures of one project do
    const first = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    const second = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    first.record("A", entry("int a;"));
    first.flush(writer);
    second.record("B", entry("int b;"));
    second.flush(writer);

    expect(readdirSync(cachePath("preprocess")).sort()).toEqual([
      "A.json",
      "B.json",
    ]);
    const third = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    expect(third.lookup("A")?.stdout).toBe("int a;");
    expect(third.lookup("B")?.stdout).toBe("int b;");
  });

  it("writes a later generation than any run that flushed while it ran", () => {
    const slow = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    for (const key of ["A", "B", "C"]) {
      const quick = new PreprocessCache(root, fs, PreprocessCache.RUNS);
      quick.record(key, entry(`int ${key};`));
      quick.flush(writer);
    }
    const generationOf = () =>
      JSON.parse(readFileSync(cachePath("preprocess.json"), "utf-8"))
        .generation;
    const before = generationOf();
    slow.record("D", entry("int d;"));
    slow.flush(writer);

    expect(generationOf()).toBeGreaterThan(before);
  });

  it("counts a long run's use in the generation it writes", () => {
    const slow = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    slow.record("D", entry("int d;"));
    for (const key of ["A", "B", "C", "E"]) {
      const quick = new PreprocessCache(root, fs, PreprocessCache.RUNS);
      quick.record(key, entry(`int ${key};`));
      quick.flush(writer);
    }
    slow.flush(writer);
    // One more run that does not use D: D was used one generation ago
    const next = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    next.record("F", entry("int f;"));
    next.flush(writer);

    expect(
      new PreprocessCache(root, fs, PreprocessCache.RUNS).lookup("D")?.stdout,
    ).toBe("int d;");
  });

  it("keeps the later use of an entry another run used meanwhile", () => {
    const first = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    first.record("K", entry("int k;"));
    first.flush(writer);
    const slow = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    for (const key of ["A", "B", "C"]) {
      const quick = new PreprocessCache(root, fs, PreprocessCache.RUNS);
      expect(quick.lookup("K")?.stdout).toBe("int k;");
      quick.record(key, entry(`int ${key};`));
      quick.flush(writer);
    }
    const index = () =>
      JSON.parse(readFileSync(cachePath("preprocess.json"), "utf-8"));
    const latest = index().entries.K;
    slow.record("D", entry("int d;"));
    slow.flush(writer);

    expect(index().entries.K).toBe(latest);
  });

  it("writes its own use as the latest, whatever others wrote", () => {
    const first = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    first.record("K", entry("int k;"));
    first.flush(writer);
    const slow = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    expect(slow.lookup("K")?.stdout).toBe("int k;");
    for (const key of ["A", "B", "C"]) {
      const quick = new PreprocessCache(root, fs, PreprocessCache.RUNS);
      expect(quick.lookup("K")?.stdout).toBe("int k;");
      quick.record(key, entry(`int ${key};`));
      quick.flush(writer);
    }
    slow.record("D", entry("int d;"));
    slow.flush(writer);

    const index = JSON.parse(
      readFileSync(cachePath("preprocess.json"), "utf-8"),
    );
    expect(index.entries.K).toBe(index.generation);
  });

  it("does not bring back an entry this run found changed", () => {
    const first = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    first.record("A", entry("int a;"));
    first.flush(writer);
    writeFileSync(read, "int changed;\n");
    utimesSync(read, new Date(), new Date(Date.now() + 5000));

    const second = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    expect(second.lookup("A")).toBeNull();
    second.flush(writer);

    expect(readdirSync(cachePath("preprocess"))).toEqual([]);
    expect(
      JSON.parse(readFileSync(cachePath("preprocess.json"), "utf-8")).entries,
    ).toEqual({});
  });

  // Runs that share a cache sweep it concurrently: the test harness runs
  // many fixtures in one project, and each deleted the others' files
  describe("a file another run deleted first", () => {
    const withOrphan = () => {
      const first = new PreprocessCache(root, fs, PreprocessCache.RUNS);
      first.record("A", entry("int a;"));
      first.flush(writer);
      writeFileSync(cachePath("preprocess", "orphan.json"), "{}");
      const second = new PreprocessCache(root, fs, PreprocessCache.RUNS);
      second.record("B", entry("int b;"));
      return second;
    };

    it("is gone, which is what deleting it was for", () => {
      const second = withOrphan();
      second.flush({
        file: writer.file,
        remove: (path) => {
          // The other run's unlink lands between this run's listing and its own
          rmSync(path);
          throw new Error(
            `ENOENT: no such file or directory, unlink '${path}'`,
          );
        },
      });

      expect(readdirSync(cachePath("preprocess")).sort()).toEqual([
        "A.json",
        "B.json",
      ]);
    });

    it("control: a file that could not be deleted and is still there fails the run", () => {
      const second = withOrphan();
      expect(() =>
        second.flush({
          file: writer.file,
          remove: () => {
            throw new Error("EACCES: permission denied");
          },
        }),
      ).toThrow("EACCES");
    });
  });

  it("replaces an index another version wrote, with every entry in it", () => {
    Write.file(
      fs,
      cachePath("preprocess.json"),
      JSON.stringify({
        version: "0.0.0:2",
        generation: 1,
        entries: { A: { ...entry("int old;"), used: 1 } },
      }),
    );

    const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    expect(cache.lookup("A")).toBeNull();
    cache.flush(writer);

    const indexText = readFileSync(cachePath("preprocess.json"), "utf-8");
    expect(indexText).not.toContain("int old;");
    expect(JSON.parse(indexText).entries).toEqual({});
  });
});
