/**
 * #2166: `CNX_CROSS_COMPILER` names the compiler a run reads its headers with,
 * and every diagnostic that asks for one names it.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import Transpiler from "../Transpiler";
import Preprocessor from "../../cnx/PARSE/2-Parse/preprocessor/Preprocessor";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";

/** A compiler that builds for a 64-bit host, as its `-dM` dump says */
const LP64_DUMP = [
  "#define __CHAR_BIT__ 8",
  "#define __SIZEOF_POINTER__ 8",
  "#define __SIZEOF_INT__ 4",
  "#define __SIZEOF_LONG__ 8",
  "#define __SIZEOF_LONG_LONG__ 8",
  "#define __BYTE_ORDER__ __ORDER_LITTLE_ENDIAN__",
].join("\n");

describe("CNX_CROSS_COMPILER (#2166)", () => {
  let dir: string;
  const exported = {
    CNX_CROSS_COMPILER: process.env.CNX_CROSS_COMPILER,
    PLATFORMIO_CORE_DIR: process.env.PLATFORMIO_CORE_DIR,
    ARDUINO_DIRECTORIES_DATA: process.env.ARDUINO_DIRECTORIES_DATA,
    IDF_TOOLS_PATH: process.env.IDF_TOOLS_PATH,
  };

  beforeEach(() => {
    delete process.env.CNX_CROSS_COMPILER;
    dir = mkdtempSync(join(tmpdir(), "cnx-2166-"));
    // Every build tool's folder is one this test makes, so no case reads
    // this machine's own
    for (const [variable, folder] of [
      ["PLATFORMIO_CORE_DIR", "platformio"],
      ["ARDUINO_DIRECTORIES_DATA", "arduino"],
      ["IDF_TOOLS_PATH", "espressif"],
    ]) {
      process.env[variable] = join(dir, folder);
    }
    writeFileSync(join(dir, "board.h"), "#define LED 13\n");
    writeFileSync(
      join(dir, "main.cnx"),
      '#include "board.h"\n\nvoid main() { }\n',
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
    for (const [name, value] of Object.entries(exported)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  function transpile(target: string) {
    return new Transpiler(
      {
        input: join(dir, "main.cnx"),
        includeDirs: [dir],
        outDir: join(dir, "out"),
        noCache: true,
        target,
      },
      NodeFileSystem.instance,
    ).transpile({ kind: "files" });
  }

  it("asks for it when the target names no compiler (E0516)", async () => {
    const result = await transpile("esp32");

    expect(result.errors.map((e) => [e.message, e.helpText])).toEqual([
      [
        "error[E0516]: this run includes C headers, and no C preprocessor was found to read them",
        "target 'esp32' names no toolchain. Set CNX_CROSS_COMPILER to the compiler for the target's headers.",
      ],
    ]);
  });

  it("reads the headers with the compiler it names, and names it when that compiler builds for another target (E0517)", async () => {
    process.env.CNX_CROSS_COMPILER = "x86_64-linux-gnu-gcc";
    vi.spyOn(Preprocessor.prototype, "isAvailable").mockReturnValue(true);
    vi.spyOn(Preprocessor.prototype, "preprocessString").mockResolvedValue({
      content: LP64_DUMP,
      sourceMappings: [],
      success: true,
      originalFile: "data-model.c",
    });

    const result = await transpile("atmega328p");

    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toBe(
      "error[E0517]: this run names the compiler 'x86_64-linux-gnu-gcc', which builds for a different platform than target 'atmega328p'",
    );
    expect(result.errors[0].helpText).toMatch(
      /^target 'atmega328p' has .*\. Set CNX_CROSS_COMPILER \(or compile_commands\.json\) to a compiler for 'atmega328p', or remove it to use the target's own\.$/,
    );
  });

  /**
   * An executable `name` in `bin`, which prints `version` for `--version`,
   * or fails when it is null
   */
  function compilerIn(bin: string, name: string, version: string | null) {
    mkdirSync(bin, { recursive: true });
    const path = join(bin, name);
    const body = version === null ? "exit 1" : `echo '${version}'`;
    writeFileSync(path, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
    return path;
  }

  /** `compilerIn` the `bin` of PlatformIO package `pkg` */
  function inPlatformIO(pkg: string, name: string, version: string | null) {
    return compilerIn(
      join(dir, "platformio", "packages", pkg, "bin"),
      name,
      version,
    );
  }

  /** `compilerIn` the `bin` of an Arduino tool, version `release` */
  function inArduino(release: string, name: string) {
    return compilerIn(
      join(
        dir,
        "arduino",
        "packages",
        "arduino",
        "tools",
        "gcc",
        release,
        "bin",
      ),
      name,
      null,
    );
  }

  /**
   * Run `body` with a PATH that holds no compiler, so the target's own
   * compiler is looked for only in the build tools' folders
   */
  async function withoutCompilersOnPath<T>(body: () => Promise<T>) {
    const path = process.env.PATH;
    process.env.PATH = join(dir, "no-compilers");
    try {
      return await body();
    } finally {
      process.env.PATH = path;
    }
  }

  it("says where it looked for a bare compiler name it found nowhere (E0516)", async () => {
    process.env.CNX_CROSS_COMPILER = "cnx-absent-elf-gcc";

    const result = await transpile("cortex-m7");

    expect(result.errors.map((e) => e.helpText)).toEqual([
      "Target 'cortex-m7' reads its headers with 'cnx-absent-elf-gcc', which is not installed: it is not on the PATH or in PlatformIO's, Arduino's or ESP-IDF's toolchain folders. Install it.",
    ]);
  });

  it("chooses no compiler that more than one toolchain folder holds, and names each (E0516)", async () => {
    process.env.CNX_CROSS_COMPILER = "cnx-twice-elf-gcc";
    const first = inPlatformIO(
      "toolchain-twice",
      "cnx-twice-elf-gcc",
      "cnx-twice-elf-gcc (cnx test) 13.2.0",
    );
    const second = inPlatformIO(
      "toolchain-twice@2.0.0",
      "cnx-twice-elf-gcc",
      null,
    );

    const result = await transpile("cortex-m7");

    expect(result.errors.map((e) => e.helpText)).toEqual([
      `Target 'cortex-m7' reads its headers with 'cnx-twice-elf-gcc', which is not on the PATH and is in more than one toolchain folder: '${first}' (cnx-twice-elf-gcc (cnx test) 13.2.0), '${second}'. Set the one your build uses, as CNX_CROSS_COMPILER=${first}, or have the project's compile_commands.json name it by its full path.`,
    ]);
  });

  it("names the command that writes a database when the target named the compiler (E0516)", async () => {
    const first = inPlatformIO(
      "toolchain-gccarmnoneeabi",
      "arm-none-eabi-gcc",
      null,
    );
    const second = inPlatformIO(
      "toolchain-gccarmnoneeabi-teensy",
      "arm-none-eabi-gcc",
      null,
    );

    const result = await withoutCompilersOnPath(() => transpile("cortex-m7"));

    expect(result.errors.map((e) => e.helpText)).toEqual([
      `Target 'cortex-m7' reads its headers with 'arm-none-eabi-gcc', which is not on the PATH and is in more than one toolchain folder: '${first}', '${second}'. Set the one your build uses, as CNX_CROSS_COMPILER=${first}, or give the project a compile_commands.json that names it by its full path (\`pio run -t compiledb\` writes one).`,
    ]);
  });

  it("names no command where no folder's tool writes a database at the project root (E0516)", async () => {
    const first = inArduino("7-2017q4", "arm-none-eabi-gcc");
    const second = inArduino("10.3.1", "arm-none-eabi-gcc");

    const result = await withoutCompilersOnPath(() => transpile("cortex-m7"));

    expect(result.errors.map((e) => e.helpText)).toEqual([
      `Target 'cortex-m7' reads its headers with 'arm-none-eabi-gcc', which is not on the PATH and is in more than one toolchain folder: '${second}', '${first}'. Set the one your build uses, as CNX_CROSS_COMPILER=${second}, or give the project a compile_commands.json that names it by its full path.`,
    ]);
  });
});
