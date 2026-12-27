#!/usr/bin/env tsx
/**
 * Runs the test runner from a checkout that has no transpiler bundle (#2563).
 *
 * CI downloads `dist/` before every job that runs the tests, so no job ever
 * starts from a checkout with no bundle. That is the case #2563 lived in: a
 * fresh clone or worktree. `bin/cnx.js` runs the sources through `tsx` when
 * there is no bundle, and says nothing, so every launch of cnx was several
 * times slower with no word of why. The unit tests check DistBundle's
 * decisions on their own. This check deletes the bundle, runs the real runner
 * on one folder of tests, and requires that:
 *
 * - the runner builds the bundle before it launches cnx, and says so
 *   (`DistBundle.ensure`),
 * - every test passes, and
 * - the bundle is there when the run has ended.
 *
 * Whatever the run did, this check leaves a bundle behind it: the checks that
 * come after it launch cnx as well.
 */

import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";

import DistBundle from "./DistBundle";
import SourceModule from "./utils/SourceModule";
import ToolProcess from "./utils/ToolProcess";

const root = SourceModule.rootDir;
const tests = "tests/adr-034";
const bundle = join(root, "dist", "index.js");
const buildNotice = "dist/index.js does not exist. Building it...";

rmSync(join(root, "dist"), { recursive: true, force: true });

const env: NodeJS.ProcessEnv = {
  ...process.env,
  FORCE_COLOR: "0",
  NO_COLOR: "1",
};
// With it a run accepts a stale bundle, and this one must not
delete env.CNX_SKIP_DIST_REBUILD;

const run = ToolProcess.run(
  process.execPath,
  ["--import", "tsx", join(root, "scripts", "run-tests.ts"), tests],
  { cwd: root, env },
);
const output = `${run.stdout}${run.stderr}`;

const problems: string[] = [];
if (run.status !== 0) {
  problems.push(`the runner ${run.end}`);
}
if (!/^\d+ tests passed/m.test(output)) {
  problems.push("the runner did not say how many tests passed");
}
if (!output.includes(buildNotice)) {
  problems.push(`the runner did not say "${buildNotice}"`);
}
if (!existsSync(bundle)) {
  problems.push("dist/index.js does not exist after the run");
}

if (problems.length > 0) {
  console.error(
    `Running ${tests} from a checkout with no bundle failed: ${problems.join("; ")}.`,
  );
  console.error(output.split("\n").slice(-40).join("\n"));
}
// The checks after this one need the bundle, whatever this run did about it
DistBundle.ensure(root);
if (problems.length > 0) {
  process.exit(1);
}
console.log(
  `${tests} ran from a checkout with no bundle: the runner built the bundle before it launched cnx, and every test passed.`,
);
