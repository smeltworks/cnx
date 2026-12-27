/**
 * Unit tests for ClangTidy: what it is run with, and which of its ends fail
 * the check. A stand-in plays clang-tidy, except where the question is what the
 * real one makes of an option.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import type IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TargetMatrix from "../TargetMatrix";
import type IGeneratedFile from "../types/IGeneratedFile";
import ProcessPool from "../utils/ProcessPool";
import ClangArguments from "../validate-c/ClangArguments";
import ClangTidy from "../validate-c/ClangTidy";
import ToolRun from "../validate-c/ToolRun";
import StandIns from "./StandIns";
import TargetToolchain from "../../src/cnx/utils/TargetToolchain";

const matrix = new TargetMatrix(NodeFileSystem.instance);

const FILE = "/corpus/a/a.test.c";
const HOST_FILE = StandIns.file(FILE, "any", {
  compiler: {
    row: matrix
      .allRows()
      .find((row) => TargetMatrix.cellName(row) === TargetMatrix.HOST)!,
    toolchain: TargetToolchain.BUILD_MACHINE,
  },
});

/** What clang-tidy 18 writes about a file it cannot compile. */
const BROKEN: Partial<IExecFailure> = {
  status: 1,
  stdout: `${FILE}:2:10: error: 'no.h' file not found [clang-diagnostic-error]
    2 | #include "no.h"
      |          ^~~~~~
${FILE}:4:1: error: unknown type name 'word' [clang-diagnostic-error]
`,
  stderr: `2 errors generated.
Error while processing ${FILE}.
Found compiler error(s).
`,
};

const ERRORS = [
  `${FILE}:2:10: error: 'no.h' file not found [clang-diagnostic-error]`,
  `${FILE}:4:1: error: unknown type name 'word' [clang-diagnostic-error]`,
].join("\n");

/** Runs it on `file`, with a clang-tidy that ends as `how` says. */
async function run(
  how: Partial<IExecFailure> | null,
  changes: Partial<IGeneratedFile> = {},
) {
  const file = { ...HOST_FILE, ...changes };
  const { runner, calls } = StandIns.runner(() =>
    how === null ? null : StandIns.end(how),
  );
  const report = await ClangTidy.run(runner, file, "/corpus/include");
  return { calls, file, report };
}

function problem(message: string) {
  return { tool: "clang-tidy", file: FILE, message };
}

describe("ClangTidy", () => {
  it("passes a file it exits 0 for", async () => {
    expect((await run(null)).report).toEqual({ failures: [], skipped: [] });
  });

  it("reads a file with the arguments of its target and the corpus's folders", async () => {
    const { calls, file } = await run(null);
    expect(calls).toEqual([
      [
        "clang-tidy",
        FILE,
        "--config={}",
        "--checks=clang-diagnostic-*,clang-analyzer-*",
        "--",
        ...ClangArguments.of(file),
        "-I",
        "/corpus/include",
        "-I",
        "/corpus/a",
      ],
    ]);
  });

  // The control's files are in another folder, so it would not see the setting
  it.skipIf(ToolRun.versionOf("clang-tidy") === null)(
    "reads no `.clang-tidy` file above a generated file",
    async () => {
      const dir = mkdtempSync(join(tmpdir(), "cnx-clang-tidy-"));
      try {
        writeFileSync(join(dir, ".clang-tidy"), "ExtraArgs: [-ferror-limit=1]");
        const path = join(dir, "a.test.c");
        writeFileSync(path, "word one;\nword other;\n");
        const file = { ...HOST_FILE, path };
        const report = await ClangTidy.run(new ProcessPool(1), file, dir);
        expect(report.failures).toHaveLength(1);
        expect(report.failures[0]!.message.split("\n")).toEqual([
          expect.stringContaining("a.test.c:1:1: error: unknown type"),
          expect.stringContaining("a.test.c:2:1: error: unknown type"),
        ]);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );

  // #1811: the errors are on stdout, and stderr has only their number
  it("fails a file it reports errors in, with the errors", async () => {
    expect((await run(BROKEN)).report).toEqual({
      failures: [problem(ERRORS)],
      skipped: [],
    });
  });

  it("searches the fixture project's include folders too", async () => {
    const { calls } = await run(null, {
      includeDirs: ["/project/vendor", "/project/sdk"],
    });
    expect(calls[0]).toEqual(
      expect.arrayContaining([
        "-I",
        "/corpus/a",
        "-I",
        "/project/vendor",
        "-I",
        "/project/sdk",
      ]),
    );
  });

  it("searches the folders that the test runner lists the file with", async () => {
    const { calls } = await run(null, { folders: ["/listed/a", "/listed/b"] });
    expect(calls[0]).toEqual(
      expect.arrayContaining(["-I", "/listed/a", "-I", "/listed/b"]),
    );
  });

  it("skips an uncompilable file it reports errors in, and says so", async () => {
    expect((await run(BROKEN, { uncompilable: true })).report).toEqual({
      failures: [],
      skipped: [problem(ERRORS)],
    });
  });

  // None of these prints a line with `error:` in it. The marker says that a
  // file may not compile, and not that clang-tidy may break on it.
  it.each<[string, Partial<IExecFailure>, string]>([
    [
      "crashes on",
      { status: 139, stderr: "PLEASE submit a bug report" },
      "how it ended\nPLEASE submit a bug report",
    ],
    ["runs out of time on", { signal: "SIGTERM" }, "how it ended"],
    ["fails on without a reason", { status: 1 }, "how it ended"],
    [
      "fails on for a reason of its own",
      { status: 1, stderr: "Error reading configuration" },
      "Error reading configuration",
    ],
  ])("fails a file it %s", async (_what, how, message) => {
    for (const uncompilable of [false, true]) {
      expect((await run(how, { uncompilable })).report).toEqual({
        failures: [problem(message)],
        skipped: [],
      });
    }
  });
});
