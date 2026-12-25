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
        // 24 valid C files were taken for C++, most of them for a comment
        c: "int x; // See Skep::rob() and carafe<int>.\n",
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
        language: "c",
        compiler: { toolchain: TargetMatrix.hostToolchain() },
      },
    ]);
  });

  // The test runner names no target for such a fixture, so its project does
  it("takes the target of the project for a fixture that is run without one", () => {
    const board = "[env:teensy41]\nplatform = teensy\nboard = teensy41\n";
    writeFileSync(join(dir, "platformio.ini"), board, "utf-8");
    const paths = ["// test-no-target\n", ""].flatMap((marker, index) =>
      program(`number-${index}`, `${marker}void main() { }`, { c: "int x;\n" }),
    );
    const names = GeneratedFiles.read(paths).files.map((file) =>
      TargetMatrix.cellName(file.compiler.row),
    );
    expect(names).toEqual(["cortex-m7", TargetMatrix.HOST]);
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
