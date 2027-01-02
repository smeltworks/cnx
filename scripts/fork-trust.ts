#!/usr/bin/env tsx
/**
 * Issue #2856: check (or set) the repository boundary that keeps an unapproved
 * fork pull request off this repository's persistent self-hosted runners.
 *
 * Usage:
 *   npm run fork-trust:check   - report the policy at each place, write nothing,
 *                                exit 1 if any place lets a fork run unapproved
 *   npm run fork-trust         - set every place to the required policy
 *
 * The workflow files cannot close this: a fork's pull request runs the fork's
 * own copy of them, so its `runs-on:` and job guards are its to edit, and it
 * can add a workflow file. The repository and organization fork-PR approval
 * policy is the boundary GitHub gives. With `all_external_contributors` a fork
 * run waits for a maintainer's approval before any job is scheduled.
 *
 * The trust model and the maintainer's approval procedure are in
 * docs/fork-pull-requests.md.
 */

import chalk from "chalk";

import ForkTrust from "./fork-trust/ForkTrust";

const USAGE = "Usage: fork-trust.ts [check|apply]";

const mode = ForkTrust.mode(process.argv[2]);

if (mode === undefined) {
  console.error(chalk.red(`Unknown mode "${process.argv[2] ?? ""}". ${USAGE}`));
  process.exit(2);
}

if (mode === "apply") {
  console.log("Setting the fork-PR approval policy at every place...");
}

const outcome = ForkTrust.run(mode);

for (const reading of outcome.readings) {
  const mark = ForkTrust.held(reading.policy)
    ? chalk.green("held")
    : chalk.red("open");
  console.log(
    `  ${mark}  ${reading.place.name}: ${ForkTrust.describe(reading.policy)}`,
  );
}

if (outcome.exitCode !== 0) {
  console.error(
    chalk.red(
      `A place still lets an unapproved fork run schedule a job on the self-hosted runners.\n` +
        `Required at every place: ${ForkTrust.REQUIRED_POLICY}\n` +
        "Run: npm run fork-trust",
    ),
  );
  process.exit(outcome.exitCode);
}

console.log(chalk.green("Fork PR workflows wait for approval everywhere."));
