/**
 * Unit tests for CppcheckBatches: which files share a run, and what each run
 * is told about their target. Stand-ins play cppcheck and the compilers.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import type IGccToolchain from "../../src/cnx/utils/types/IGccToolchain";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TargetMatrix from "../TargetMatrix";
import type IGeneratedFile from "../types/IGeneratedFile";
import ProcessPool from "../utils/ProcessPool";
import CppcheckBatches from "../validate-c/CppcheckBatches";
import ToolRun from "../validate-c/ToolRun";
import StandIns from "./StandIns";
import TargetToolchain from "../../src/cnx/utils/TargetToolchain";

const matrix = new TargetMatrix(NodeFileSystem.instance);

/** What makes cppcheck exit 1 for a finding, and which ones it looks for. */
const COUNTS = ["--error-exitcode=1", "--enable=warning,performance"];

describe("CppcheckBatches", () => {
  let dir: string;

  /** What each run was over and told, and what the check reports. */
  async function run(
    files: readonly IGeneratedFile[],
    endOf: (args: readonly string[]) => IExecFailure | null = () => null,
  ) {
    const { runner, calls } = StandIns.runner(endOf);
    const report = await CppcheckBatches.run(runner, files);
    const runs = calls.map((call) => ({
      command: call[0],
      cpp: call.includes("--language=c++"),
      standards: call.filter((argument) => argument.startsWith("--std=")),
      counts: call.filter((argument) => /^--(?:enable|error)/.test(argument)),
      macros: call.filter((argument) => argument.startsWith("-D")),
      headers: call.filter((argument) => argument.startsWith("/headers/")),
      files: call.filter((argument) => argument.startsWith("/corpus/")),
    }));
    return { report, runs };
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-cppcheck-batches-"));
    StandIns.program(
      dir,
      "gcc",
      `if echo "$*" | grep -q -- '-dM'; then
  echo '#define __SIZEOF_INT__ 4'
else
  {
    echo '#include <...> search starts here:'
    echo ' /headers/host'
    echo 'End of search list.'
  } >&2
fi`,
    );
    const compiler = (
      define: string,
      headers: string,
    ) => `if echo "$*" | grep -q -- '-dM'; then
  echo "#define ${define}"
else
  {
    echo '#include <...> search starts here:'
    echo ' /headers/${headers}'
    echo 'End of search list.'
  } >&2
fi`;
    StandIns.program(dir, "one-gcc", compiler("__ARM_ONE 1", "one"));
    StandIns.program(dir, "other-gcc", compiler("__AVR_OTHER 2", "other"));
    vi.stubEnv("PATH", `${dir}:${process.env.PATH}`);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  it("checks each target's files with its macros, in the language they are in", async () => {
    const { report, runs } = await run([
      StandIns.file("/corpus/a.test.c", "one"),
      StandIns.file("/corpus/b.test.c", "other"),
      StandIns.file("/corpus/c.test.c", "one"),
      StandIns.file("/corpus/d.test.c", "one", { language: "cpp" }),
      StandIns.file("/corpus/a.test.cpp", "one"),
    ]);
    expect(runs).toEqual([
      {
        command: "cppcheck",
        cpp: false,
        standards: ["--std=c99"],
        counts: COUNTS,
        macros: ["-D__SIZEOF_INT__=4", "-D__ARM_ONE=1"],
        headers: ["/headers/one"],
        files: ["/corpus/a.test.c", "/corpus/c.test.c"],
      },
      {
        command: "cppcheck",
        cpp: false,
        standards: ["--std=c99"],
        counts: COUNTS,
        macros: ["-D__SIZEOF_INT__=4", "-D__AVR_OTHER=2"],
        headers: ["/headers/other"],
        files: ["/corpus/b.test.c"],
      },
      {
        command: "cppcheck",
        cpp: true,
        standards: ["--std=c++14"],
        counts: COUNTS,
        macros: ["-D__SIZEOF_INT__=4", "-D__ARM_ONE=1"],
        headers: ["/headers/one"],
        files: ["/corpus/d.test.c", "/corpus/a.test.cpp"],
      },
    ]);
    expect(report).toEqual({ failures: [], skipped: [] });
  });

  // Without that folder it reads no line of the header, and does not say so
  it("gives a Cortex target's files ARM's header, as the MISRA analysis does", async () => {
    const file = StandIns.file("/corpus/a.test.c", "one");
    const toolchain = StandIns.toolchain("one", true);
    const { runner, calls } = StandIns.runner(() => null);
    await CppcheckBatches.run(runner, [
      { ...file, compiler: { ...file.compiler, toolchain } },
    ]);
    const [folder, , define] = TargetMatrix.cmsisArguments(toolchain);
    expect(folder).toBe("-I");
    expect(define).toBe("-D__PROGRAM_START");
    expect(calls[0]!.join(" ")).toContain(
      TargetMatrix.cmsisArguments(toolchain).join(" "),
    );
  });

  // Files with this ending were left out, and two valid ones have it
  // With them it reads the hand-written headers of `tests/include`, and each
  // folder of tests becomes a batch of its own
  it("is not given the folders that the test runner lists a file with", async () => {
    const { runner, calls } = StandIns.runner(() => null);
    await CppcheckBatches.run(runner, [
      StandIns.file("/corpus/a.test.c", "one", { folders: ["/listed/a"] }),
      StandIns.file("/corpus/b.test.c", "one", { folders: ["/listed/b"] }),
    ]);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual(
      expect.arrayContaining(["/corpus/a.test.c", "/corpus/b.test.c"]),
    );
    expect(calls[0]!.join(" ")).not.toContain("/listed/");
  });

  it("leaves out no file for its name", async () => {
    const path = "/corpus/preserve-on-error.test.c";
    expect((await run([StandIns.file(path, "one")])).runs).toMatchObject([
      { files: [path] },
    ]);
  });

  // #1811: without the target's header folder cppcheck skips <avr/io.h> and
  // silently analyzes SREG and cli() as undeclared names. The canary uses a
  // syntax error under the header's guard: the missing header leaves the guard
  // undefined and cppcheck sees the error, while a header it read defines the
  // guard and skips it. `#error` is no canary: cppcheck ignored it under
  // `#ifndef` even with the header missing.
  it.skipIf(ToolRun.versionOf("cppcheck") === null)(
    "reads AVR's own headers so SREG and cli() are declarations",
    async () => {
      const toolchain = matrix.toolchainFor("atmega328p");
      if (typeof toolchain === "string") return;
      const avrGcc = `${toolchain.driverPrefix}gcc`;
      if (spawnSync(avrGcc, ["--version"]).status !== 0) return;
      const row = matrix
        .allRows()
        .find((candidate) => candidate.name === "atmega328p")!;
      const probeDir = mkdtempSync(join(tmpdir(), "cnx-avr-cppcheck-"));
      try {
        const path = join(probeDir, "probe.test.c");
        writeFileSync(
          path,
          [
            "#include <avr/io.h>",
            "#ifndef _AVR_IO_H_",
            "int broken = ;",
            "#endif",
            "void f(void) { SREG = 0; }",
            "",
          ].join("\n"),
          "utf-8",
        );
        const file = StandIns.file(path, "avr", {
          compiler: {
            row,
            toolchain: toolchain as IGccToolchain,
          },
        });
        const report = await CppcheckBatches.run(new ProcessPool(1), [file]);
        expect(report).toEqual({ failures: [], skipped: [] });
      } finally {
        rmSync(probeDir, { recursive: true, force: true });
      }
    },
  );

  it.skipIf(ToolRun.versionOf("cppcheck") === null)(
    "reads the host's own headers, for C and C++",
    async () => {
      const host = matrix
        .allRows()
        .find(
          (candidate) => TargetMatrix.cellName(candidate) === TargetMatrix.HOST,
        );
      if (host === undefined) return;
      // The stand-in gcc above has no real search paths: ask the real host
      // compiler, so cppcheck is given the folders the build machine uses.
      vi.stubEnv("PATH", process.env.PATH!.replace(`${dir}:`, ""));
      const probeDir = mkdtempSync(join(tmpdir(), "cnx-host-cppcheck-"));
      try {
        for (const language of ["c", "cpp"] as const) {
          const path = join(probeDir, `probe.test.${language}`);
          writeFileSync(
            path,
            [
              "#include <string.h>",
              "#ifndef _STRING_H",
              "int broken = ;",
              "#endif",
              "void f(void) { }",
              "",
            ].join("\n"),
            "utf-8",
          );
          const file = StandIns.file(path, "host", {
            language,
            compiler: {
              row: host,
              toolchain: TargetToolchain.BUILD_MACHINE,
            },
          });
          const report = await CppcheckBatches.run(new ProcessPool(1), [file]);
          expect(report).toEqual({ failures: [], skipped: [] });
        }
      } finally {
        rmSync(probeDir, { recursive: true, force: true });
      }
    },
  );

  it("fails with what a batch printed, and names its target", async () => {
    const files = [
      StandIns.file("/corpus/a.test.c", "one"),
      StandIns.file("/corpus/a.test.cpp", "other"),
    ];
    const { report } = await run(files, (args) =>
      args.includes("--language=c++")
        ? StandIns.end({ status: 1, stderr: "a.test.cpp:1:1: error: bad" })
        : null,
    );
    expect(report).toEqual({
      failures: [
        {
          tool: "cppcheck-cpp",
          file: "1 files, C++ for other",
          message: "a.test.cpp:1:1: error: bad",
        },
      ],
      skipped: [],
    });
  });
});
