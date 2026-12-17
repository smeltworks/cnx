import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NodeFileSystem from "../../../1-Discover/NodeFileSystem";
import PreprocessCache from "../PreprocessCache";
import testPreprocessor from "./testPreprocessor";
import Write from "../../../../WRITE/1-Write/Write";

const available = testPreprocessor().isAvailable();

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
      cache.flush({
        file: (path, content) => Write.file(fs, path, content),
        remove: (path) => Write.remove(fs, path),
      });
      expect(result.success).toBe(true);
      return record.mock.calls.length > 0;
    };
    expect(await run()).toBe(true);
    expect(await run()).toBe(false);
    writeFileSync(join(dir, "side", "deep.h"), "int beside;\n");

    expect(await run()).toBe(true);
  });
});
