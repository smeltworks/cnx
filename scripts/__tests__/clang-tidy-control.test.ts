/**
 * Unit tests for ClangTidyControl: a clang-tidy that misses an error, or that
 * reads a file for another target, fails the check. A stand-in plays it.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { describe, expect, it } from "vitest";

import type IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TargetMatrix from "../TargetMatrix";
import type IGeneratedFile from "../types/IGeneratedFile";
import type ITargetCompiler from "../types/ITargetCompiler";
import CLANG_ERRORS from "../validate-c/CLANG_ERRORS";
import ClangTidyControl from "../validate-c/ClangTidyControl";
import StandIns from "./StandIns";
import TargetToolchain from "../../src/cnx/utils/TargetToolchain";

const matrix = new TargetMatrix(NodeFileSystem.instance);

const ERROR: IExecFailure = StandIns.end({
  status: 1,
  stdout: "probe:1:1: error: int_bits\n",
  stderr: "1 error generated.\n",
});

/** The catalog's row for a target the build machine's compiler covers. */
const HOST: ITargetCompiler = {
  row: matrix
    .catalogRows()
    .find((row) => TargetMatrix.cellName(row) === TargetMatrix.HOST)!,
  toolchain: TargetToolchain.BUILD_MACHINE,
};

const FILES: readonly IGeneratedFile[] = [
  "a.test.c",
  "b.test.c",
  "a.test.cpp",
].map((path) => StandIns.file(path, "any", { compiler: HOST }));

/** Runs the control with a clang-tidy that ends as `endOf` says of a source. */
async function run(endOf: (source: string) => IExecFailure | null) {
  const { runner, calls } = StandIns.runner((args) =>
    endOf(readFileSync(args[0]!, "utf-8")),
  );
  const report = await ClangTidyControl.run(runner, FILES, "/corpus/include");
  return { calls, report };
}

function isRight(source: string): boolean {
  return source === TargetMatrix.modelProbeSource(HOST.row);
}

describe("ClangTidyControl", () => {
  it("passes a clang-tidy that reports the wrong file and not the right one", async () => {
    const { report } = await run((source) => (isRight(source) ? null : ERROR));
    expect(report).toEqual({ failures: [], skipped: [] });
  });

  it("reads the same files for each target and language in use", async () => {
    const { calls } = await run((source) => (isRight(source) ? null : ERROR));
    const languages = calls.map((call) => call[call.indexOf("-x") + 1]);
    const inC = languages.filter((language) => language === "c");
    const inCpp = languages.filter((language) => language === "c++");
    // The right file, one for each error, and the false static assertion
    expect(inC).toHaveLength(Object.keys(CLANG_ERRORS).length + 2);
    expect(inCpp).toHaveLength(inC.length);
    expect(languages).toHaveLength(inC.length + inCpp.length);
    for (const call of calls) expect(call[0]).toBe("clang-tidy");
  });

  // What #1811 found: every error was missed, and the check passed
  it("fails a clang-tidy that reports nothing", async () => {
    const { report } = await run(() => null);
    expect(report.failures).toMatchObject([
      { tool: "clang-tidy", file: "control, C for host" },
      { tool: "clang-tidy", file: "control, C++ for host" },
    ]);
    expect(report.failures[0]!.message).toContain("implicit-int");
  });

  // clang calls some of them warnings, and which ones depends on its version
  it.each([...Object.keys(CLANG_ERRORS), "a false static assertion"])(
    "fails a clang-tidy that passes a file with %s",
    async (fault) => {
      const line = CLANG_ERRORS[fault] ?? "_Static_assert(sizeof(int) == 3";
      const { report } = await run((source) =>
        isRight(source) || source.startsWith(line) ? null : ERROR,
      );
      expect(report.failures).toHaveLength(2);
      for (const { message } of report.failures) {
        expect(message).toBe(
          `it passes a file with each of these faults: ${fault}. So its silence about the other files says nothing`,
        );
      }
    },
  );

  it("fails a clang-tidy that reads a file for another target", async () => {
    const { report } = await run(() => ERROR);
    expect(report.failures).toHaveLength(2);
    expect(report.failures[0]!.message).toBe(
      "it fails a file that says of the target what the catalog does:\nprobe:1:1: error: int_bits",
    );
  });

  it("leaves nothing behind", async () => {
    const { calls } = await run(() => null);
    expect(existsSync(dirname(calls[0]![1]!))).toBe(false);
  });
});
