/**
 * The tools that start workers of their own take their number from CNX_JOBS, or
 * start none.
 *
 * Two settings each: one alone could be the default of the machine the test
 * runs on, and then it would pass with nothing reading the setting.
 */

import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
/** No fixture is in it, so the harness says its number of workers and ends. */
const NO_FIXTURES = "docs/decisions";

function run(jobs: string | undefined, args: string[]): string {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    FORCE_COLOR: "0",
    NO_COLOR: "1",
    CNX_SKIP_DIST_REBUILD: "1",
  };
  delete env.CNX_JOBS;
  if (jobs !== undefined) env.CNX_JOBS = jobs;
  const { stdout, stderr } = spawnSync(
    process.execPath,
    ["--import", "tsx", ...args],
    { cwd: repoRoot, encoding: "utf-8", env, timeout: 25_000 },
  );
  return `${stdout}${stderr}`;
}

describe("the integration harness", () => {
  const harness = ["scripts/test.ts", NO_FIXTURES, "--transpile-only"];

  it.each([
    { jobs: "2", extra: [], workers: 2 },
    { jobs: "3", extra: [], workers: 3 },
    { jobs: "3", extra: ["--jobs", "2"], workers: 2 },
  ])(
    "starts $workers workers for CNX_JOBS=$jobs and $extra",
    ({ jobs, extra, workers }) => {
      expect(run(jobs, [...harness, ...extra])).toContain(
        `Workers: ${workers} parallel`,
      );
    },
  );
});

describe("vitest", () => {
  const print = [
    "--input-type=module",
    "-e",
    'import config from "./vitest.config.ts"; console.log("workers:", config.test.maxWorkers);',
  ];

  it.each([
    { jobs: "2", workers: "2" },
    { jobs: "3", workers: "3" },
    // Its own default, which differs between a run and watch mode.
    { jobs: undefined, workers: "undefined" },
  ])("is held to $workers workers for CNX_JOBS=$jobs", ({ jobs, workers }) => {
    expect(run(jobs, print)).toContain(`workers: ${workers}\n`);
  });
});

describe("the formatter's jest", () => {
  it("runs its tests in its own process, as the one job the gate counts it as", () => {
    const load = createRequire(import.meta.url);
    expect(load("../../prettier-plugin/jest.config.js").maxWorkers).toBe(1);
  });
});
