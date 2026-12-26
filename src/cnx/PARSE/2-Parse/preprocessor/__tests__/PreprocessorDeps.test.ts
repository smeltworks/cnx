import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NodeFileSystem from "../../../1-Discover/NodeFileSystem";
import PreprocessCache from "../PreprocessCache";
import testPreprocessor from "./testPreprocessor";
import TestToolchain from "./testToolchain";
import FrameworkCallsShape from "../../FrameworkCallsShape";
import type ICachedRun from "../types/ICachedRun";
import type ICacheKind from "../types/ICacheKind";
import type ICacheWriter from "../types/ICacheWriter";
import type IPreprocessCacheEntry from "../types/IPreprocessCacheEntry";
import type IToolchain from "../types/IToolchain";
import type IUnitCacheEntry from "../types/IUnitCacheEntry";
import Write from "../../../../WRITE/1-Write/Write";

const available = testPreprocessor().isAvailable();

const writer: ICacheWriter = {
  file: (path, content) => Write.file(NodeFileSystem.instance, path, content),
  remove: (path) => Write.remove(NodeFileSystem.instance, path),
};

/** #1991 review: the files a cached run read are recorded as cpp listed them */
describe.skipIf(!available)("Preprocessor records what a run read", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-preprocess-deps-"));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it("records a header with a # in its name, which cpp lists as \\#", async () => {
    const header = join(dir, "h#x.h");
    writeFileSync(header, "int x;\n");
    const cache = new PreprocessCache(
      dir,
      NodeFileSystem.instance,
      PreprocessCache.RUNS,
    );
    const record = vi.spyOn(cache, "record");
    const result = await testPreprocessor(
      NodeFileSystem.instance,
      undefined,
      cache,
    ).preprocessString('#include "h#x.h"\n', "cnx-include.h", {
      includePaths: [dir],
    });
    expect(result.success).toBe(true);
    expect(record).toHaveBeenCalledTimes(1);
    const deps = record.mock.calls[0][1].deps.map((dep) => dep[0]);
    expect(deps).toContain(header);
  });

  // A header's quoted include looks beside the header before the search path
  it("misses once a header is added beside the header that included one", async () => {
    mkdirSync(join(dir, "side"));
    mkdirSync(join(dir, "deep"));
    writeFileSync(join(dir, "side", "hdr.h"), '#include "deep.h"\n');
    writeFileSync(join(dir, "deep", "deep.h"), "int deep;\n");
    const fs = NodeFileSystem.instance;
    /** One run, as a new process: whether it started the compiler */
    const run = async (): Promise<boolean> => {
      const cache = new PreprocessCache(dir, fs, PreprocessCache.RUNS);
      const record = vi.spyOn(cache, "record");
      const result = await testPreprocessor(fs, undefined, cache).preprocess(
        join(dir, "side", "hdr.h"),
        { includePaths: [join(dir, "deep")] },
      );
      cache.flush(writer);
      expect(result.success).toBe(true);
      return record.mock.calls.length > 0;
    };
    expect(await run()).toBe(true);
    expect(await run()).toBe(false);
    writeFileSync(join(dir, "side", "deep.h"), "int beside;\n");

    expect(await run()).toBe(true);
  });
});

/** An upgraded compiler, or its path holding another one, reads headers of its own */
describe.skipIf(!available)("a kept run is its compiler's", () => {
  const fs = NodeFileSystem.instance;
  let dir: string;
  let compiler: IToolchain | null;

  /** The compiler is the machine's gcc, calling itself `version` */
  function says(version: string): void {
    writeFileSync(join(dir, "version"), `${version}\n`);
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-compiler-version-"));
    const path = join(dir, "gcc");
    writeFileSync(
      path,
      `#!/bin/sh\nif [ "$1" = "--version" ]; then touch "${dir}/asked"; exec cat "${dir}/version"; fi\nexec gcc "$@"\n`,
    );
    chmodSync(path, 0o755);
    compiler = TestToolchain.find(path, fs).toolchain;
    writeFileSync(join(dir, "sensor.h"), "int sensor;\n");
    writeFileSync(join(dir, "main.c"), "int main;\n");
    says("gcc 1");
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  /** The header read, by a run that keeps what it read in `cache` */
  async function readHeader(
    cache: PreprocessCache<IPreprocessCacheEntry> | null,
  ): Promise<void> {
    const result = await testPreprocessor(fs, compiler, cache).preprocess(
      join(dir, "sensor.h"),
    );
    expect(result.content).toContain("int sensor;");
  }

  /** The same for the file, read as the build compiles it */
  async function readUnit(
    cache: PreprocessCache<IUnitCacheEntry> | null,
  ): Promise<void> {
    const reading = await testPreprocessor(fs, compiler, null, cache).readUnit(
      {
        args: ["main.c"],
        directory: dir,
        file: join(dir, "main.c"),
        key: [],
        stop: new AbortController().signal,
      },
      () => ({ callers: [], unfollowed: [], defined: [] }),
    );
    expect(reading.kind).toBe("read");
  }

  /** Whether a new process with the same cache directory starts the compiler for `read` */
  async function starts<T extends ICachedRun>(
    kind: ICacheKind<T>,
    read: (cache: PreprocessCache<T>) => Promise<void>,
  ): Promise<boolean> {
    const cache = new PreprocessCache(dir, fs, kind);
    const record = vi.spyOn(cache, "record");
    await read(cache);
    cache.flush(writer);
    return record.mock.calls.length > 0;
  }

  const KINDS = [
    {
      of: "a header",
      run: () => starts(PreprocessCache.RUNS, readHeader),
      runUnkept: () => readHeader(null),
    },
    {
      of: "a file the build compiles",
      run: () => starts(FrameworkCallsShape.KIND, readUnit),
      runUnkept: () => readUnit(null),
    },
  ];

  it.each(KINDS)(
    "$of is read again once it says another version",
    async ({ run }) => {
      expect(await run()).toBe(true);
      expect(await run()).toBe(false);

      says("gcc 2");

      expect(await run()).toBe(true);
    },
  );

  it.each(KINDS)(
    "$of whose run is not kept asks no version",
    async ({ run, runUnkept }) => {
      await runUnkept();
      expect(existsSync(join(dir, "asked"))).toBe(false);

      // Control: one that is kept does
      await run();
      expect(existsSync(join(dir, "asked"))).toBe(true);
    },
  );
});
