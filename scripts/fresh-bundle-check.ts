#!/usr/bin/env tsx
/**
 * Runs the integration harness from a checkout that has no transpiler bundle
 * (#2563).
 *
 * CI downloads `dist/` before every job that runs the harness, so no job ever
 * started from a checkout with no bundle. That was the case #2563 lived in: a
 * fresh clone or worktree, where every transpile silently went through
 * `npx tsx` and a full run took more than an hour. The unit tests check
 * DistBundle's decisions on their own. This check runs the real harness, with
 * parallel workers, after deleting the bundle, and requires that:
 *
 * - the main process builds the bundle before it forks, and says so
 *   (`scripts/test.ts` calls `TestUtils.ensureTranspilerBundle()`), and
 * - every fixture passes. A worker that finds no bundle stops, so a missing
 *   build-before-fork makes the run fail here rather than for the next person
 *   with a fresh checkout.
 *
 * `--transpile-only` keeps it to the transpile path, which is the one the
 * bundle serves.
 */

import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import JobLimit from "./utils/JobLimit";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const fixtures = "tests/adr-034";
// Never one: with a single job the harness forks no worker, and a worker that
// finds no bundle is what this check is about.
const jobs = Math.max(2, Math.min(4, JobLimit.of(process.env.CNX_JOBS)));
const buildNotice = "dist/index.js does not exist. Building it...";

rmSync(join(root, "dist"), { recursive: true, force: true });

const env: NodeJS.ProcessEnv = {
  ...process.env,
  FORCE_COLOR: "0",
  NO_COLOR: "1",
};
delete env.CNX_SKIP_DIST_REBUILD;

const run = spawnSync(
  process.execPath,
  [
    "--import",
    "tsx",
    join(root, "scripts", "test.ts"),
    fixtures,
    "--transpile-only",
    "--jobs",
    String(jobs),
  ],
  { cwd: root, encoding: "utf-8", env },
);
const output = `${run.stdout ?? ""}${run.stderr ?? ""}`;

const problems: string[] = [];
if (run.status !== 0) {
  problems.push(`the harness exited ${run.status ?? run.signal}`);
}
if (!output.includes(buildNotice)) {
  problems.push(`the harness did not say "${buildNotice}"`);
}
if (!existsSync(join(root, "dist", "index.js"))) {
  problems.push("dist/index.js does not exist after the run");
}

if (problems.length > 0) {
  console.error(
    `Running ${fixtures} from a checkout with no bundle failed: ${problems.join("; ")}.`,
  );
  console.error(output.split("\n").slice(-40).join("\n"));
  process.exit(1);
}
console.log(
  `${fixtures} ran from a checkout with no bundle: the bundle was built before the workers forked, and every fixture passed.`,
);
