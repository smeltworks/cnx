import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

import WorkflowFile from "./WorkflowFile";

interface IStep {
  name?: string;
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
  env?: Record<string, unknown>;
}

interface IJob {
  needs?: string | string[];
  permissions?: Record<string, string>;
  env?: Record<string, unknown>;
  steps?: IStep[];
}

interface IWorkflow {
  permissions?: Record<string, string>;
  env?: Record<string, unknown>;
  jobs: Record<string, IJob>;
}

const publish = WorkflowFile.read<IWorkflow>("publish.yml");
const jobs = Object.entries(publish.jobs);

const NPM_TOKEN = "${{ secrets.NPM_TOKEN }}";
const GITHUB_TOKEN = "${{ secrets.GITHUB_TOKEN }}";

/** The actions a job that holds a credential may run: GitHub's own, and the release's. */
const ACTIONS_BESIDE_A_CREDENTIAL = [
  "actions/download-artifact",
  "actions/setup-node",
  "softprops/action-gh-release",
];

function stepsOf(job: IJob): IStep[] {
  return job.steps ?? [];
}

function mentions(value: unknown, text: string): boolean {
  return JSON.stringify(value ?? null).includes(text);
}

function grants(job: IJob, permission: string): boolean {
  return job.permissions?.[permission] === "write";
}

function actionOf(step: IStep): string | undefined {
  return step.uses?.split("@")[0];
}

function packs(step: IStep): boolean {
  return /\bnpm pack\b/.test(step.run ?? "");
}

function proves(step: IStep): boolean {
  return step.name === "Prove this job holds no credential";
}

function checkouts(job: IJob): IStep[] {
  return stepsOf(job).filter((step) => actionOf(step) === "actions/checkout");
}

/**
 * A job holds a credential when it can publish: the npm token, the right to
 * ask for an OIDC token, or the right to write the repository's contents.
 */
function holdsCredential(job: IJob): boolean {
  return (
    mentions(job, NPM_TOKEN) ||
    grants(job, "id-token") ||
    grants(job, "contents")
  );
}

const credentialJobs = jobs.filter(([, job]) => holdsCredential(job));
const codeJobs = jobs.filter(([, job]) => !holdsCredential(job));
const publishJobs = jobs.filter(([, job]) => mentions(job, NPM_TOKEN));
const packJobs = jobs.filter(([, job]) => stepsOf(job).some(packs));

function onlyJob(found: [string, IJob][]): IJob {
  expect(found.map(([name]) => name)).toHaveLength(1);
  return found[0][1];
}

/** The variables the pack job's proof step names, as the step writes them. */
const provenAbsent =
  /for name in ([A-Z_ ]+); do/
    .exec(stepsOf(packJobs[0]?.[1] ?? {}).find(proves)?.run ?? "")?.[1]
    .split(" ") ?? [];

const scratch: string[] = [];

afterAll(() => {
  for (const folder of scratch) {
    rmSync(folder, { recursive: true, force: true });
  }
});

/**
 * Runs the pack job's own proof step as the runner does (`bash -e`), in a new
 * repository, with `variables` added to an environment that holds no
 * credential and `gitConfig` written to the repository's configuration.
 */
function proofExit(
  variables: Record<string, string>,
  gitConfig: [string, string][] = [],
): number | null {
  const proof = stepsOf(onlyJob(packJobs)).find(proves);
  expect(proof?.run).toBeDefined();
  const folder = mkdtempSync(join(tmpdir(), "publish-proof-"));
  scratch.push(folder);
  const env = {
    PATH: process.env.PATH,
    HOME: folder,
    GIT_CONFIG_NOSYSTEM: "1",
    ...variables,
  };
  expect(spawnSync("git", ["init", "-q"], { cwd: folder, env }).status).toBe(0);
  for (const [key, value] of gitConfig) {
    const set = spawnSync("git", ["config", key, value], { cwd: folder, env });
    expect(set.status).toBe(0);
  }
  return spawnSync("bash", ["-e", "-c", proof?.run ?? "exit 99"], {
    cwd: folder,
    env,
  }).status;
}

/**
 * #2859: `npm publish` in a folder runs `prepublishOnly`, and that runs the
 * build and every test fixture. With the npm token in that step's environment,
 * `id-token: write` on its job and the job's write token left in `.git/config`
 * by the checkout, any build script or fixture could read all three. So the
 * code and the credentials are in different jobs: one packs, one publishes
 * what was packed. Each assertion names what it keeps apart.
 */
