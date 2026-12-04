/**
 * ADR-072 Part 2 (#2588, review of #2604): a `w0c` multi-bit write, executed.
 *
 * A register's members are MMIO, so no fixture can run its stores on the
 * host: a cortex-m7 fixture pins the C, and nothing checks the bits it
 * stores. This test transpiles the writes, points each member's macro at a
 * global instead of its address, builds the C with the machine's gcc and
 * reads the bits back. It is the check that caught a source narrower than its
 * field storing the bits it does not have: `RAW[0, 8] <- v[0, 4]` with
 * v = 0xF3 stored 0xF3, where 2.2 plans the value masked at its own width
 * (#2483) and the field must read 0x03.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Transpiler from "../../../../../Transpiler";
import MockFileSystem from "../../../../MockFileSystem";
import NodeFileSystem from "../../../../../../cnx/PARSE/1-Discover/NodeFileSystem";
import ToolchainDetector from "../../../../../../cnx/PARSE/2-Parse/preprocessor/ToolchainDetector";

/** The build machine's gcc, which builds and runs the stores */
const HOST_GCC = ToolchainDetector.fromPath("gcc", NodeFileSystem.instance)?.cc;

const SOURCE = `
bitmap32 WideStatus { A, B, ERR[8], Reserved[22] }
register Blk {
    0x00 w0c u32 RAW,
    0x04 w0c u32 RAW2,
    0x08 w0c WideStatus WIDE,
    0x0C w0c u16 HALF,
}
Blk B(0x40000000);
void narrowRange(u8 v) { B.RAW[0, 8] <- v[0, 4]; }
void narrowOffsetRange(u8 v) { B.RAW2[4, 8] <- v[2, 3]; }
void narrowField(u8 v) { B.WIDE.ERR <- v[0, 4]; }
void wholeWidth(u8 v) { B.HALF[4, 8] <- v; }
void constantField() { B.WIDE.ERR <- 0x5A; }
`;

/** Each case: the call, the member it writes, and the member it must hold */
const CASES = [
  ["narrowRange(0xF3)", "B__RAW", "0xFFFFFF03"],
  ["narrowOffsetRange(0xF3)", "B__RAW2", "0xFFFFF04F"],
  ["narrowField(0xF3)", "B__WIDE", "0xFFFFFC0F"],
  ["wholeWidth(0xA5)", "B__HALF", "0xFA5F"],
  ["constantField()", "B__WIDE", "0xFFFFFD6B"],
] as const;

/** `#define B__RAW (*(volatile uint32_t*)(0x40000000U))`, at a global */
const MEMBER_MACRO =
  /^#define (\w+) \(\*\(volatile (\w+)\*\)\(0x[0-9A-F]+U\)\)$/gm;

describe("w0c multi-bit writes, executed (ADR-072 Part 2)", () => {
  let mockFs: MockFileSystem;
  let directory: string;

  beforeEach(() => {
    mockFs = new MockFileSystem();
    // #1713: a `host` run reads <stdint.h> with the machine's own gcc
    if (HOST_GCC !== undefined) mockFs.addFile(HOST_GCC, "");
    directory = mkdtempSync(join(tmpdir(), "cnx-w0c-"));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it.skipIf(HOST_GCC === undefined)(
    "writes each field's value and 1 in every other bit",
    async () => {
      const transpiler = new Transpiler(
        { input: "", outDir: "", noCache: true, target: "host" },
        mockFs,
      );
      const result = (
        await transpiler.transpile({ kind: "source", source: SOURCE })
      ).files[0];
      expect(result.success).toBe(true);

      const globals: string[] = [];
      const header = (result.headerCode ?? "").replaceAll(
        MEMBER_MACRO,
        (_line, name: string, type: string) => {
          globals.push(`${type} g_${name};`);
          return `extern ${type} g_${name};\n#define ${name} (*(volatile ${type}*)(&g_${name}))`;
        },
      );
      expect(globals).toHaveLength(4);
      const include = /^#include "([^"]+)"$/m.exec(result.code);
      expect(include).not.toBeNull();
      writeFileSync(join(directory, include![1]), header);
      writeFileSync(join(directory, "stores.c"), result.code);
      writeFileSync(
        join(directory, "main.c"),
        [
          "#include <stdio.h>",
          `#include "${include![1]}"`,
          ...globals,
          "int main(void) {",
          ...CASES.map(
            ([call, member]) =>
              `    ${call}; printf("%llX\\n", (unsigned long long)${member});`,
          ),
          "    return 0;",
          "}",
        ].join("\n"),
      );
      const program = join(directory, "stores");
      execFileSync(HOST_GCC!, [
        "-std=c99",
        "-Wall",
        "-Werror",
        "-o",
        program,
        join(directory, "stores.c"),
        join(directory, "main.c"),
      ]);

      const read = execFileSync(program, { encoding: "utf-8" })
        .trim()
        .split("\n");
      expect(read).toEqual(
        CASES.map(([, , expected]) => expected.replace(/^0x/, "")),
      );
    },
  );
});
