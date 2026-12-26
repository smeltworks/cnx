/**
 * Unit tests for ClangTidy: what it is run with, and which of its ends fail
 * the check. A stand-in plays clang-tidy, so they need none.
 */
import { describe, expect, it } from "vitest";

import IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import IProcessRunner from "../types/IProcessRunner";
import ClangTidy from "../validate-c/ClangTidy";

const FILE = "/corpus/a/a.test.c";

/** Runs it on `FILE`, with a clang-tidy that ends as `end` says. */
async function run(end: Partial<IExecFailure> | null, useCpp = false) {
  const calls: (readonly string[])[] = [];
  const runner: IProcessRunner = {
    run: async (command, args) => {
      calls.push([command, ...args]);
      return end === null
        ? null
        : {
            message: "how it ended",
            stdout: "",
            stderr: "",
            status: undefined,
            signal: undefined,
            ...end,
          };
    },
  };
  const failures = await ClangTidy.run(runner, FILE, "/corpus/include", useCpp);
  return { calls, failures };
}

describe("ClangTidy", () => {
  it("passes a file it exits 0 for", async () => {
    expect((await run(null)).failures).toEqual([]);
  });

  it.each([
    ["-std=c99", false],
    ["-std=c++14", true],
  ])("reads a file with %s", async (standard, useCpp) => {
    expect((await run(null, useCpp)).calls).toEqual([
      [
        "clang-tidy",
        FILE,
        "--",
        standard,
        "-I",
        "/corpus/include",
        "-I",
        "/corpus/a",
      ],
    ]);
  });

  it("reports the errors on stderr, and not the lines around them", async () => {
    const stderr = "note\na.c:1:1: error: bad\nwarning: odd\n";
    const failures = (await run({ status: 1, stderr })).failures;
    expect(failures).toEqual([
      { tool: "clang-tidy", file: FILE, message: "a.c:1:1: error: bad" },
    ]);
  });

  // Neither prints a line with `error:` in it, and both used to pass
  it.each<[string, Partial<IExecFailure>]>([
    ["crashed on", { status: 139, stderr: "PLEASE submit a bug report" }],
    ["ran out of time on", { signal: "SIGTERM" }],
  ])("fails a file it %s", async (_what, end) => {
    const failures = (await run(end)).failures;
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ tool: "clang-tidy", file: FILE });
    expect(failures[0]!.message).toBe(
      ["how it ended", ...(end.stderr ? [end.stderr] : [])].join("\n"),
    );
  });
});
