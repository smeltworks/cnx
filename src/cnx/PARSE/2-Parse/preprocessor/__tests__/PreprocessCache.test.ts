import {
  utimesSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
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

const fs = NodeFileSystem.instance;
/** 3.1's writer, as the host passes it */
const writer = Write.cacheWriter(fs, tmpdir());
const DAY = 24 * 60 * 60 * 1000;

let root: string;
let read: string;

const cachePath = (...parts: string[]): string =>
  join(root, ".cnx/cache", ...parts);
const entryFiles = (): string[] => readdirSync(cachePath("preprocess")).sort();
const entry = (stdout = "int x;") => ({
  stdout,
  stderr: "",
  error: null,
  deps: [[read, fs.stat(read).mtimeMs] as const],
  absent: [join(root, "earlier", "a.h")],
});
/** One run: what it looks up, then what it records */
const run = (lookups: string[], records: string[]): (string | null)[] => {
  const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
  const found = lookups.map((key) => (cache.lookup(key) ? key : null));
  for (const key of records) cache.record(key, entry());
  cache.flush(writer);
  return found;
};
/** Make the file at `path` one written `days` ago */
const aged = (path: string, days: number): void => {
  const then = new Date(Date.now() - days * DAY);
  utimesSync(path, then, then);
};
/** Each file of the cache with when it was written, which a run that writes nothing leaves as it is */
const filesAndTimes = (): string[] =>
  readdirSync(cachePath(), { recursive: true, encoding: "utf-8" })
    .sort()
    .map((name) => `${name} ${statSync(cachePath(name)).mtimeMs}`);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "cnx-preprocess-cache-"));
  read = join(root, "a.h");
  writeFileSync(read, "int x;\n");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("PreprocessCache keeps an entry by its age, not by how many runs wrote the cache", () => {
  // The tests start cnx more than a thousand times on one cache. When each
  // run that wrote it aged every entry, the first starts' entries were gone
  // before the last start, and a second run of the tests found none of them.
  it("keeps an entry that many later runs neither read nor wrote", () => {
    run([], ["A"]);
    for (let level = 1; level <= 40; level++) run([], [`LEVEL=${level}`]);

    expect(run(["A", "LEVEL=1", "LEVEL=40"], [])).toEqual([
      "A",
      "LEVEL=1",
      "LEVEL=40",
    ]);
    expect(entryFiles()).toHaveLength(41);
  });

  it("deletes an entry written more than 30 days ago, when a run writes one", () => {
    run([], ["OLD", "RECENT"]);
    aged(cachePath("preprocess", "OLD.json"), 31);
    aged(cachePath("preprocess", "RECENT.json"), 29);

    run([], ["NEW"]);

    expect(entryFiles()).toEqual(["NEW.json", "RECENT.json"]);
    expect(run(["OLD", "RECENT"], [])).toEqual([null, "RECENT"]);
  });

  it("deletes a part a stopped run left, once it is that old", () => {
    run([], ["A"]);
    const stopped = cachePath("preprocess", "B.json.1234.part");
    const running = cachePath("preprocess", "C.json.5678.part");
    writeFileSync(stopped, '{"version":');
    writeFileSync(running, '{"version":');
    aged(stopped, 31);

    run([], ["D"]);

    expect(entryFiles()).toEqual(["A.json", "C.json.5678.part", "D.json"]);
  });

  it("control: a run that only reads entries changes no file, old ones included", () => {
    run([], ["A", "OLD"]);
    aged(cachePath("preprocess", "OLD.json"), 31);
    const before = filesAndTimes();

    expect(run(["A", "OLD", "NEVER_WRITTEN"], [])).toEqual(["A", "OLD", null]);
    expect(filesAndTimes()).toEqual(before);
  });
});

