/**
 * Unit tests for GeneratedFiles: what is known of each generated file, and
 * that one with no compiler for its target is never passed over in silence.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import TargetMatrix from "../TargetMatrix";
import GeneratedFiles from "../validate-c/GeneratedFiles";

describe("GeneratedFiles", () => {
  let dir: string;

  /** A program `name` starts, and what was generated from it. */
  function program(
    name: string,
    source: string,
    generated: Readonly<Record<string, string>>,
  ): string[] {
    writeFileSync(join(dir, `${name}.test.cnx`), `${source}\n`, "utf-8");
    return Object.entries(generated).map(([extension, text]) => {
      const path = join(dir, `${name}.test.${extension}`);
      writeFileSync(path, text, "utf-8");
      return path;
    });
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-generated-files-"));
    writeFileSync(join(dir, "package.json"), "{}\n", "utf-8");
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("gives each file its language and the compiler of its program's target", () => {
    const paths = [
      ...program("pinned", "#pragma target cortex-m4\nvoid main() { }", {
        c: "int x;\n",
        cpp: "int x;\n",
      }),
      ...program("free", "void main() { }", {
        // The transpiler writes C++ to a `.c` when a C++ header needs it
        c: "auto x = static_cast<int>(1);\n",
      }),
    ];
    const { files, report } = GeneratedFiles.read(paths);
    expect(report).toEqual({ failures: [], skipped: [] });
    expect(files).toMatchObject([
      {
        path: paths[0],
        language: "c",
        compiler: { row: { name: "cortex-m4" } },
        transpileOnly: false,
      },
      {
        path: paths[1],
        language: "cpp",
        compiler: { row: { name: "cortex-m4" } },
      },
      {
        path: paths[2],
        language: "cpp",
        compiler: { toolchain: TargetMatrix.hostToolchain() },
      },
    ]);
  });

  it("notes that a fixture is transpile-only", () => {
    const paths = program("marked", "// test-transpile-only\nvoid main() { }", {
      c: "int x;\n",
    });
    expect(GeneratedFiles.read(paths).files).toMatchObject([
      { path: paths[0], transpileOnly: true },
    ]);
  });

  it("fails a file with no program beside it", () => {
    const path = join(dir, "orphan.test.c");
    writeFileSync(path, "int x;\n", "utf-8");
    const { files, report } = GeneratedFiles.read([path]);
    expect(files).toEqual([]);
    expect(report).toEqual({
      failures: [
        {
          tool: "target",
          file: path,
          message: expect.stringContaining("orphan.test.cnx"),
        },
      ],
      skipped: [],
    });
  });

  // No GCC the test matrix knows compiles for an esp32c5
  it.each([
    ["fails", "", "failures"],
    ["skips a transpile-only", "// test-transpile-only\n", "skipped"],
  ] as const)("%s file whose target has no compiler", (_what, marker, list) => {
    const paths = program(
      "no-compiler",
      `${marker}#pragma target esp32c5\nvoid main() { }`,
      { c: "int x;\n" },
    );
    const { files, report } = GeneratedFiles.read(paths);
    expect(files).toEqual([]);
    expect(report).toEqual({
      failures: [],
      skipped: [],
      [list]: [
        {
          tool: "target",
          file: paths[0],
          message: "target 'esp32c5' names no toolchain",
        },
      ],
    });
  });
});
