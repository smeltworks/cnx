/**
 * Guard: every shipped example under examples/ must transpile cleanly AND its
 * generated C must compile (gcc -fsyntax-only).
 *
 * Issue #1048: example .cnx files are not part of the integration suite, so
 * they silently rotted. The transpile check alone is not enough — codegen can
 * succeed yet emit C that does not compile, so we also compile the output,
 * with the compiler of the target the example names, as the fixture matrix
 * does: a Cortex-M example compiled by the host's gcc fails on the CMSIS
 * header it needs, which is a fact about the wrong compiler, not the example.
 *
 * An Arduino sketch is not checked here: it reads its framework's headers and
 * its framework's main(), which this host-only job has neither of, so it
 * could only pass by tolerating what it is missing (owner ruling, #2602).
 * ADR-015's framework-main fixtures hold that case instead.
 */
import { describe, it, expect } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, relative, basename } from "node:path";
import { fileURLToPath } from "node:url";
import ToolchainProbes from "../../src/cli/ToolchainProbes";
import Transpiler from "../../src/cli/Transpiler";
import FileScanner from "../utils/FileScanner";
import TranspilerEnvironment from "../utils/TranspilerEnvironment";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TargetMatrix from "../TargetMatrix";
import TestUtils from "../test-utils";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const examplesDir = join(repoRoot, "examples");
const matrix = new TargetMatrix(NodeFileSystem.instance);
/** An Arduino sketch includes its framework's header */
const ARDUINO_SKETCH = /^\s*#\s*include\s*<Arduino\.h>/m;
const examples = FileScanner.findFiles(examplesDir, ".cnx")
  .filter(
    (absolutePath) => !ARDUINO_SKETCH.test(readFileSync(absolutePath, "utf-8")),
  )
  .map(
    (absolutePath) => [relative(repoRoot, absolutePath), absolutePath] as const,
  );

/**
 * Compile one generated C file with `target`'s compiler: null on success,
 * else why it failed, which includes a target nothing compiles for
 */
function compileCheck(
  cPath: string,
  includeDir: string,
  target: string,
): string | null {
  const toolchain = matrix.toolchainFor(target);
  if (typeof toolchain === "string") return toolchain;
  const compiled = TestUtils.compileTranslationUnit(
    cPath,
    includeDir,
    repoRoot,
    "c",
    toolchain,
    false,
  );
  return compiled.valid ? null : (compiled.message ?? "compile failed");
}

describe("examples transpile and compile cleanly (Issue #1048)", () => {
  const probes = new ToolchainProbes(NodeFileSystem.instance);

  beforeAll(() => {
    TranspilerEnvironment.enter();
  });

  it("finds example .cnx files to check", () => {
    expect(examples.length).toBeGreaterThan(0);
  });

  it.each(examples)("%s transpiles and compiles", async (_label, file) => {
    const outDir = mkdtempSync(join(tmpdir(), "cnx-examples-"));
    try {
      // `basePath` has never existed on ITranspilerConfig -- it is only a local
      // in PathNormalizer -- so this key was silently discarded. Removed rather
      // than added: the test asserts transpile success and clean compilation,
      // neither of which it affects (#1489).
      // ADR-049: every program names a target. An example that pins one
      // keeps it -- source outranks the option (#1668).
      const pipeline = new Transpiler(
        {
          input: file,
          outDir,
          target: "host",
        },
        NodeFileSystem.instance,
        probes,
      );

      const result = await pipeline.transpile({ kind: "files" });

      const errorText = result.errors
        .map((e) => `${e.line}:${e.column} ${e.message}`)
        .join("\n");
      expect(result.success, errorText).toBe(true);

      const target = result.target?.name;
      expect(target, "the run reports the target it built for").toBeDefined();

      for (const fileResult of result.files) {
        if (!fileResult.code) {
          continue;
        }
        const base = basename(fileResult.sourcePath).replace(/\.cnx$/, "");
        const cPath = join(outDir, `${base}.c`);
        writeFileSync(cPath, fileResult.code);
        if (fileResult.headerCode) {
          writeFileSync(join(outDir, `${base}.h`), fileResult.headerCode);
        }
        const failure = compileCheck(cPath, outDir, target ?? "");
        expect(
          failure,
          `Generated C from ${base} does not compile:\n${failure}`,
        ).toBeNull();
      }
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
