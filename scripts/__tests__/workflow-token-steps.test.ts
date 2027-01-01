import { describe, expect, it } from "vitest";

import WorkflowFile from "./WorkflowFile";
import WorkflowTokens from "./WorkflowTokens";

type TPermissions = Record<string, string> | string;

interface IStep {
  id?: string;
  name?: string;
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
  env?: Record<string, unknown>;
}

interface IJob {
  permissions?: TPermissions;
  env?: Record<string, unknown>;
  steps?: IStep[];
}

interface IWorkflow {
  permissions?: TPermissions;
  env?: Record<string, unknown>;
  jobs: Record<string, IJob>;
}

/** One job of one workflow */
interface IPlace {
  /** `<workflow file> :: <job>` */
  name: string;
  job: IJob;
  workflow: IWorkflow;
}

const INSTALL_WITH_SCRIPTS_OFF = "npm ci --ignore-scripts";

/**
 * What else may run before a step that holds a token, as the workflow writes
 * it. A command is here because it was read and runs nothing of a package's
 * or of the checkout's.
 */
const MAY_RUN_BEFORE: Record<string, string[]> = {
  "sonar.yml :: scan": [
    [
      "actual=$(git rev-parse HEAD)",
      'if [ "$actual" != "$HEAD_SHA" ]; then',
      '  echo "::error::checked out $actual, PR Quality Checks ran on $HEAD_SHA"',
      "  exit 1",
      "fi",
    ].join("\n"),
  ],
};

const workflows = WorkflowFile.names().map((fileName) => ({
  fileName,
  workflow: WorkflowFile.read<IWorkflow>(fileName),
}));

const places: IPlace[] = workflows.flatMap((each) =>
  Object.entries(each.workflow.jobs).map(([jobName, job]) => ({
    name: `${each.fileName} :: ${jobName}`,
    job,
    workflow: each.workflow,
  })),
);

function stepsOf(place: IPlace): IStep[] {
  return place.job.steps ?? [];
}

function actionOf(step: IStep): string | undefined {
  return step.uses?.split("@")[0];
}

/** An action in this repository: its code is the checkout's */
function isLocalAction(step: IStep): boolean {
  return step.uses?.startsWith(".") ?? false;
}

function runsTheRepository(step: IStep): boolean {
  return step.run !== undefined || isLocalAction(step);
}

/** What the job's own token may write. A job with no block takes the workflow's. */
function jobTokenWrites(place: IPlace): string[] {
  const permissions = place.job.permissions ?? place.workflow.permissions;
  if (typeof permissions === "string") {
    return permissions === "write-all" ? ["everything"] : [];
  }
  return Object.entries(permissions ?? {})
    .filter(([, level]) => level === "write")
    .map(([permission]) => permission)
    .sort((left, right) => left.localeCompare(right));
}

/** The ids of the steps that make a GitHub App's token */
function mintingSteps(place: IPlace): string[] {
  return stepsOf(place)
    .filter((step) => actionOf(step) === "actions/create-github-app-token")
    .flatMap((step) => (step.id ? [step.id] : []));
}

function writes(place: IPlace): string[] {
  const minted = mintingSteps(place).length > 0 ? ["app token"] : [];
  return [...jobTokenWrites(place), ...minted];
}

/** Whether `value` is given, by name, a token of this job that can write */
function gives(value: unknown, place: IPlace): boolean {
  return (
    (jobTokenWrites(place).length > 0 && WorkflowTokens.jobToken(value)) ||
    mintingSteps(place).some((id) => WorkflowTokens.fromStep(value, id))
  );
}

/**
 * Whether a step holds a token that can write. It does when it is given one by
 * name. It does in any job that may ask for an OIDC token, because every step
 * of that job may ask. And an action of someone else's does in a job whose own
 * token can write, because an action takes that token without being given it.
 */
function holds(step: IStep, place: IPlace): boolean {
  const ownToken = jobTokenWrites(place);
  return (
    gives({ env: step.env, with: step.with, run: step.run }, place) ||
    ownToken.includes("id-token") ||
    (ownToken.length > 0 && step.uses !== undefined && !isLocalAction(step))
  );
}

function label(step: IStep): string {
  return step.name ?? step.uses ?? step.run ?? "";
}

