#!/usr/bin/env tsx
/**
 * Runs `cnx` with the arguments it is given, for a shell script: as the tests
 * run it, so that the result does not depend on what a developer has installed.
 */

import ToolProcess from "./utils/ToolProcess";
import TranspilerLaunch from "./utils/TranspilerLaunch";

const run = TranspilerLaunch.run(
  TranspilerLaunch.COMMAND,
  process.argv.slice(2),
  process.cwd(),
);
process.stdout.write(run.stdout);
process.stderr.write(run.stderr);
process.exitCode = ToolProcess.statusOf("cnx", run);
