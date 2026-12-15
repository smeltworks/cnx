/**
 * Runs register stores on the host (ADR-072 Part 2, review of #2604).
 *
 * A register's members are MMIO, so no fixture can run its stores: a
 * cortex-m7 fixture pins the C, and nothing checks what it does. This
 * transpiles a source for the host, points each member's macro at a global
 * instead of its address, builds the C with the machine's gcc around a
 * `main` the test writes, runs it, and returns the lines it prints. The
 * build warns on a sign conversion and fails on any warning.
 *
 * Without a host gcc there is nothing to run. Off CI the test is skipped;
 * on CI (`process.env.CI`) it fails instead, so a runner that lost its
 * compiler cannot pass a test it never ran.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Transpiler from "../../../../../Transpiler";
import MockFileSystem from "../../../../MockFileSystem";
import NodeFileSystem from "../../../../../../cnx/PARSE/1-Discover/NodeFileSystem";
import ToolchainDetector from "../../../../../../cnx/PARSE/2-Parse/preprocessor/ToolchainDetector";

/** `#define B__RAW (*(volatile uint32_t*)(0x40000000U))`, at a global */
const MEMBER_MACRO =
  /^#define (\w+) \(\*\(volatile (\w+)\*\)\(0x[0-9A-F]+U\)\)$/gm;

class RegisterStoreProgram {
  /** The build machine's gcc, which builds and runs the stores */
  private static readonly compiler = ToolchainDetector.find(
    "gcc",
    NodeFileSystem.instance,
  ).toolchain?.cc;

  /** Skipped only off CI, where a machine may have no gcc */
  static readonly skipped =
    RegisterStoreProgram.compiler === undefined && !process.env.CI;

  /**
   * Transpile `source`, build it with a `main` of `mainLines`, run it.
   *
   * @param source - The cnx program, registers and the functions to call
   * @param mainLines - The body of C's `main`, which may name every member
   *   macro and every global the source declares
   * @returns The program's output, a line each
   */
  static async run(source: string, mainLines: string[]): Promise<string[]> {
    const compiler = RegisterStoreProgram.compiler;
    if (compiler === undefined) {
      throw new Error(
        "CI has no host gcc, so the register stores cannot be run: a test that runs nothing must not pass",
      );
    }
    const mockFs = new MockFileSystem();
    // #1713: a `host` run reads <stdint.h> with the machine's own gcc
    mockFs.addFile(compiler, "");
    const transpiler = new Transpiler(
      { input: "", outDir: "", noCache: true, target: "host" },
      mockFs,
    );
    const result = (await transpiler.transpile({ kind: "source", source }))
      .files[0];
    if (!result.success) {
      throw new Error(
        `the source does not transpile: ${JSON.stringify(result.errors)}`,
      );
    }

    const globals: string[] = [];
    const header = (result.headerCode ?? "").replaceAll(
      MEMBER_MACRO,
      (_line, name: string, type: string) => {
        globals.push(`${type} g_${name};`);
        return `extern ${type} g_${name};\n#define ${name} (*(volatile ${type}*)(&g_${name}))`;
      },
    );
    const include = /^#include "([^"]+)"$/m.exec(result.code);
    if (include === null || globals.length === 0) {
      throw new Error("the C includes its header and declares a member");
    }

    const directory = mkdtempSync(join(tmpdir(), "cnx-register-store-"));
    try {
      writeFileSync(join(directory, include[1]), header);
      writeFileSync(join(directory, "stores.c"), result.code);
      writeFileSync(
        join(directory, "main.c"),
        [
          "#include <stdio.h>",
          `#include "${include[1]}"`,
          ...globals,
          "int main(void) {",
          ...mainLines.map((line) => `    ${line}`),
          "    return 0;",
          "}",
        ].join("\n"),
      );
      const program = join(directory, "stores");
      execFileSync(compiler, [
        "-std=c99",
        "-Wall",
        // An operand C promotes to a signed int before `~` is converted
        // back to unsigned: `~(uint8_t)0x7F` is -128 (#2630)
        "-Wsign-conversion",
        "-Werror",
        "-o",
        program,
        join(directory, "stores.c"),
        join(directory, "main.c"),
      ]);
      return execFileSync(program, { encoding: "utf-8" }).trim().split("\n");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }
}

export default RegisterStoreProgram;
