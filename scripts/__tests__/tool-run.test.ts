/**
 * Unit tests for ToolRun: a tool that did not do its work fails, whatever it
 * printed, and one that is slow or broken is not a missing one.
 */
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import IProcessRunner from "../types/IProcessRunner";
import ToolRun from "../validate-c/ToolRun";

const COMMAND = {
  tool: "a-tool",
  file: "a.test.c",
  command: "a-tool",
  args: ["a.test.c"],
};

function end(how: Partial<IExecFailure>): IExecFailure {
  return {
    message: "ended",
    stdout: "",
    stderr: "",
    status: undefined,
    signal: undefined,
    ...how,
  };
}

/** What a run fails with, when `findings` picks nothing out of its output. */
function failures(
  how: IExecFailure | null,
  findings: (failure: IExecFailure) => string | null = () => null,
) {
  return ToolRun.failures({ run: async () => how }, COMMAND, findings);
}

describe("ToolRun", () => {
  it("passes a run that exited 0", async () => {
    expect(await failures(null, () => "never asked")).toEqual([]);
  });

  it("reports the findings of a run that exited 1", async () => {
    const found = end({ status: 1, stdout: "a finding" });
    expect(await failures(found, (failure) => failure.stdout!)).toEqual([
      { tool: "a-tool", file: "a.test.c", message: "a finding" },
    ]);
  });

  it("passes a run whose findings do not fail the check", async () => {
    expect(await failures(end({ status: 1 }))).toEqual([]);
  });

  it("fails a run with findings to report, even when there is no text", async () => {
    expect(await failures(end({ status: 1 }), () => "")).toHaveLength(1);
  });

  it.each<[string, Partial<IExecFailure>]>([
    ["crashed", { status: 139 }],
    ["exited with the status of a broken install", { status: 127 }],
    ["was stopped", { signal: "SIGTERM" }],
    ["did not start", {}],
  ])("fails a run that %s, with what it printed", async (_what, how) => {
    const [failure, ...others] = await failures(
      end({ ...how, message: "how it ended", stderr: "what it printed" }),
    );
    expect(others).toEqual([]);
    expect(failure!.message).toBe("how it ended\nwhat it printed");
  });

  it("gives a tool half an hour, so that only one that hangs is stopped", async () => {
    const calls: unknown[][] = [];
    const runner: IProcessRunner = {
      run: async (...call) => {
        calls.push(call);
        return null;
      },
    };
    await ToolRun.failures(runner, COMMAND, () => null);
    await ToolRun.run(runner, "other", ["b"]);
    expect(calls).toEqual([
      ["a-tool", ["a.test.c"], 30 * 60 * 1000],
      ["other", ["b"], 30 * 60 * 1000],
    ]);
  });

  it("shows stdout when a tool that did not finish left stderr empty", () => {
    expect(ToolRun.unfinished(end({ stdout: "half a report\n" }))).toBe(
      "ended\nhalf a report",
    );
  });

  describe("isInstalled", () => {
    let dir: string;

    function program(name: string, body: string): void {
      const path = join(dir, name);
      writeFileSync(path, `#!/bin/sh\n${body}\n`, "utf-8");
      chmodSync(path, 0o755);
    }

    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), "cnx-tool-run-"));
      vi.stubEnv("PATH", `${dir}:${process.env.PATH}`);
    });

    afterEach(() => {
      vi.unstubAllEnvs();
      rmSync(dir, { recursive: true, force: true });
    });

    it("is true for a program that runs", () => {
      program("a-tool", "exit 0");
      expect(ToolRun.isInstalled("a-tool")).toBe(true);
    });

    it("is true for a program that is broken", () => {
      program("a-tool", "exit 127");
      expect(ToolRun.isInstalled("a-tool")).toBe(true);
    });

    it("is false for a program that is not there", () => {
      expect(ToolRun.isInstalled("a-tool")).toBe(false);
    });
  });
});
