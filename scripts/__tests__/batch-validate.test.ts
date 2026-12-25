/**
 * `validate:c` as a program: its exit status is the answer that CI and the gate
 * read, and a check that did not run is never reported as passed (#1811).
 */
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import SourceModule from "../utils/SourceModule";
import StandIns from "./StandIns";

describe("batch-validate.ts", () => {
  let dir: string;

  /** Run it where the only programs are the ones a test put into `dir`. */
  function validate(...args: readonly string[]): SpawnSyncReturns<string> {
    return spawnSync(
      process.execPath,
      ["--import", "tsx", "scripts/batch-validate.ts", ...args],
      {
        cwd: SourceModule.rootDir,
        encoding: "utf-8",
        env: { ...process.env, PATH: dir },
      },
    );
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-batch-validate-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it.each([
    ["clang-tidy", "clang-tidy"],
    ["misra", "cppcheck"],
  ])(
    "fails --tool %s on a machine without %s",
    (tool: string, program: string) => {
      const run = validate("--tool", tool);
      expect(run.stderr).toContain(`Error: ${program} is not installed`);
      expect(run.status).toBe(1);
    },
  );

  it("names the checks that a run of all of them had to leave out", () => {
    StandIns.program(dir, "flawfinder", "exit 0");
    const run = validate();
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    expect(run.stdout.trimEnd().split("\n").at(-1)).toBe(
      "The checks that ran passed. Not installed, so not run: cppcheck, clang-tidy, misra",
    );
  });

  // The tool of a check can be there while the targets' compilers are not
  it("fails when it cannot start", () => {
    StandIns.program(dir, "cppcheck", "exit 0");
    const run = validate("--tool", "cppcheck");
    expect(run.stderr).toContain(
      "Error: the target matrix cannot compile for every target",
    );
    expect(run.status).toBe(1);
  });

  it("fails for a finding, and prints it", () => {
    StandIns.program(dir, "flawfinder", 'echo "a finding"; exit 1');
    const run = validate("--tool", "flawfinder");
    expect(run.stderr).toMatch(
      /^FAIL \[flawfinder\] \d+ files\n {2}a finding\n/,
    );
    expect(run.status).toBe(1);
  });

  it("says that everything passed when it did", () => {
    StandIns.program(dir, "flawfinder", "exit 0");
    const run = validate("--tool", "flawfinder");
    expect(run.status).toBe(0);
    expect(run.stdout.trimEnd().split("\n").at(-1)).toBe(
      "All static analysis checks passed",
    );
  });
});
