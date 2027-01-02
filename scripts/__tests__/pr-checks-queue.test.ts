import { describe, expect, it } from "vitest";

import WorkflowFile from "./WorkflowFile";

interface IStep {
  name?: string;
  uses?: string;
  if?: string;
  run?: string;
}

interface IJob {
  if?: string;
  "runs-on"?: string;
  needs?: string | string[];
  "continue-on-error"?: boolean;
  steps?: IStep[];
}

interface IWorkflow {
  on?: unknown;
  concurrency: {
    group: string;
    "cancel-in-progress"?: boolean;
    queue?: string;
  };
  jobs: Record<string, IJob>;
}

const workflow = WorkflowFile.read<IWorkflow>("pr-checks.yml");

/**
 * The AArch64 suite runs in its own workflow, under its own concurrency group
 * -- a job waiting on an offline runner must not hold `pr-checks.yml`'s shared
 * queue slot. Both files therefore repeat the trusted predicate, the
 * cross-toolchains step and the setup block, so every gate below reads both
 * and cannot pass one while the other drifts.
 */
const arm64 = WorkflowFile.read<IWorkflow>("arm64.yml");

/**
 * The shared queue protects the self-hosted runners, so a run must be in it
 * exactly when it can reach them. Both decisions are written as the same
 * expression in several places -- Actions has no way to define one once for
 * `concurrency:` and every `runs-on:` -- so this pins every copy to the queue's.
 * A fork run in the shared queue could fill it; a trusted run outside it
 * overlaps the others on the runners.
 *
 * The predicate may be written either beside the runner or above the whole
 * job: `runs-on:` with the expression inline, or a `runs-on:` that names one
 * self-hosted machine plus the job's own `if:` -- which is what `sonar` does,
 * and what the AArch64 job does. What may never happen in the base branch's
 * files is a placement on a self-hosted machine outside that predicate. This
 * pins routing only, not the trust boundary: a fork runs its own copy of the
 * workflow files, so the boundary is the fork-PR approval policy
 * (docs/fork-pull-requests.md, #2856), not this test.
 */
describe("pr-checks.yml queue and runners agree on which runs are trusted", () => {
  /**
   * The group names differ (`pr-checks`, `arm64-suite`) because the two
   * suites may run at once; the predicate inside them must not.
   */
  const groupOf = (name: string): RegExp =>
    new RegExp(
      "^\\$\\{\\{ \\((?<trusted>.+)\\) && '" +
        name +
        "' \\|\\| format\\('" +
        name +
        "-fork-\\{0\\}', github\\.event\\.pull_request\\.number\\) \\}\\}$",
    );
  const trusted =
    groupOf("pr-checks").exec(workflow.concurrency.group)?.groups?.trusted ??
    "";

  it("gives the AArch64 suite its own queue, under the same predicate", () => {
    const group = groupOf("arm64-suite").exec(arm64.concurrency.group);
    expect(group?.groups?.trusted).toBe(trusted);
    expect(arm64.concurrency.queue).toBe("max");
    expect(arm64.concurrency["cancel-in-progress"]).toBe(false);
  });

  it("queues trusted runs in one shared group, waiting rather than replacing", () => {
    expect(trusted).not.toBe("");
    expect(workflow.concurrency.queue).toBe("max");
    expect(workflow.concurrency["cancel-in-progress"]).toBe(false);
  });

  /**
   * Which `runs-on:` values can place a run on one of this repository's own
   * machines. The runner inventory is not readable here, so the rule runs the
   * other way: GitHub's hosted images are named by their own label families
   * (`ubuntu-*`, `macos-*`, `windows-*`), and anything else -- `self-hosted`,
   * or a custom label like the AArch64 box's `arm64`, which is registered with
   * `--no-default-labels` and so answers nothing else -- is a machine someone
   * has to own.
   */
  const hostedLabel = /^(?:ubuntu|macos|windows)(?:[-.\d]|$)/;

  it("sends a run to the self-hosted runners only under the queue's predicate", () => {
    const selectsRunner = `\${{ (${trusted}) && 'self-hosted' || 'ubuntu-24.04' }}`;
    const offenders = [...Object.entries(workflow.jobs)].filter((entry) => {
      const job = entry[1];
      // The predicate written into the runner selection: agrees by construction.
      if (job["runs-on"] === selectsRunner) return false;
      // A hosted image reaches none of the repository's machines, so it
      // cannot overlap the queue's protection whatever the job's `if:` says.
      const runner = job["runs-on"] ?? "";
      if (hostedLabel.test(runner)) return false;
      // A self-hosted placement is clean only under the queue's own predicate.
      return job.if !== trusted;
    });

    expect(offenders.map((entry) => entry[0])).toEqual([]);
  });

  it("places nothing on the AArch64 box outside that predicate", () => {
    const offenders = Object.entries(arm64.jobs).filter((entry) => {
      const job = entry[1];
      // A hosted image reaches none of the repository's machines, so it
      // cannot overlap the queue's protection whatever the job's `if:` says.
      const runner = job["runs-on"] ?? "";
      if (hostedLabel.test(runner)) return false;
      // A self-hosted placement is clean only under the queue's own predicate.
      return job.if !== trusted;
    });

    expect(offenders.map((entry) => entry[0])).toEqual([]);
  });

  it("places no job of any pull_request workflow on a non-hosted runner outside the predicate", () => {
    const selectsRunner = `\${{ (${trusted}) && 'self-hosted' || 'ubuntu-24.04' }}`;
    const triggeredByPullRequest = (on: unknown): boolean => {
      if (typeof on === "string") return on === "pull_request";
      if (Array.isArray(on)) return on.includes("pull_request");
      return typeof on === "object" && on !== null && "pull_request" in on;
    };
    const offenders: string[] = [];
    for (const fileName of WorkflowFile.names()) {
      const each = WorkflowFile.read<IWorkflow>(fileName);
      if (!triggeredByPullRequest(each.on)) continue;
      for (const [jobId, job] of Object.entries(each.jobs)) {
        if (job["runs-on"] === selectsRunner) continue;
        const runner = job["runs-on"] ?? "";
        if (hostedLabel.test(runner)) continue;
        if (job.if === trusted) continue;
        offenders.push(`${fileName}: ${jobId}`);
      }
    }

    expect(offenders).toEqual([]);
  });

  it("keeps the AArch64 suite out of this file's jobs, where it would share the queue", () => {
    expect(Object.keys(workflow.jobs)).not.toContain("arm64");
  });
});