/** Whether a checkout leaves in `.git/config` a token that can write */
function leavesWritingToken(step: IStep, place: IPlace): boolean {
  if (
    actionOf(step) !== "actions/checkout" ||
    step.with?.["persist-credentials"] === false
  ) {
    return false;
  }
  const token = step.with?.token;
  if (token === undefined) {
    return jobTokenWrites(place).length > 0;
  }
  // A token that is not the job's own is an app's or a person's: it can write.
  return gives(token, place) || !WorkflowTokens.jobToken(token);
}

/** Where a job leaves a token that can write for every one of its steps */
function leftForEveryStep(place: IPlace): string[] {
  const inEnv = [
    gives(place.job.env, place) ? ["the job's env"] : [],
    gives(place.workflow.env, place) ? ["the workflow's env"] : [],
  ].flat();
  const inGitConfig = stepsOf(place)
    .filter((step) => leavesWritingToken(step, place))
    .map((step) => `.git/config, by "${label(step)}"`);
  return [...inEnv, ...inGitConfig];
}

/** What a job runs before its last step that holds a token, that holds none */
function before(place: IPlace): IStep[] {
  const steps = stepsOf(place);
  const last = steps.map((step) => holds(step, place)).lastIndexOf(true);
  return steps
    .slice(0, Math.max(last, 0))
    .filter((step) => runsTheRepository(step) && !holds(step, place));
}

function mayRunBefore(step: IStep, place: IPlace): boolean {
  const command = step.run?.trim();
  return (
    command === INSTALL_WITH_SCRIPTS_OFF ||
    (command !== undefined &&
      (MAY_RUN_BEFORE[place.name] ?? []).includes(command))
  );
}

function named(found: IPlace[], what: (place: IPlace) => string[]): string[] {
  return found.flatMap((place) =>
    what(place).map((each) => `${place.name}: ${each}`),
  );
}

/**
 * #2859: a package's install script runs with everything its job can reach,
 * and it can rewrite what a later step runs, an action's files included. So
 * wherever a job's token can write, the token goes to the steps that are named
 * here and to no other, and before the last of them the job runs nothing of a
 * package's or of the checkout's.
 */
describe("workflows — a job with a token that can write", () => {
  it("states its permissions: every workflow does, so none takes the repository's default", () => {
    expect(
      workflows
        .filter((each) => each.workflow.permissions === undefined)
        .map((each) => each.fileName),
    ).toEqual([]);
  });

  it("is one of these, with what it can write", () => {
    expect(
      places
        .filter((place) => writes(place).length > 0)
        .map((place) => `${place.name}: ${writes(place).join(", ")}`),
    ).toEqual([
      "backlog-order.yml :: order: app token",
      "pr-checks.yml :: supersede: actions",
      "pr-checks.yml :: deploy-coverage: id-token, pages",
      "project-sync.yml :: sync: app token",
      "publish.yml :: publish: id-token",
      "publish.yml :: release: contents",
      "publish.yml :: attribute: issues, pull-requests",
      "sonar.yml :: scan: statuses",
    ]);
  });

  it("gives the token to a step by name: not to the job's env, the workflow's, or .git/config", () => {
    expect(named(places, leftForEveryStep)).toEqual([]);
  });

  it("runs a command with the token in these steps and in no other", () => {
    expect(
      named(places, (place) =>
        stepsOf(place)
          .filter((step) => runsTheRepository(step) && holds(step, place))
          .map(label),
      ),
    ).toEqual([
      "backlog-order.yml :: order: Order the Backlog column",
      "project-sync.yml :: sync: Sync item status",
      "publish.yml :: publish: Publish to npm",
      "publish.yml :: attribute: Attribute issues and pull requests to this release",
      "sonar.yml :: scan: Resolve what to analyze",
      "sonar.yml :: scan: Check coverage artifact exists",
      "sonar.yml :: scan: Report the outcome on the analyzed commit",
    ]);
  });

  it("runs nothing of a package's or the checkout's before the last of them, but an install with scripts off", () => {
    expect(
      named(places, (place) =>
        before(place)
          .filter((step) => !mayRunBefore(step, place))
          .map(label),
      ),
    ).toEqual([]);
  });

  it("does run something before it in these, so the rule above has something to hold", () => {
    expect(
      places
        .filter((place) => before(place).length > 0)
        .map((place) => place.name),
    ).toEqual([
      "backlog-order.yml :: order",
      "publish.yml :: attribute",
      "sonar.yml :: scan",
    ]);
    expect(Object.keys(MAY_RUN_BEFORE)).toEqual(["sonar.yml :: scan"]);
  });
});