describe("publish.yml — repository code and publish credentials never share a job", () => {
  it("grants no permission at the workflow level: a job with no block of its own gets none", () => {
    expect(publish.permissions).toEqual({});
    expect(mentions(publish.env, "secrets.")).toBe(false);
  });

  it("holds the npm token and the OIDC permission in one job, the one that publishes", () => {
    const job = onlyJob(publishJobs);
    expect(grants(job, "id-token")).toBe(true);
    expect(job.permissions).toEqual({ "id-token": "write" });
    for (const [, other] of jobs.filter(([, each]) => each !== job)) {
      expect(grants(other, "id-token")).toBe(false);
    }
  });

  it("puts the npm token in the environment of the publish step alone", () => {
    const job = onlyJob(publishJobs);
    const holders = stepsOf(job).filter((step) => mentions(step, NPM_TOKEN));
    expect(holders).toHaveLength(1);
    expect(holders[0].env).toEqual({ NODE_AUTH_TOKEN: NPM_TOKEN });
    expect(mentions(job.env, "secrets.")).toBe(false);
  });

  it("names two secrets, each once, in whatever way a workflow can spell one", () => {
    const written = JSON.stringify(publish);
    expect(written.match(/\bsecrets\b|\bgithub\.token\b/g)).toEqual([
      "secrets",
      "secrets",
    ]);
    expect(written.split(NPM_TOKEN)).toHaveLength(2);
    expect(written.split(GITHUB_TOKEN)).toHaveLength(2);
  });

  it("puts no repository file on disk in a job that holds a credential", () => {
    expect(credentialJobs.length).toBeGreaterThan(0);
    for (const [, job] of credentialJobs) {
      expect(checkouts(job)).toEqual([]);
      for (const step of stepsOf(job).filter((each) => each.uses)) {
        expect(ACTIONS_BESIDE_A_CREDENTIAL).toContain(actionOf(step));
      }
    }
  });

  it("runs one command beside a credential: npm publishing a packed file, with its scripts off", () => {
    const commands = credentialJobs.flatMap(([, job]) =>
      stepsOf(job).flatMap((step) => (step.run ? [step.run] : [])),
    );
    expect(commands).toEqual([
      "npm publish ./package/*.tgz --provenance --access public --ignore-scripts",
    ]);
  });

  it("publishes the file the pack job made, after that job passed", () => {
    const [packName, pack] = packJobs[0];
    const job = onlyJob(publishJobs);
    expect(holdsCredential(pack)).toBe(false);
    expect([job.needs].flat()).toEqual([packName]);
    const upload = stepsOf(pack).filter(
      (step) => actionOf(step) === "actions/upload-artifact",
    );
    const download = stepsOf(job).filter(
      (step) => actionOf(step) === "actions/download-artifact",
    );
    expect(upload).toHaveLength(1);
    expect(download).toHaveLength(1);
    expect(upload[0].with?.["if-no-files-found"]).toBe("error");
    expect(download[0].with?.name).toBe(upload[0].with?.name);
    expect(download[0].with?.path).toBe("package");
  });

  it("runs the release checks before it packs, since publishing a file runs no prepublishOnly", () => {
    const steps = stepsOf(onlyJob(packJobs));
    const checks = steps.findIndex(
      (step) => step.run === "npm run prepublishOnly",
    );
    const pack = steps.findIndex(packs);
    expect(checks).toBeGreaterThanOrEqual(0);
    expect(pack).toBeGreaterThan(checks);
  });

  it("leaves no job's token in .git/config: every checkout drops its credentials", () => {
    const all = jobs.flatMap(([, job]) => checkouts(job));
    expect(all.length).toBeGreaterThan(0);
    for (const checkout of all) {
      expect(checkout.with?.["persist-credentials"]).toBe(false);
    }
  });

  it("gives a job that runs repository code no write to the repository's contents", () => {
    expect(codeJobs.length).toBeGreaterThan(0);
    for (const [, job] of codeJobs) {
      expect(job.permissions?.contents ?? "none").not.toBe("write");
      expect(mentions(job.env, "secrets.")).toBe(false);
    }
  });

  it("hands the job token to one step of repository code: the release's attribution", () => {
    const holders = codeJobs.flatMap(([, job]) =>
      stepsOf(job).filter((step) => mentions(step, "secrets.")),
    );
    expect(holders).toHaveLength(1);
    expect(holders[0].run).toBe("npm run release:milestones");
    expect(holders[0].env).toEqual({ GH_TOKEN: GITHUB_TOKEN });
    const [, job] = codeJobs.find(([, each]) =>
      stepsOf(each).includes(holders[0]),
    ) ?? ["", {}];
    expect(job.permissions).toEqual({
      contents: "read",
      issues: "write",
      "pull-requests": "write",
    });
  });

  it("runs no package's install script in the job that hands a token to a step", () => {
    const [, job] = codeJobs.find(([, each]) => mentions(each, "secrets.")) ?? [
      "",
      {},
    ];
    const before = stepsOf(job).flatMap((step) =>
      step.run && !mentions(step, "secrets.") && !step.run.includes("::warning")
        ? [step.run]
        : [],
    );
    expect(before).toEqual(["npm ci --ignore-scripts"]);
  });
});

/**
 * The pack job proves on every release that it holds nothing, before it runs
 * the build and the tests. The step is run here as the runner runs it.
 */
describe("publish.yml — the pack job's proof that it holds no credential", () => {
  it("runs before the release checks", () => {
    const steps = stepsOf(onlyJob(packJobs));
    const proof = steps.findIndex(proves);
    expect(proof).toBeGreaterThanOrEqual(0);
    expect(
      steps.findIndex((step) => step.run === "npm run prepublishOnly"),
    ).toBeGreaterThan(proof);
  });

  it("passes in a job that holds none", () => {
    expect(proofExit({})).toBe(0);
  });

  it("names the npm token, both halves of an OIDC request, and the job token", () => {
    expect([...provenAbsent].sort()).toEqual([
      "ACTIONS_ID_TOKEN_REQUEST_TOKEN",
      "ACTIONS_ID_TOKEN_REQUEST_URL",
      "GH_TOKEN",
      "GITHUB_TOKEN",
      "NODE_AUTH_TOKEN",
      "NPM_TOKEN",
    ]);
  });

  it("fails when any one of the variables it names is set", () => {
    for (const name of provenAbsent) {
      expect({ name, exit: proofExit({ [name]: "held" }) }).toEqual({
        name,
        exit: 1,
      });
    }
    expect(provenAbsent.length).toBeGreaterThan(0);
  });

  it("fails when the checkout left a token in the repository's configuration", () => {
    const header = "AUTHORIZATION: basic aGVsZA==";
    expect(
      proofExit({}, [["http.https://github.com/.extraheader", header]]),
    ).toBe(1);
  });

  it("passes with configuration that is no credential", () => {
    expect(proofExit({}, [["user.name", "release"]])).toBe(0);
  });
});
