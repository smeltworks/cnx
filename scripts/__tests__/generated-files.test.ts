/**
 * Unit tests for GeneratedFiles: what is known of each generated file, and
 * that one with no compiler for its target is never passed over in silence.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TestPlace from "../runner/TestPlace";
import TargetMatrix from "../TargetMatrix";
import type IWrittenFile from "../types/IWrittenFile";
import GeneratedFiles from "../validate-c/GeneratedFiles";
import TargetToolchain from "../../src/cnx/utils/TargetToolchain";

const matrix = new TargetMatrix(NodeFileSystem.instance);
/** The include folder that the test runner gives every run of cnx's tests */
const SHARED = TestPlace.REPOSITORY.sharedInclude;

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

  /** As the test runner lists them: each with the `.cnx` that it is of. */
  function written(
    paths: readonly string[],
    folders: readonly string[] = [],
  ): IWrittenFile[] {
    return paths.map((path) => {
      const source = path.replace(/\.(?:c|cpp)$/, ".cnx");
      return { path, source, folders };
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
    const { files, report } = GeneratedFiles.read(
      written(paths),
      matrix.catalog,
      SHARED,
    );
    expect(report).toEqual({ failures: [], skipped: [] });
    expect(files).toMatchObject([
      {
        path: paths[0],
        language: "c",
        compiler: { row: { name: "cortex-m4" } },
        uncompilable: false,
      },
      {
        path: paths[1],
        language: "cpp",
        compiler: { row: { name: "cortex-m4" } },
      },
      {
        path: paths[2],
        language: "c",
        compiler: { toolchain: TargetToolchain.BUILD_MACHINE },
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
    const names = GeneratedFiles.read(
      written(paths),
      matrix.catalog,
      SHARED,
    ).files.map((file) => TargetMatrix.cellName(file.compiler.row));
    expect(names).toEqual(["cortex-m7", TargetMatrix.HOST]);
  });

  it("marks a fixture with both markers uncompilable", () => {
    const paths = program(
      "marked",
      "// test-transpile-only\n// test-uncompilable\nvoid main() { }",
      { c: "int x;\n" },
    );
    expect(
      GeneratedFiles.read(written(paths), matrix.catalog, SHARED).files,
    ).toMatchObject([{ path: paths[0], uncompilable: true }]);
  });

  it("does not mark a transpile-only fixture uncompilable by itself", () => {
    const paths = program("marked", "// test-transpile-only\nvoid main() { }", {
      c: "int x;\n",
    });
    expect(
      GeneratedFiles.read(written(paths), matrix.catalog, SHARED).files,
    ).toMatchObject([{ path: paths[0], uncompilable: false }]);
  });

  it("does not excuse a marker without test-transpile-only", () => {
    const paths = program("marked", "// test-uncompilable\nvoid main() { }", {
      c: "int x;\n",
    });
    expect(
      GeneratedFiles.read(written(paths), matrix.catalog, SHARED).files,
    ).toMatchObject([{ path: paths[0], uncompilable: false }]);
  });

  it("takes the include folders of the fixture's project", () => {
    writeFileSync(
      join(dir, "compile_commands.json"),
      JSON.stringify([
        { directory: ".", file: "main.c", command: "cc -I vendor -c main.c" },
      ]),
      "utf-8",
    );
    writeFileSync(join(dir, "main.c"), "int main(void) { return 0; }\n");
    mkdirSync(join(dir, "vendor"));
    writeFileSync(join(dir, "vendor/board.h"), "int board(void);\n");
    const paths = program("database", "void main() { }", { c: "int x;\n" });
    expect(
      GeneratedFiles.read(written(paths), matrix.catalog, SHARED).files,
    ).toMatchObject([{ path: paths[0], includeDirs: [join(dir, "vendor")] }]);
  });

  it("keeps the folders that the test runner lists a file with apart", () => {
    const paths = program("listed", "void main() { }", { c: "int x;\n" });
    const folders = [join(dir, "sources"), join(dir, "program")];
    const { files } = GeneratedFiles.read(
      written(paths, folders),
      matrix.catalog,
      SHARED,
    );
    expect(files).toMatchObject([{ path: paths[0], includeDirs: [], folders }]);
  });

  // Every tool passes such a file in C++, and all but MISRA in C
  it.each([
    ["nothing at all", ""],
    ["blank lines", "\n \n\t\n"],
    ["comments", "/* generated by cnx\n * int x;\n */\n// int y;\n"],
    ["NUL bytes", "\0\0\0\n"],
  ])("fails a file with %s in it", (_what, text) => {
    const source = "// test-transpile-only\nvoid main() { }";
    const [empty, full] = program("one", source, { cpp: text, c: "int x;\n" });
    const { files, report } = GeneratedFiles.read(
      written([empty!, full!]),
      matrix.catalog,
      SHARED,
    );
    expect(files.map((file) => file.path)).toEqual([full]);
    expect(report).toEqual({
      failures: [
        { tool: "content", file: empty, message: "there is no code in it" },
      ],
      skipped: [],
    });
  });

  it("fails a file with no program beside it", () => {
    const path = join(dir, "orphan.test.c");
    writeFileSync(path, "int x;\n", "utf-8");
    const { files, report } = GeneratedFiles.read(
      written([path]),
      matrix.catalog,
      SHARED,
    );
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
    ["fails a transpile-only", "// test-transpile-only\n", "failures"],
    [
      "skips an uncompilable",
      "// test-transpile-only\n// test-uncompilable\n",
      "skipped",
    ],
  ] as const)("%s file whose target has no compiler", (_what, marker, list) => {
    const paths = program(
      "no-compiler",
      `${marker}#pragma target esp32c5\nvoid main() { }`,
      { c: "int x;\n" },
    );
    const { files, report } = GeneratedFiles.read(
      written(paths),
      matrix.catalog,
      SHARED,
    );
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
