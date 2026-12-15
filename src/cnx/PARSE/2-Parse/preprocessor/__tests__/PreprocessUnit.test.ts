import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import NodeFileSystem from "../../../1-Discover/NodeFileSystem";
import testPreprocessor from "./testPreprocessor";

const available = testPreprocessor().isAvailable();

/** ADR-015: a file the build compiles, preprocessed as the build's command does */
describe.skipIf(!available)("Preprocessor.preprocessUnit", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-preprocess-unit-"));
    mkdirSync(join(dir, "inc"));
    writeFileSync(join(dir, "inc", "where.h"), "#define WHERE here\n");
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("runs the command's own arguments from the command's own directory", async () => {
    writeFileSync(join(dir, "main.c"), '#include "where.h"\nint WHERE;\n');

    const content = await testPreprocessor().preprocessUnit(
      ["-I", "inc", "main.c"],
      dir,
    );

    expect(content).toContain("int here;");
  });

  it("stands nothing in for a header found nowhere", async () => {
    writeFileSync(join(dir, "main.c"), '#include "gone.h"\nint x;\n');

    expect(await testPreprocessor().preprocessUnit(["main.c"], dir)).toBeNull();
  });

  it("is null with no compiler to run", async () => {
    writeFileSync(join(dir, "main.c"), "int x;\n");

    expect(
      await testPreprocessor(NodeFileSystem.instance, null).preprocessUnit(
        ["main.c"],
        dir,
      ),
    ).toBeNull();
  });
});

/**
 * A process that exits without reading its input closes the pipe before the
 * input is written. That write's failure is not the run's: it used to be an
 * unhandled error event, which ended the process.
 */
describe("Preprocessor's input to a process that does not read it", () => {
  it("leaves the run's answer to how the process exited", async () => {
    const exitsAtOnce = {
      name: "true",
      cc: "/bin/true",
      cxx: "/bin/true",
      cpp: "/bin/true",
      isCrossCompiler: false,
    };
    const preprocessor = testPreprocessor(NodeFileSystem.instance, exitsAtOnce);

    const result = await preprocessor.preprocessString(
      "int x;\n".repeat(1 << 20),
      "input.c",
    );

    expect(result.success).toBe(true);
    expect(result.content).toBe("");
  });
});
