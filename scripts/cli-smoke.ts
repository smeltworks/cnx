#!/usr/bin/env tsx
/**
 * Runs the built CLI, `node dist/index.js`, on an example. The gate and CI both
 * run this script.
 *
 * It writes into `examples/` on purpose. The committed output of the examples
 * was compared by nothing, and it drifted. Written in place, a difference shows
 * in the working tree, which the gate and CI look at afterwards.
 *
 * #1450: the output is removed first, and the header is asked for too. A file
 * that is there proves only that some run wrote it. With the write of the header
 * suppressed, this check passed on the committed file.
 *
 * `examples/teensy4` includes `<Arduino.h>`, which only its build's database
 * finds. The owner chose a program that needs none (#2746), and #2750 tests
 * teensy4 against a real core.
 */

import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";

import SourceModule from "./utils/SourceModule";
import ToolProcess from "./utils/ToolProcess";
import TranspilerEnvironment from "./utils/TranspilerEnvironment";

const EXAMPLE = "examples/nucleo-f446re/blink";
const outputs = [`${EXAMPLE}.c`, `${EXAMPLE}.h`];
const inProject = (path: string): string => join(SourceModule.rootDir, path);

for (const output of outputs) rmSync(inProject(output), { force: true });

const run = ToolProcess.run(
  process.execPath,
  [inProject("dist/index.js"), `${EXAMPLE}.cnx`],
  { cwd: SourceModule.rootDir, env: TranspilerEnvironment.variables() },
);
process.stdout.write(run.stdout);
process.stderr.write(run.stderr);

const problems = outputs
  .filter((output) => !existsSync(inProject(output)))
  .map((output) => `it did not write ${output}`);
if (run.status !== 0) problems.unshift(`the CLI ${run.end}`);
if (problems.length > 0) {
  console.error(`Running the CLI on ${EXAMPLE}.cnx: ${problems.join("; ")}.`);
  process.exitCode = 1;
}
