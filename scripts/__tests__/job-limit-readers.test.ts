/**
 * The tools that start workers of their own take their number from CNX_JOBS, or
 * start none.
 *
 * Two settings each: one alone could be the default of the machine the test
 * runs on, and then it would pass with nothing reading the setting.
 */

import { createRequire } from "node:module";

import HarnessRun from "./HarnessRun";
import ScriptRun from "./ScriptRun";

/** No fixture is in it, so the harness says its number of workers and ends. */
const NO_FIXTURES = "docs/decisions";

describe("the integration harness", () => {
  it.each([
    { jobs: "2", extra: [], workers: 2 },
    { jobs: "3", extra: [], workers: 3 },
    { jobs: "3", extra: ["--jobs", "2"], workers: 2 },
  ])(
    "starts $workers workers for CNX_JOBS=$jobs and $extra",
    ({ jobs, extra, workers }) => {
      const { output } = HarnessRun.of(
        [NO_FIXTURES, "--transpile-only", ...extra],
        { CNX_JOBS: jobs },
      );
      expect(output).toContain(`Workers: ${workers} parallel`);
    },
  );
});

describe("vitest", () => {
  function configured(jobs: string | undefined): string {
    const print =
      'import config from "./vitest.config.ts"; console.log("workers:", config.test.maxWorkers);';
    return ScriptRun.of(
      process.execPath,
      ["--import", "tsx", "--input-type=module", "-e", print],
      { env: { ...process.env, CNX_JOBS: jobs } },
    ).output;
  }

  it.each([
    { jobs: "2", workers: "2" },
    { jobs: "3", workers: "3" },
    // Its own default, which differs between a run and watch mode.
    { jobs: undefined, workers: "undefined" },
  ])("is held to $workers workers for CNX_JOBS=$jobs", ({ jobs, workers }) => {
    expect(configured(jobs)).toContain(`workers: ${workers}\n`);
  });
});

describe("the formatter's jest", () => {
  it("runs its tests in its own process, as the one job the gate counts it as", () => {
    const load = createRequire(import.meta.url);
    expect(load("../../prettier-plugin/jest.config.js").maxWorkers).toBe(1);
  });
});
