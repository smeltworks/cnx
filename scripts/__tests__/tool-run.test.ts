/**
 * Unit tests for ToolRun: a tool that found something or did not do its work
 * fails, with everything it printed, and one that is slow or broken is not a
 * missing one.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import IProcessRunner from "../types/IProcessRunner";
import ToolRun from "../validate-c/ToolRun";
import StandIns from "./StandIns";

const COMMAND = {
  tool: "a-tool",
  file: "a.test.c",
  command: "a-tool",
  args: ["a.test.c"],
};

function failures(how: Partial<IExecFailure> | null) {
  const { runner } = StandIns.runner(() =>
    how === null ? null : StandIns.end(how),
  );
  return ToolRun.failures(runner, COMMAND);
}

describe("ToolRun", () => {
  it("passes a run that exited 0", async () => {
    expect(await failures(null)).toEqual([]);
  });

  // #1811: clang-tidy writes what it found to stdout and only a count to
  // stderr, cppcheck writes what it found to stderr, and a reader that took
  // the first stream with text in it saw the count alone
  it.each<[string, Partial<IExecFailure>, string]>([
    ["stdout", { stdout: "a finding\n" }, "a finding"],
    ["stderr", { stderr: "a finding\n" }, "a finding"],
    [
      "both",
      { stdout: "\na finding\n\n", stderr: "1 error generated.\n" },
      "a finding\n1 error generated.",
    ],
    ["neither", {}, "how it ended"],
  ])("fails a run that exited 1 with text on %s", async (_what, how, text) => {
    expect(await failures({ status: 1, ...how })).toEqual([
      { tool: "a-tool", file: "a.test.c", message: text },
    ]);
  });

  it.each<[string, Partial<IExecFailure>]>([
    ["crashed", { status: 139 }],
    ["exited with the status of a broken install", { status: 127 }],
    ["was stopped", { signal: "SIGTERM" }],
    ["did not start", {}],
  ])("fails a run that %s, with what it printed", async (_what, how) => {
    expect(
      await failures({ ...how, stdout: "half a report\n", stderr: "a crash" }),
    ).toEqual([
      {
        tool: "a-tool",
        file: "a.test.c",
        message: "how it ended\nhalf a report\na crash",
      },
    ]);
  });

  it("gives a tool half an hour, so that only one that hangs is stopped", async () => {
    const calls: unknown[][] = [];
    const runner: IProcessRunner = {
      run: async (...call) => {
        calls.push(call);
        return null;
      },
    };
    await ToolRun.failures(runner, COMMAND);
    await ToolRun.run(runner, "other", ["b"]);
    expect(calls).toEqual([
      ["a-tool", ["a.test.c"], 30 * 60 * 1000],
      ["other", ["b"], 30 * 60 * 1000],
    ]);
  });

  describe("versionOf", () => {
    let dir: string;

    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), "cnx-tool-run-"));
      vi.stubEnv("PATH", `${dir}:${process.env.PATH}`);
    });

    afterEach(() => {
      vi.unstubAllEnvs();
      rmSync(dir, { recursive: true, force: true });
    });

    it("is what a program says of itself", () => {
      StandIns.program(
        dir,
        "a-tool",
        '[ "$*" = --version ] && echo "A tool 1.2"',
      );
      expect(ToolRun.versionOf("a-tool")).toBe("A tool 1.2");
    });

    // It is there, so that its runs fail and say why
    it("is empty for a program that is broken", () => {
      StandIns.program(dir, "a-tool", "exit 127");
      expect(ToolRun.versionOf("a-tool")).toBe("");
    });

    it("is null for a program that is not there", () => {
      expect(ToolRun.versionOf("a-tool")).toBeNull();
    });
  });
});
