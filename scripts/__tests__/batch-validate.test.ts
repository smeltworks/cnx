/**
 * `validate:c` as a program, on a machine that has not every tool: a check that
 * did not run is never reported as passed (#1811).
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

  it("says that everything passed when it did", () => {
    StandIns.program(dir, "flawfinder", "exit 0");
    const run = validate("--tool", "flawfinder");
    expect(run.status).toBe(0);
    expect(run.stdout.trimEnd().split("\n").at(-1)).toBe(
      "All static analysis checks passed",
    );
  });
});
