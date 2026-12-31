import {
  chmodSync,
  existsSync,
  mkdtempSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NodeFileSystem from "../../../1-Discover/NodeFileSystem";
import CompilerProcess from "../CompilerProcess";
import PreprocessCache from "../PreprocessCache";
import type Preprocessor from "../Preprocessor";
import type IPreprocessCacheEntry from "../types/IPreprocessCacheEntry";
import type IToolchain from "../types/IToolchain";
import Write from "../../../../WRITE/1-Write/Write";
import testPreprocessor from "./testPreprocessor";
import TestToolchain from "./testToolchain";

const available = testPreprocessor().isAvailable();
const arm = TestToolchain.find(
  "arm-none-eabi-gcc",
  NodeFileSystem.instance,
).toolchain;

/**
 * A cached run needs the files it read, each with the mtime it had before it
 * was read. One start gives the output and the files, and its output is kept
 * when this preprocessor listed each file, before the start began, with the
 * mtime it has now.
 */
describe.skipIf(!available)("a cached run of the preprocessor", () => {
  const fs = NodeFileSystem.instance;
  const writer = Write.cacheWriter(fs, tmpdir());
  let dir: string;
  let shared: string;
  let cache: PreprocessCache<IPreprocessCacheEntry>;
  let preprocessor: Preprocessor;
  /** The arguments of each start of the compiler that preprocesses */
  let starts: (readonly string[])[];
  /** Each directory a run made for files of its own */
  let made: string[];
  /**
   * Called when a start that passed is over, before the preprocessor is given
   * its output: `nth` counts the starts since `starts` was last emptied
   */
  let over: (nth: number) => void | Promise<void>;

  const text = (more: string): string => `#include "shared.h"\n${more}\n`;
  /** A new string each time, so each run has a key of its own */
  const read = (
    more: string,
    from: Preprocessor = preprocessor,
  ): ReturnType<Preprocessor["preprocessString"]> =>
    from.preprocessString(text(more), "cnx-include.h", {
      includePaths: [dir],
    });
  /** Save `path` with `content`, later than any time it had */
  const save = (path: string, content: string, seconds: number): void => {
    writeFileSync(path, content);
    const later = new Date(Date.now() + seconds * 1000);
    utimesSync(path, later, later);
  };
  const lists = (args: readonly string[]): boolean => args.includes("-MD");

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-one-start-"));
    shared = join(dir, "shared.h");
    writeFileSync(shared, "int shared_first;\n");
    cache = new PreprocessCache(dir, fs, PreprocessCache.RUNS);
    preprocessor = testPreprocessor(fs, undefined, cache);
    starts = [];
    made = [];
    over = () => {};
    const run = CompilerProcess.run.bind(CompilerProcess);
    vi.spyOn(CompilerProcess, "run").mockImplementation(async (...call) => {
      if (!call[1].includes("-E")) return run(...call);
      starts.push(call[1]);
      const nth = starts.length;
      const done = await run(...call);
      await over(nth);
      return done;
    });
    const makeDirectory = fs.makeTemporaryDirectory.bind(fs);
    vi.spyOn(fs, "makeTemporaryDirectory").mockImplementation((prefix) => {
      const path = makeDirectory(prefix);
      made.push(path);
      return path;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it("starts the compiler twice for files it lists for the first time", async () => {
    const result = await read("int a;");

    expect(result.content).toContain("int shared_first;");
    // The second lists too: it is kept when it read what the first listed
    expect(starts.map(lists)).toEqual([true, true]);
  });

  it("starts it once when it listed every file before, unchanged", async () => {
    const record = vi.spyOn(cache, "record");
    await read("int a;");
    starts.length = 0;

    const result = await read("int b;");

    expect(starts.map(lists)).toEqual([true]);
    expect(result.content).toContain("int shared_first;");
    expect(result.content).toContain("int b;");
    // Recorded as a run started twice is: each file with the mtime it has
    expect(record).toHaveBeenCalledTimes(2);
    expect(record.mock.calls[1][1].deps).toEqual(record.mock.calls[0][1].deps);
    expect(record.mock.calls[1][1].deps).toContainEqual([
      shared,
      fs.stat(shared).mtimeMs,
    ]);
  });

  // A header that is a file is known before the start, as its text is when
  // it is given as a string: only what it includes is known after
  it("starts it once for a header that is a file, when it listed what the header includes", async () => {
    await read("int a;");
    const header = join(dir, "own.h");
    writeFileSync(header, text("int own;"));
    const record = vi.spyOn(cache, "record");
    starts.length = 0;

    const result = await preprocessor.preprocess(header, {
      includePaths: [dir],
    });

    expect(starts.map(lists)).toEqual([true]);
    expect(result.content).toContain("int own;");
    expect(record).toHaveBeenCalledTimes(1);
    expect(record.mock.calls[0][1].deps).toContainEqual([
      header,
      fs.stat(header).mtimeMs,
    ]);
  });

  it("starts it twice for a header that is a file and includes one it never listed", async () => {
    const header = join(dir, "own.h");
    writeFileSync(header, text("int own;"));

    await preprocessor.preprocess(header, { includePaths: [dir] });

    expect(starts.map(lists)).toEqual([true, true]);
  });

  it("gives, from one start, what a run with no cache gives", async () => {
    await read("int a;");
    const kept = await read("int b;");
    const plain = await read("int b;", testPreprocessor(fs));

    // Two for the first read, one for the second, and the plain one lists none
    expect(starts.map(lists)).toEqual([true, true, true, false]);
    expect(kept).toEqual(plain);
  });

  it("is read from the cache by a later process, which starts nothing", async () => {
    await read("int a;");
    const kept = await read("int b;");
    cache.flush(writer);
    starts.length = 0;

    const later = testPreprocessor(
      fs,
      undefined,
      new PreprocessCache(dir, fs, PreprocessCache.RUNS),
    );

    expect(await read("int b;", later)).toEqual(kept);
    expect(starts).toEqual([]);
  });

  it("starts it twice again once a file it listed is saved", async () => {
    await read("int a;");
    save(shared, "int shared_second;\n", 5);
    starts.length = 0;

    const saved = await read("int b;");
    const after = await read("int c;");

    expect(saved.content).toContain("int shared_second;");
    expect(after.content).toContain("int shared_second;");
    expect(starts).toHaveLength(3);
  });

  const laterProcess = (): Preprocessor =>
    testPreprocessor(
      fs,
      undefined,
      new PreprocessCache(dir, fs, PreprocessCache.RUNS),
    );

  // The files are known only once the start is over. One saved after the
  // start read it has its new mtime by then, and the start's output is old.
  it("does not keep the output of a start during which a file was saved", async () => {
    await read("int a;");
    starts.length = 0;
    over = (nth) => {
      if (nth === 1) save(shared, "int shared_second;\n", 5);
    };

    const result = await read("int b;");
    cache.flush(writer);

    expect(starts).toHaveLength(2);
    expect(result.content).toContain("int shared_second;");
    expect(result.content).not.toContain("int shared_first;");
    expect((await read("int b;", laterProcess())).content).toContain(
      "int shared_second;",
    );
  });

  // The reads of one preprocessor overlap. What the later one saw of a file
  // is no word on what the earlier one read: it was saved between the two.
  it("does not keep a start for what a read that began after it saw", async () => {
    await read("int a;");
    starts.length = 0;
    let release = (): void => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let ran = (): void => {};
    const hasRun = new Promise<void>((resolve) => {
      ran = resolve;
    });
    over = async (nth) => {
      if (nth !== 1) return;
      ran();
      await held;
    };

    const earlier = read("int b;");
    await hasRun;
    save(shared, "int shared_second;\n", 5);
    const between = await read("int c;");
    release();
    const result = await earlier;
    cache.flush(writer);

    expect(between.content).toContain("int shared_second;");
    expect(result.content).toContain("int shared_second;");
    expect((await read("int b;", laterProcess())).content).toContain(
      "int shared_second;",
    );
    // The earlier read's first start read the file as it was: started again
    expect(starts).toHaveLength(4);
  });

  // The second start reads what is there by then, which may be another file
  it("does not record a second start that read a file the first did not", async () => {
    const added = join(dir, "added.h");
    const record = vi.spyOn(cache, "record");
    over = (nth) => {
      if (nth !== 1) return;
      writeFileSync(added, "int added_first;\n");
      save(shared, '#include "added.h"\n', 5);
    };

    const result = await read("int a;");
    cache.flush(writer);
    save(added, "int added_second;\n", 5);
    const started = starts.map(lists);

    expect(result.content).toContain("int added_first;");
    expect((await read("int a;", laterProcess())).content).toContain(
      "int added_second;",
    );
    expect(record).not.toHaveBeenCalled();
    expect(started).toEqual([true, true]);
  });

  it("is not recorded, and is not started a third time, when a file is saved during both starts", async () => {
    const record = vi.spyOn(cache, "record");
    over = (nth) => save(shared, `int shared_${nth};\n`, 5 * nth);

    const result = await read("int a;");

    expect(starts.map(lists)).toEqual([true, true]);
    expect(result.content).toContain("int shared_1;");
    expect(record).not.toHaveBeenCalled();
  });

  it("lists the run apart when its second start fails", async () => {
    const record = vi.spyOn(cache, "record");
    over = (nth) => {
      if (nth === 1) save(shared, "#error stops here\n", 5);
    };

    const result = await read("int a;");

    expect(result.success).toBe(false);
    expect(result.error).toContain("stops here");
    expect(starts.map((args) => args.includes("-MG"))).toEqual([
      false,
      false,
      true,
      false,
    ]);
    expect(record).toHaveBeenCalledTimes(1);
  });

  // `TMPDIR` may name no directory, or one that cannot be written
  it("lists the run apart when no directory can be made for its list", async () => {
    vi.mocked(fs.makeTemporaryDirectory).mockImplementation(() => {
      throw new Error("ENOENT: no such file or directory, mkdtemp");
    });
    const record = vi.spyOn(cache, "record");

    const result = await read("int a;");
    const kept = await read("int b;");

    expect(result.content).toContain("int shared_first;");
    expect(kept.content).toContain("int b;");
    expect(starts.map((args) => args.includes("-MG"))).toEqual([
      true,
      false,
      true,
      false,
    ]);
    expect(starts.filter(lists)).toEqual([]);
    expect(record).toHaveBeenCalledTimes(2);
  });

  it("counts a file listed by a run with an include found nowhere", async () => {
    // A header's missing include is read as an empty file; the string's own is not
    writeFileSync(
      join(dir, "inner.h"),
      '#include "shared.h"\n#include "found_nowhere.h"\n',
    );
    const missing = await preprocessor.preprocessString(
      '#include "inner.h"\n',
      "cnx-include.h",
      { includePaths: [dir] },
    );
    expect(missing.success).toBe(true);
    // The start that lists and runs failed, so the files were listed apart
    expect(lists(starts[0])).toBe(true);
    expect(starts.slice(1).some((args) => args.includes("-MG"))).toBe(true);
    starts.length = 0;

    await read("int b;");

    expect(starts.map(lists)).toEqual([true]);
  });

  it("lists a run that fails apart, though it wrote a list", async () => {
    writeFileSync(
      join(dir, "stops.h"),
      '#include "shared.h"\n#error stops here\n',
    );
    const record = vi.spyOn(cache, "record");

    const result = await preprocessor.preprocessString(
      '#include "stops.h"\n',
      "cnx-include.h",
      { includePaths: [dir] },
    );

    expect(result.success).toBe(false);
    expect(result.error).toContain("stops here");
    expect(starts.map((args) => args.includes("-MG"))).toEqual([
      false,
      true,
      false,
    ]);
    // Recorded with the files the listing read, as a failed run was before
    expect(record).toHaveBeenCalledTimes(1);
    expect(record.mock.calls[0][1].deps.map((dep) => dep[0])).toContain(
      join(dir, "stops.h"),
    );
  });

  it("names a file by the directory cpp ran in, when it was found from there", async () => {
    // A string's quoted include is searched first where cpp runs
    const here = testPreprocessor(fs, undefined, cache, null, dir);
    const record = vi.spyOn(cache, "record");

    const result = await here.preprocessString(text("int a;"), "cnx-include.h");

    expect(result.content).toContain("int shared_first;");
    expect(record).toHaveBeenCalledTimes(1);
    expect(record.mock.calls[0][1].deps.map((dep) => dep[0])).toContain(shared);
  });

  it("reads a file named from this process's directory as the run names it", async () => {
    const named = relative(process.cwd(), shared);
    const record = vi.spyOn(cache, "record");

    const first = await preprocessor.preprocess(named);
    const kept = await preprocessor.preprocess(named, { dumpDefines: true });
    const plain = await testPreprocessor(fs).preprocess(named, {
      dumpDefines: true,
    });

    // The second way reads what the first listed: one start, the run's own
    // output. The last is the plain one's.
    expect(starts.map(lists)).toEqual([true, true, true, false]);
    expect(first.content).toContain("int shared_first;");
    expect(kept).toEqual(plain);
    expect(record).toHaveBeenCalledTimes(2);
    expect(record.mock.calls[1][1].deps.map((dep) => dep[0])).toContain(shared);
  });

  it("removes the directory each run wrote its list in", async () => {
    await read("int a;");
    await read("int b;");
    writeFileSync(join(dir, "inner.h"), '#include "found_nowhere.h"\n');
    const missing = await preprocessor.preprocessString(
      '#include "inner.h"\n',
      "cnx-include.h",
      { includePaths: [dir] },
    );
    expect(missing.success).toBe(true);

    // One for each start's list (two, one and one), and one for the empty file
    expect(made).toHaveLength(5);
    expect(made.filter((path) => existsSync(path))).toEqual([]);
  });

  it("is not recorded, and starts once, when a file it read cannot be stat'ed", async () => {
    await read("int a;");
    starts.length = 0;
    const record = vi.spyOn(cache, "record");
    const stat = fs.stat.bind(fs);
    vi.spyOn(fs, "stat").mockImplementation((path) => {
      if (path === shared) throw new Error("ENOENT: no such file or directory");
      return stat(path);
    });

    const result = await read("int b;");

    expect(result.content).toContain("int shared_first;");
    expect(starts.map(lists)).toEqual([true]);
    expect(record).not.toHaveBeenCalled();
  });

  it.skipIf(arm === null)(
    "is not recorded, and starts once, when it read no file",
    async () => {
      const record = vi.spyOn(cache, "record");
      const result = await testPreprocessor(fs, arm, cache).preprocessString(
        "int alone;\n",
        "cnx-include.h",
      );

      expect(result.content).toContain("int alone;");
      expect(starts.map(lists)).toEqual([true]);
      expect(record).not.toHaveBeenCalled();
    },
  );

  describe("with a compiler that passes and writes no list", () => {
    let compiler: IToolchain | null;

    beforeEach(() => {
      const path = join(dir, "gcc");
      // The machine's gcc, with the list left out of a run that is asked for one
      writeFileSync(
        path,
        '#!/bin/sh\ncase " $* " in *" -MD "*) ;; *) exec gcc "$@" ;; esac\nfor arg do\n  shift\n  case "$arg" in\n    -MD) ;;\n    -MF|-MT) skip=1 ;;\n    *) if [ -n "$skip" ]; then skip=; else set -- "$@" "$arg"; fi ;;\n  esac\ndone\nexec gcc "$@"\n',
      );
      chmodSync(path, 0o755);
      compiler = TestToolchain.find(path, fs).toolchain;
    });

    it("lists the files apart, and records the run", async () => {
      const record = vi.spyOn(cache, "record");
      const result = await read(
        "int a;",
        testPreprocessor(fs, compiler, cache),
      );

      expect(result.content).toContain("int shared_first;");
      expect(starts.map((args) => args.includes("-MG"))).toEqual([
        false,
        true,
        false,
      ]);
      expect(record).toHaveBeenCalledTimes(1);
    });
  });
});
