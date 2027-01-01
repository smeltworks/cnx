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

function report(readings: ReturnType<typeof ForkTrust.check>): boolean {
  for (const reading of readings) {
    const holds = ForkTrust.held(reading.policy);
    const mark = holds ? chalk.green("held") : chalk.red("open");
    console.log(
      `  ${mark}  ${reading.place.name}: ${ForkTrust.describe(reading.policy)}`,
    );
  }
  return ForkTrust.open(readings).length === 0;
}

const mode = process.argv[2] ?? "check";

if (mode !== "check" && mode !== "apply") {
  console.error(chalk.red(`Unknown mode "${mode}". ${USAGE}`));
  process.exit(2);
}

if (mode === "apply") {
  console.log("Setting the fork-PR approval policy at every place...");
  const after = ForkTrust.apply();
  report(after);
  if (ForkTrust.open(after).length > 0) {
    console.error(
      chalk.red(
        `Fork workflows are still open to unapproved runs. Required: ${ForkTrust.REQUIRED_POLICY}`,
      ),
    );
    process.exit(1);
  }
  console.log(chalk.green("Fork PR workflows wait for approval everywhere."));
} else if (report(ForkTrust.check())) {
  console.log(chalk.green("Fork PR workflows wait for approval everywhere."));
} else {
  console.error(
    chalk.red(
      `An unapproved fork run can schedule a job on the self-hosted runners.\n` +
        `Required at every place: ${ForkTrust.REQUIRED_POLICY}\n` +
        "Run: npm run fork-trust",
    ),
  );
  process.exit(1);
}