describe("PreprocessCache keeps each run's outcome in its own file", () => {
  it("writes no file that holds more than one run's output, and no index", () => {
    const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    cache.record("A", entry("int from_a;"));
    cache.record("B", entry("int from_b;"));
    cache.flush(writer);

    // One string holding every output passed V8's longest on ESP32 Arduino
    expect(readdirSync(cachePath())).toEqual(["preprocess"]);
    expect(entryFiles()).toEqual(["A.json", "B.json"]);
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

  it("deletes the index a version before this one wrote", () => {
    Write.file(
      fs,
      cachePath("preprocess.json"),
      '{"version":"0.5.0:4"}',
      tmpdir(),
    );
    Write.file(fs, cachePath("symbols.json"), "{}", tmpdir());

    run([], ["A"]);

    expect(readdirSync(cachePath()).sort()).toEqual([
      "preprocess",
      "symbols.json",
    ]);
  });

  // A long-lived run (an editor's) holds one cache across its runs
  it("misses, in a later run of the same cache, once a file is added ahead", () => {
    const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    cache.record("A", entry("int a;"));
    cache.flush(writer);
    const written = filesAndTimes();
    expect(cache.lookup("A")?.stdout).toBe("int a;");
    cache.flush(writer);
    // Its second run wrote nothing again
    expect(filesAndTimes()).toEqual(written);
    mkdirSync(join(root, "earlier"));
    writeFileSync(join(root, "earlier", "a.h"), "int earlier;\n");

    expect(cache.lookup("A")).toBeNull();
  });

  it("reads back, before it is written, what this run recorded", () => {
    const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    cache.record("A", entry("int a;"));

    expect(cache.lookup("A")?.stdout).toBe("int a;");
    expect(existsSync(cachePath("preprocess"))).toBe(false);
  });

  it("asks to delete nothing for an entry no run wrote", () => {
    const removed: string[] = [];
    const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    expect(cache.lookup("A")).toBeNull();
    cache.record("B", entry("int b;"));
    cache.flush({ ...writer, remove: (path) => removed.push(path) });

    expect(removed).toEqual([]);
  });

  it("misses an entry whose file is gone, and keeps the others", () => {
    run([], ["A", "B"]);
    unlinkSync(cachePath("preprocess", "A.json"));

    expect(run(["A", "B"], [])).toEqual([null, "B"]);
    expect(entryFiles()).toEqual(["B.json"]);
  });

  it.each([
    ["does not parse", () => "{ not json"],
    [
      "is not an entry's shape",
      // Nothing it read has changed, and it holds no output
      () =>
        JSON.stringify({
          version: JSON.parse(
            readFileSync(cachePath("preprocess", "A.json"), "utf-8"),
          ).version,
          run: { deps: [], absent: [] },
        }),
    ],
    [
      "another version wrote",
      () => JSON.stringify({ version: "0.0.0:2", run: entry("int old;") }),
    ],
    [
      "holds a run and no version",
      () => JSON.stringify({ run: entry("int old;") }),
    ],
    ["holds no object", () => "null"],
  ])("misses an entry whose file %s, and deletes it", (_what, content) => {
    run([], ["A", "B"]);
    writeFileSync(cachePath("preprocess", "A.json"), content());

    expect(run(["A", "B"], [])).toEqual([null, "B"]);
    expect(entryFiles()).toEqual(["B.json"]);
  });

  it("writes again, in place of it, an entry it missed and recorded", () => {
    run([], ["A"]);
    writeFileSync(cachePath("preprocess", "A.json"), "{ not json");

    const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    expect(cache.lookup("A")).toBeNull();
    cache.record("A", entry("int again;"));
    cache.flush(writer);

    expect(entryFiles()).toEqual(["A.json"]);
    expect(
      new PreprocessCache(root, fs, PreprocessCache.RUNS).lookup("A")?.stdout,
    ).toBe("int again;");
  });

  it("deletes an entry this run found changed", () => {
    run([], ["A", "B"]);
    writeFileSync(read, "int changed;\n");
    utimesSync(read, new Date(), new Date(Date.now() + 5000));

    expect(run(["A"], [])).toEqual([null]);
    // B's run read the same file, and no run looked it up: it stays until one does
    expect(entryFiles()).toEqual(["B.json"]);
  });

  // A long-lived run (an editor's) holds one cache across its runs
  it("deletes an entry it found changed once, not what a later run wrote there", () => {
    run([], ["A"]);
    writeFileSync(read, "int changed;\n");
    utimesSync(read, new Date(), new Date(Date.now() + 5000));
    const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    expect(cache.lookup("A")).toBeNull();
    cache.flush(writer);
    expect(entryFiles()).toEqual([]);
    run([], ["A"]);

    cache.flush(writer);

    expect(entryFiles()).toEqual(["A.json"]);
  });

  it("forgets what this run recorded, once it finds it changed", () => {
    const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    cache.record("A", entry("int a;"));
    writeFileSync(read, "int changed;\n");
    utimesSync(read, new Date(), new Date(Date.now() + 5000));

    expect(cache.lookup("A")).toBeNull();
    cache.flush(writer);
    expect(existsSync(cachePath("preprocess"))).toBe(false);
  });
});

describe("PreprocessCache is shared by runs at once", () => {
  it("keeps what each of two runs wrote while the other ran", () => {
    const first = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    const second = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    expect(first.lookup("A")).toBeNull();
    expect(second.lookup("A")).toBeNull();
    expect(second.lookup("B")).toBeNull();
    first.record("A", entry("int a;"));
    first.flush(writer);
    second.record("B", entry("int b;"));
    second.flush(writer);

    expect(entryFiles()).toEqual(["A.json", "B.json"]);
    const third = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    expect(third.lookup("A")?.stdout).toBe("int a;");
    expect(third.lookup("B")?.stdout).toBe("int b;");
  });

  it("finds, in a run that started first, what another wrote since", () => {
    const early = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    run([], ["A"]);

    expect(early.lookup("A")?.stdout).toBe("int x;");
  });

  it("writes an entry under its own name only once it is whole", () => {
    const seen: string[] = [];
    const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
    cache.record("A", entry("int a;"));
    cache.flush({
      ...writer,
      file: (path, content) => {
        writer.file(path, content);
        // What a run reading the cache now would find
        seen.push(...entryFiles());
      },
    });

    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatch(/^A\.json\.[0-9a-f-]{36}\.part$/);
    expect(entryFiles()).toEqual(["A.json"]);
  });

  it("writes each of two runs' copies of one entry to a file of its own", () => {
    const parts: string[] = [];
    const noting: ICacheWriter = {
      ...writer,
      file: (path, content) => {
        parts.push(path);
        writer.file(path, content);
      },
    };
    for (const stdout of ["int first;", "int second;"]) {
      const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
      cache.record("A", entry(stdout));
      cache.flush(noting);
    }

    expect(new Set(parts).size).toBe(2);
    expect(entryFiles()).toEqual(["A.json"]);
    expect(
      new PreprocessCache(root, fs, PreprocessCache.RUNS).lookup("A")?.stdout,
    ).toBe("int second;");
  });

  describe("an entry that cannot be moved to its name", () => {
    const refusing: ICacheWriter = {
      ...writer,
      move: () => {
        throw new Error("EPERM: operation not permitted, rename");
      },
    };

    it("leaves the entry another run wrote there, and no part", () => {
      run([], ["A"]);
      const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
      cache.record("A", entry("int mine;"));
      cache.flush(refusing);

      expect(entryFiles()).toEqual(["A.json"]);
      expect(
        new PreprocessCache(root, fs, PreprocessCache.RUNS).lookup("A")?.stdout,
      ).toBe("int x;");
    });

    it("control: fails the run when no entry is there", () => {
      const cache = new PreprocessCache(root, fs, PreprocessCache.RUNS);
      cache.record("A", entry("int mine;"));

      expect(() => cache.flush(refusing)).toThrow("EPERM");
      expect(entryFiles()).toEqual([]);
    });
  });

  // Runs that share a cache sweep it at once
  describe("a file another run deleted first", () => {
    const withOldFile = () => {
      run([], ["A"]);
      const old = cachePath("preprocess", "OLD.json");
      writeFileSync(old, "{}");
      aged(old, 31);
      const second = new PreprocessCache(root, fs, PreprocessCache.RUNS);
      second.record("B", entry("int b;"));
      return second;
    };

    it("is gone, which is what deleting it was for", () => {
      withOldFile().flush({
        ...writer,
        remove: (path) => {
          // The other run's unlink lands between this run's listing and its own
          rmSync(path);
          throw new Error(
            `ENOENT: no such file or directory, unlink '${path}'`,
          );
        },
      });

      expect(entryFiles()).toEqual(["A.json", "B.json"]);
    });

    it("is passed over when it goes before this run asks its age", () => {
      withOldFile();
      const vanishing = Object.create(fs, {
        readdir: {
          value: (path: string): string[] => {
            const names = fs.readdir(path);
            rmSync(cachePath("preprocess", "OLD.json"));
            return names;
          },
        },
      });
      const cache = new PreprocessCache(root, vanishing, PreprocessCache.RUNS);
      cache.record("B", entry("int b;"));
      cache.flush(writer);

      expect(entryFiles()).toEqual(["A.json", "B.json"]);
    });

    it("is left alone with the rest when it is the entry this run just wrote", () => {
      withOldFile().flush({
        ...writer,
        move: (from, to) => {
          writer.move(from, to);
          // Another run found the entry changed and deleted it
          rmSync(to);
        },
      });

      expect(entryFiles()).toEqual(["A.json", "OLD.json"]);
    });

    it("control: a file that could not be deleted and is still there fails the run", () => {
      expect(() =>
        withOldFile().flush({
          ...writer,
          remove: () => {
            throw new Error("EACCES: permission denied");
          },
        }),
      ).toThrow("EACCES");
    });
  });
});
