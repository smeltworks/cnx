/**
 * Unit tests for FixtureProgram: a fixture's own program is held to the CPU
 * time it uses, which does not depend on what else the machine does.
 */

import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import FixtureProgram from "../utils/FixtureProgram";
import ToolProcess from "../utils/ToolProcess";

describe("FixtureProgram", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cnx-fixture-program-"));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  function run(script: string) {
    const program = join(folder, "a program");
    writeFileSync(program, `#!/bin/sh\n${script}\n`, "utf-8");
    chmodSync(program, 0o755);
    return FixtureProgram.run(program);
  }

  it("has no failure for a program that exits 0, and keeps what it printed", () => {
    expect(run("echo 42")).toEqual({ stdout: "42\n", failure: null });
  });

  it("gives the exit status that says which check failed", () => {
    expect(run("echo 41; exit 3")).toEqual({
      stdout: "41\n",
      failure: "ended with exit status 3",
    });
  });

  it("names the signal of a crash", () => {
    expect(run("kill -FPE $$").failure).toBe("stopped by SIGFPE");
  });

  // At a hard limit the system sends SIGKILL, as it does without memory
  it("holds the program to 5 s of CPU time, by the soft limit alone", () => {
    const hard = ToolProcess.outputOf("sh", ["-c", "ulimit -H -t"]);
    expect(hard).not.toBe("5\n");
    expect(run("ulimit -S -t; ulimit -H -t").stdout).toBe(`5\n${hard}`);
  });

  it("says of a program that used it up that it did", () => {
    // What the system sends at the limit, without 5 s of work for this test
    expect(run("echo half; kill -XCPU $$")).toEqual({
      stdout: "half\n",
      failure: "used up its 5 s of CPU time, as an endless loop does",
    });
  });
});
