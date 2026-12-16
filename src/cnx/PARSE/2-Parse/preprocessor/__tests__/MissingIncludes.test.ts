import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import NodeFileSystem from "../../../1-Discover/NodeFileSystem";
import PreprocessCache from "../PreprocessCache";
import testPreprocessor from "./testPreprocessor";

const available = testPreprocessor().isAvailable();

/**
 * E0972's question: which of a `.cnx` file's headers the target's compiler
 * finds nowhere on its include search path.
 */
describe.skipIf(!available)("Preprocessor.missingIncludes", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-missing-includes-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("names only what the compiler finds nowhere, in either form", async () => {
    writeFileSync(join(dir, "here.h"), "int here;\n");

    expect(
      await testPreprocessor().missingIncludes(
        ["<stdint.h>", '"here.h"', "<gone.h>", '"gone.h"'],
        { includePaths: [dir] },
      ),
    ).toEqual(["<gone.h>", '"gone.h"']);
  });

  it("finds a C++ standard header, which only a C++ compile searches", async () => {
    expect(
      await testPreprocessor().missingIncludes(["<vector>", "<gone.h>"]),
    ).toEqual(["<gone.h>"]);
  });

  it("asks again on a warm run: a header added since is found", async () => {
    const cache = new PreprocessCache(
      dir,
      NodeFileSystem.instance,
      PreprocessCache.RUNS,
    );
    const options = { includePaths: [dir] };
    expect(
      await testPreprocessor(undefined, undefined, cache).missingIncludes(
        ["<added.h>"],
        options,
      ),
    ).toEqual(["<added.h>"]);

    writeFileSync(join(dir, "added.h"), "int added;\n");

    expect(
      await testPreprocessor(undefined, undefined, cache).missingIncludes(
        ["<added.h>"],
        options,
      ),
    ).toEqual([]);
  });

  it("cannot say, with no compiler to ask", async () => {
    expect(
      await testPreprocessor(undefined, null).missingIncludes(["<gone.h>"]),
    ).toBeNull();
  });
});