/**
 * A superseded run cancels itself in `supersede`, and holds that job until the
 * cancellation lands. That only keeps the run's work from starting if every
 * other job waits for `supersede`, directly or through its own needs.
 */
describe("pr-checks.yml starts nothing before the superseded-run check", () => {
  function needsOf(job: IJob): string[] {
    if (job.needs === undefined) return [];
    return Array.isArray(job.needs) ? job.needs : [job.needs];
  }

  function reachesSupersede(name: string, seen: Set<string>): boolean {
    if (name === "supersede") return true;
    if (seen.has(name)) return false;
    seen.add(name);
    return needsOf(workflow.jobs[name]).some((need) =>
      reachesSupersede(need, seen),
    );
  }

  it("has a supersede job that needs nothing", () => {
    expect(workflow.jobs.supersede).toBeDefined();
    expect(needsOf(workflow.jobs.supersede)).toEqual([]);
  });

  it("makes every other job wait for it", () => {
    const unguarded = Object.keys(workflow.jobs).filter(
      (name) => !reachesSupersede(name, new Set()),
    );

    expect(unguarded).toEqual([]);
  });
});

const installsIn = (job?: IJob): IStep[] =>
  (job?.steps ?? []).filter(
    (step) => step.uses === "./.github/actions/cross-toolchains",
  );

/**
 * A GitHub-hosted runner is a fresh VM with no cross compiler, and a fork's
 * run is the one that lands on it. Each job below transpiles or compiles for
 * a cross target, so each installs the toolchains through the one composite
 * action; the X64 fleet has them already, the AArch64 machine does not:
 * - lint: the scope-context matrix transpiles every fixture, and one pinned
 *   to cortex-m7 reads its headers with arm-none-eabi-gcc's preprocessor
 * - integration: the target matrix compiles every fixture for a Cortex-M and
 *   an AVR
 * - unit-tests: the example tests transpile and compile the Cortex-M examples
 * - cli-tests: the CLI smoke transpiles examples/nucleo-f446re/blink.cnx
 * - c-validation: cppcheck and clang-tidy take what they are told of a file's
 *   target from the compiler for it, and stop without that compiler (#1811)
 * - arm64.yml's job: the first two of those suites on the AArch64 machine,
 *   which nothing has provisioned, so it cannot be assumed to match the fleet
 *   the suite describes
 * Without the step, each of them fails every fork run, which is how #2500's
 * and #2501's first runs failed (E0516: no C preprocessor was found).
 */
describe("pr-checks.yml gives a GitHub-hosted run the cross toolchains", () => {
  it.each(["lint", "integration", "unit-tests", "cli-tests", "c-validation"])(
    "installs them in %s",
    (jobId) => {
      expect(installsIn(workflow.jobs[jobId])).toHaveLength(1);
    },
  );

  it("installs them in arm64.yml's job, ungated", () => {
    // The X64 fleet has the toolchains and a fork's hosted run does not, which
    // is why `pr-checks.yml` gates the step on `runner.environment`; the
    // AArch64 box has never had them, so gating there would skip the very
    // cells the box exists to compile, and the preflight could not say so.
    expect(installsIn(arm64.jobs.arm64)).toHaveLength(1);
    expect(installsIn(arm64.jobs.arm64)[0]?.if).toBeUndefined();
  });

  it("carries no step that only a GitHub-hosted runner could run", () => {
    // `runner.environment == 'github-hosted'` cannot hold on this box, so
    // such a step is dead weight there -- and the `#1421` reasoning that
    // gates `Cache npm dependencies` in `pr-checks.yml` is about a cache
    // that only an ephemeral VM needs.
    const dead = Object.entries(arm64.jobs).flatMap(([jobId, job]) =>
      (job.steps ?? [])
        .filter((step) => (step["if"] ?? "").includes("runner.environment"))
        .map((step) => `${jobId}: ${step["name"] ?? step["uses"]}`),
    );

    expect(dead).toEqual([]);
  });
});

describe("pr-checks.yml makes C static analysis block a merge", () => {
  it("does not mark c-validation continue-on-error", () => {
    expect(workflow.jobs["c-validation"]?.["continue-on-error"]).not.toBe(true);
  });

  it("fails all-checks-passed when c-validation fails", () => {
    const verify = (workflow.jobs["all-checks-passed"]?.steps ?? []).find(
      (step) => step.name === "Verify all jobs succeeded",
    );
    expect(verify?.run).toContain(
      '[ "${{ needs.c-validation.result }}" != "success" ] && echo "❌ C Static Analysis" && FAILED=1',
    );
  });
});
