/**
 * Unit tests for CppcheckControl: a cppcheck that misses an error or a warning
 * fails the check, for every target and language. A stand-in plays it.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import CppcheckBatches from "../validate-c/CppcheckBatches";
import CppcheckControl from "../validate-c/CppcheckControl";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TargetMatrix from "../TargetMatrix";
import type IGeneratedFile from "../types/IGeneratedFile";
import StandIns from "./StandIns";
import TargetToolchain from "../../src/cnx/utils/TargetToolchain";

const matrix = new TargetMatrix(NodeFileSystem.instance);

/** The catalog's row for a target the build machine's compiler covers. */
const HOST = {
  row: matrix
    .catalogRows()
    .find((row) => TargetMatrix.cellName(row) === TargetMatrix.HOST)!,
  toolchain: TargetToolchain.BUILD_MACHINE,
};

const FILES: readonly IGeneratedFile[] = [
  "/corpus/a.test.c",
  "/corpus/b.test.c",
  "/corpus/a.test.cpp",
].map((path) => StandIns.file(path, "any", { compiler: HOST }));

/** Runs the control with a cppcheck that reports the files `isFound` picks. */
async function run(isFound: (source: string) => boolean) {
  const { runner, calls } = StandIns.runner((args) =>
    isFound(readFileSync(args.at(-1)!, "utf-8"))
      ? StandIns.end({ status: 1, stderr: "probe:1:1: error: a finding" })
      : null,
  );
  const report = await CppcheckControl.run(runner, FILES);
  return { calls, report };
}

describe("CppcheckControl", () => {
  it("passes a cppcheck that reports each file", async () => {
    const { report } = await run(() => true);
    expect(report).toEqual({ failures: [], skipped: [] });
  });

  // A control with other arguments says nothing about the run it is there for
  it("gives cppcheck the arguments of each batch", async () => {
    const batches = StandIns.runner(() => null);
    await CppcheckBatches.run(batches.runner, FILES);
    const optionsOf = (calls: readonly (readonly string[])[]) => [
      ...new Set(
        calls.map((call) =>
          call.filter((argument) => !/\.(?:c|cpp)$/.test(argument)).join(" "),
        ),
      ),
    ];
    const { calls } = await run(() => true);
    expect(optionsOf(calls)).toEqual(optionsOf(batches.calls));
    expect(optionsOf(calls)).toHaveLength(2);
  });

  // Without `--error-exitcode` it exits 0 whatever it finds, and without
  // `--enable=warning` it reports errors alone
  it.each<[string, (source: string) => boolean, string]>([
    ["errors", (source) => !source.includes("cells"), "an index out of bounds"],
    ["warnings", (source) => source.includes("cells"), "a sizeof of a sizeof"],
    ["anything", () => false, "an index out of bounds, a sizeof of a sizeof"],
  ])(
    "fails a cppcheck that does not report %s",
    async (_what, isFound, faults) => {
      const message = `it passes a file with each of these faults: ${faults}. So its silence about the other files says nothing`;
      expect((await run(isFound)).report.failures).toEqual([
        { tool: "cppcheck", file: "control, C for host", message },
        { tool: "cppcheck", file: "control, C++ for host", message },
      ]);
    },
  );
});
