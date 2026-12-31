import { describe, expect, it } from "vitest";

import WorkflowFile from "./WorkflowFile";

interface IStep {
  run?: string;
  env?: Record<string, unknown>;
}

interface IJob {
  permissions?: Record<string, string> | string;
  steps?: IStep[];
}

interface IWorkflow {
  permissions?: Record<string, string> | string;
  jobs: Record<string, IJob>;
}

interface ISite {
  /** `<workflow file> :: <job>` */
  name: string;
  /** What the job runs before its last step that holds the token, in order */
  before: string[];
}

const JOB_TOKEN = /\bsecrets\.GITHUB_TOKEN\b|\bgithub\.token\b/;
const APP_TOKEN = /\bsteps\.[\w-]+\.outputs\.token\b/;
const RUNS_A_PACKAGE = /\b(npm|npx|yarn|pnpm|node|tsx)\b/;
const INSTALL_WITH_SCRIPTS_OFF = "npm ci --ignore-scripts";

function grantsAWrite(permissions: IJob["permissions"]): boolean {
  if (typeof permissions === "string") {
    return permissions === "write-all";
  }
  return Object.values(permissions ?? {}).includes("write");
}

/**
 * A step holds a token that can write when its environment is given a GitHub
 * App's token, or the job's own token in a job that is granted a write.
 */
function holdsWritingToken(
  step: IStep,
  job: IJob,
  workflow: IWorkflow,
): boolean {
  const given = JSON.stringify(step.env ?? null);
  return (
    APP_TOKEN.test(given) ||
    (JOB_TOKEN.test(given) &&
      grantsAWrite(job.permissions ?? workflow.permissions))
  );
}

function sitesOf(fileName: string): ISite[] {
  const workflow = WorkflowFile.read<IWorkflow>(fileName);
  return Object.entries(workflow.jobs).flatMap(([jobName, job]) => {
    const steps = job.steps ?? [];
    const holds = (step: IStep): boolean =>
      step.run !== undefined && holdsWritingToken(step, job, workflow);
    const last = steps.map(holds).lastIndexOf(true);
    if (last < 0) {
      return [];
    }
    const before = steps
      .slice(0, last)
      .flatMap((step) => (step.run && !holds(step) ? [step.run.trim()] : []));
    return [{ name: `${fileName} :: ${jobName}`, before }];
  });
}

const sites = WorkflowFile.names().flatMap(sitesOf);

/**
 * #2859: a package's install script runs with everything its job can reach,
 * and it can rewrite the files a later step runs. So a job that gives a token
 * that can write to one of its steps runs no package's code before that step:
 * it installs with scripts off, and runs none of the repository's scripts.
 */
describe("workflows — a job that gives one of its steps a token that can write", () => {
  it("is one of these", () => {
    expect(sites.map((site) => site.name)).toEqual([
      "backlog-order.yml :: order",
      "project-sync.yml :: sync",
      "publish.yml :: attribute",
      "sonar.yml :: scan",
    ]);
  });

  it("runs no package's code before that step, but an install with scripts off", () => {
    const offending = sites.flatMap((site) =>
      site.before
        .filter(
          (command) =>
            RUNS_A_PACKAGE.test(command) &&
            command !== INSTALL_WITH_SCRIPTS_OFF,
        )
        .map((command) => `${site.name}: ${command}`),
    );
    expect(offending).toEqual([]);
  });

  it("installs in two of them, so the rule above has something to hold", () => {
    expect(
      sites
        .filter((site) => site.before.includes(INSTALL_WITH_SCRIPTS_OFF))
        .map((site) => site.name),
    ).toEqual(["backlog-order.yml :: order", "publish.yml :: attribute"]);
  });
});
