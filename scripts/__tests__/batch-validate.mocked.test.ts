/**
 * What the command line of `validate:c` asks `ValidateC` for. The checks are
 * mocked: the real ones read every generated file of the repository, and write
 * what they remember of it.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type ICorpus from "../types/ICorpus";
import type IProcessRunner from "../types/IProcessRunner";
import type IValidateOptions from "../types/IValidateOptions";
import StandIns from "./StandIns";

const checks = vi.hoisted(() => ({
  run: vi.fn<
    (
      runner: IProcessRunner,
      corpus: ICorpus,
      options: IValidateOptions,
    ) => Promise<boolean>
  >(),
}));
vi.mock("../validate-c/ValidateC", () => ({ default: checks }));

describe("batch-validate.ts, with its checks mocked", () => {
  const argv = process.argv;
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-batch-validate-"));
    StandIns.program(dir, "cppcheck", "echo Cppcheck 0.0");
    vi.stubEnv("PATH", dir);
    vi.spyOn(console, "log").mockImplementation(() => {});
    checks.run.mockReset().mockResolvedValue(true);
    // The program runs when it is loaded, so each test loads it again
    vi.resetModules();
  });

  afterEach(() => {
    process.argv = argv;
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  // CI has no result of its own, and may not trust one of another run
  it.each([
    ["is not a full run", [], undefined, false],
    ["is one with --full", ["--full"], undefined, true],
    ["is one in CI", [], "true", true],
  ])("%s", async (_what, options, CI, full) => {
    process.argv = [
      ...["node", "batch-validate.ts", "--tool", "misra"],
      ...options,
    ];
    vi.stubEnv("CI", CI);
    await import("../batch-validate");
    expect(checks.run).toHaveBeenCalledTimes(1);
    expect(checks.run.mock.lastCall![2]).toEqual({ tools: ["misra"], full });
  });
});
