/**
 * Issue #2856: the boundary that keeps an unapproved fork pull request off the
 * persistent self-hosted runners is the fork-PR workflow approval policy, not
 * any workflow file. `first_time_contributors` does not hold it -- a returning
 * fork contributor's run executes with no approval at all -- so the check has
 * to name the exact required policy and refuse every looser one.
 */

import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import ForkTrust from "../fork-trust/ForkTrust";
import Repo from "../utils/Repo";
import ToolProcess from "../utils/ToolProcess";
import ScriptRun from "./ScriptRun";

const outputOf = vi.spyOn(ToolProcess, "outputOf");

const SUFFIX = "actions/permissions/fork-pr-contributor-approval";
const ORG_PATH = `orgs/${Repo.OWNER}/${SUFFIX}`;
const REPO_PATH = `repos/${Repo.slug()}/${SUFFIX}`;

interface IPolicy {
  org?: string;
  repo?: string;
}

/** The gh calls a test made, as the args after `gh`. */
let calls: string[][];

/**
 * Stubs gh: a GET answers from `policies`, a PUT records the policy it set.
 * Every call is kept in `calls` so a test can assert what was written. With
 * `ignorePut`, a PUT reports success while changing nothing -- a setting that
 * does not take.
 */
function stubGh(policies: IPolicy, ignorePut = false): void {
  const state: Record<string, string | undefined> = {
    [ORG_PATH]: policies.org,
    [REPO_PATH]: policies.repo,
  };
  calls = [];
  outputOf.mockImplementation(
    (_command: string, args: readonly string[]): string => {
      calls.push([...args]);
      const path = args.find((arg) => arg === ORG_PATH || arg === REPO_PATH);
      if (path === undefined) throw new Error(`unexpected gh args: ${args}`);
      const put = args.includes("PUT");
      if (put) {
        if (ignorePut) return "";
        const field = args.find((arg) => arg.startsWith("approval_policy="));
        state[path] = field?.slice("approval_policy=".length);
        return "";
      }
      return JSON.stringify(
        state[path] === undefined ? {} : { approval_policy: state[path] },
      );
    },
  );
}

/** Both places' policy, as `[path, policy]` pairs, for an exact assertion. */
function rows(
  readings: ReturnType<typeof ForkTrust.check>,
): [string, string | undefined][] {
  return readings.map((reading) => [reading.place.path, reading.policy]);
}

beforeEach(() => {
  outputOf.mockReset();
  calls = [];
});

describe("ForkTrust.check", () => {
  it("holds when both the organization and the repository require approval for all external contributors", () => {
    stubGh({
      org: "all_external_contributors",
      repo: "all_external_contributors",
    });
    const readings = ForkTrust.check();

    expect(ForkTrust.open(readings)).toEqual([]);
    expect(readings.map((reading) => reading.place.path)).toEqual([
      ORG_PATH,
      REPO_PATH,
    ]);
  });

  /**
   * The state measured on 2027-01-01, before the fix: a returning fork
   * contributor's workflow ran with no approval.
   */
  it("is open when the repository still uses first_time_contributors", () => {
    stubGh({
      org: "all_external_contributors",
      repo: "first_time_contributors",
    });

    expect(
      ForkTrust.open(ForkTrust.check()).map((reading) => reading.place.path),
    ).toEqual([REPO_PATH]);
  });

  it("is open when only the organization is loosened, so a new repository inherits the hole", () => {
    stubGh({
      org: "first_time_contributors_new_to_github",
      repo: "all_external_contributors",
    });

    expect(
      ForkTrust.open(ForkTrust.check()).map((reading) => reading.place.path),
    ).toEqual([ORG_PATH]);
  });

  it("refuses any policy but the required one, including a value and an absent one", () => {
    for (const policy of [
      "first_time_contributors_new_to_github",
      "first_time_contributors",
      "none",
      "",
      undefined,
      "ALL_EXTERNAL_CONTRIBUTORS",
    ]) {
      expect(ForkTrust.held(policy)).toBe(false);
    }
    expect(ForkTrust.held("all_external_contributors")).toBe(true);
  });

  it("reports a response with no approval_policy field as open, not as held", () => {
    stubGh({ org: "all_external_contributors" });
    const readings = ForkTrust.check();

    expect(ForkTrust.open(readings)).toEqual([
      {
        place: { name: `repository ${Repo.slug()}`, path: REPO_PATH },
        policy: undefined,
      },
    ]);
    expect(ForkTrust.describe(undefined)).toBe("(none reported)");
  });
});

describe("ForkTrust.apply", () => {
  const requiredRows: [string, string | undefined][] = [
    [ORG_PATH, ForkTrust.REQUIRED_POLICY],
    [REPO_PATH, ForkTrust.REQUIRED_POLICY],
  ];

  it("sets only the loosened places to the required policy and reads them all back", () => {
    stubGh({
      org: "all_external_contributors",
      repo: "first_time_contributors",
    });

    const after = ForkTrust.apply();

    // The read-back itself, not just `open(after)`: an apply that returned an
    // empty list would satisfy an openness-only assertion.
    expect(rows(after)).toEqual(requiredRows);
    const puts = calls.filter((args) => args.includes("PUT"));
    expect(puts).toEqual([
      [
        "api",
        "-X",
        "PUT",
        REPO_PATH,
        "-f",
        "approval_policy=all_external_contributors",
      ],
    ]);
    // The organization was already held: read, never written.
    expect(
      calls.filter((args) => args[1] === ORG_PATH && args.includes("PUT")),
    ).toEqual([]);
  });

  it("writes nothing when both places already hold", () => {
    stubGh({
      org: "all_external_contributors",
      repo: "all_external_contributors",
    });

    const after = ForkTrust.apply();

    expect(rows(after)).toEqual(requiredRows);
    expect(calls.filter((args) => args.includes("PUT"))).toEqual([]);
  });

  it("is idempotent: a second apply writes nothing", () => {
    stubGh({ org: "first_time_contributors", repo: "first_time_contributors" });

    expect(rows(ForkTrust.apply())).toEqual(requiredRows);
    calls = [];
    expect(rows(ForkTrust.apply())).toEqual(requiredRows);
    expect(calls.filter((args) => args.includes("PUT"))).toEqual([]);
  });
});

describe("ForkTrust.mode", () => {
  it("defaults to check when no argument is given", () => {
    expect(ForkTrust.mode(undefined)).toBe("check");
  });

  it("accepts check and apply", () => {
    expect(ForkTrust.mode("check")).toBe("check");
    expect(ForkTrust.mode("apply")).toBe("apply");
  });

  it("returns undefined for an unknown mode, so the entry can exit 2", () => {
    for (const arg of ["", "set", "CHECK", "--help"]) {
      expect(ForkTrust.mode(arg)).toBeUndefined();
    }
  });
});

describe("ForkTrust.run", () => {
  it("exits 1 in check mode while a place is open", () => {
    stubGh({
      org: "all_external_contributors",
      repo: "first_time_contributors",
    });

    const outcome = ForkTrust.run("check");

    expect(outcome.exitCode).toBe(1);
    expect(outcome.open.map((reading) => reading.place.path)).toEqual([
      REPO_PATH,
    ]);
    expect(calls.filter((args) => args.includes("PUT"))).toEqual([]);
  });

  it("exits 0 in check mode when both places hold", () => {
    stubGh({
      org: "all_external_contributors",
      repo: "all_external_contributors",
    });

    const outcome = ForkTrust.run("check");

    expect(outcome.exitCode).toBe(0);
    expect(outcome.open).toEqual([]);
  });

  it("exits 0 in apply mode after setting an open place", () => {
    stubGh({
      org: "first_time_contributors",
      repo: "first_time_contributors",
    });

    const outcome = ForkTrust.run("apply");

    expect(outcome.exitCode).toBe(0);
    expect(outcome.open).toEqual([]);
    expect(calls.filter((args) => args.includes("PUT"))).toHaveLength(2);
  });

  it("exits 1 in apply mode when a setting does not take, rather than reporting success", () => {
    stubGh(
      { org: "all_external_contributors", repo: "first_time_contributors" },
      true,
    );

    const outcome = ForkTrust.run("apply");

    expect(outcome.exitCode).toBe(1);
    expect(outcome.open.map((reading) => reading.place.path)).toEqual([
      REPO_PATH,
    ]);
  });
});

/**
 * The command line's own contract: which mode runs when none is named, and the
 * three exit codes. `gh` is a stub first on PATH, so the spawned script is the
 * real entry.
 */
const STUB_GH = `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$GH_STUB_LOG"
path=""
for arg in "$@"; do
  case "$arg" in orgs/*|repos/*) path="$arg" ;; esac
done
key="\${path//\\//_}"
state="$GH_STUB_DIR/$key"
if printf '%s\\n' "$*" | grep -q -- "-X PUT"; then
  if [ "\${GH_STUB_IGNORE_PUT:-}" = "1" ]; then exit 0; fi
  printf '%s' "all_external_contributors" > "$state"
  exit 0
fi
if [ -f "$state" ]; then
  printf '{"approval_policy":"%s"}' "$(cat "$state")"
else
  printf '{}'
fi
`;

const scratch: string[] = [];

afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

interface ICliOptions {
  ignorePut?: boolean;
}

/** Runs `scripts/fork-trust.ts` against a stub gh with the given policies. */
function runCli(
  mode: string | undefined,
  policies: IPolicy,
  options: ICliOptions = {},
): { status: number; output: string; calls: string[] } {
  const dir = mkdtempSync(join(tmpdir(), "fork-trust-"));
  scratch.push(dir);
  const bin = join(dir, "bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "gh"), STUB_GH, { mode: 0o755 });
  const log = join(dir, "calls.log");
  writeFileSync(log, "");
  for (const [path, policy] of [
    [ORG_PATH, policies.org],
    [REPO_PATH, policies.repo],
  ] as const) {
    if (policy !== undefined) {
      writeFileSync(join(dir, path.replaceAll("/", "_")), policy);
    }
  }
  const args = ["--import", "tsx", "scripts/fork-trust.ts"];
  if (mode !== undefined) args.push(mode);
  const run = ScriptRun.of(process.execPath, args, {
    env: {
      ...process.env,
      PATH: `${bin}${delimiter}${process.env.PATH ?? ""}`,
      GH_STUB_DIR: dir,
      GH_STUB_LOG: log,
      ...(options.ignorePut ? { GH_STUB_IGNORE_PUT: "1" } : {}),
    },
  });
  const calls = readFileSync(log, "utf8")
    .split("\n")
    .filter((line) => line !== "");
  return { ...run, calls };
}

const BOTH_HELD: IPolicy = {
  org: ForkTrust.REQUIRED_POLICY,
  repo: ForkTrust.REQUIRED_POLICY,
};

describe("scripts/fork-trust.ts", () => {
  it("defaults to check and exits 0 when both places hold", () => {
    const run = runCli(undefined, BOTH_HELD);

    expect(run.status).toBe(0);
    expect(run.output).toContain(
      `organization ${Repo.OWNER}: ${ForkTrust.REQUIRED_POLICY}`,
    );
    expect(run.output).toContain(
      `repository ${Repo.slug()}: ${ForkTrust.REQUIRED_POLICY}`,
    );
    expect(run.output).toContain(
      "Fork PR workflows wait for approval everywhere.",
    );
    expect(run.calls.some((call) => call.includes("PUT"))).toBe(false);
  });

  it("exits 1 when a place is open and names the required policy", () => {
    const run = runCli("check", {
      org: ForkTrust.REQUIRED_POLICY,
      repo: "first_time_contributors",
    });

    expect(run.status).toBe(1);
    expect(run.output).toContain(
      `repository ${Repo.slug()}: first_time_contributors`,
    );
    expect(run.output).toContain(
      `Required at every place: ${ForkTrust.REQUIRED_POLICY}`,
    );
    expect(run.output).not.toContain(
      "Fork PR workflows wait for approval everywhere.",
    );
  });

  it("exits 2 on an unknown mode without touching GitHub", () => {
    const run = runCli("nope", BOTH_HELD);

    expect(run.status).toBe(2);
    expect(run.output).toContain('Unknown mode "nope"');
    expect(run.output).toContain("Usage: fork-trust.ts [check|apply]");
    expect(run.calls).toEqual([]);
  });

  it("apply sets the open place, re-reads it, and exits 0", () => {
    const run = runCli("apply", {
      org: ForkTrust.REQUIRED_POLICY,
      repo: "first_time_contributors",
    });

    expect(run.status).toBe(0);
    expect(
      run.calls
        .filter((call) => call.includes("PUT"))
        .map((call) => (call.includes(REPO_PATH) ? "repo" : "other")),
    ).toEqual(["repo"]);
    expect(run.output).toContain(
      `held  repository ${Repo.slug()}: ${ForkTrust.REQUIRED_POLICY}`,
    );
    expect(run.output).toContain(
      "Fork PR workflows wait for approval everywhere.",
    );
  });

  it("apply exits 1 when the setting does not take, rather than reporting success", () => {
    const run = runCli(
      "apply",
      {
        org: ForkTrust.REQUIRED_POLICY,
        repo: "first_time_contributors",
      },
      { ignorePut: true },
    );

    expect(run.status).toBe(1);
    expect(run.output).toContain(
      `open  repository ${Repo.slug()}: first_time_contributors`,
    );
    expect(run.output).not.toContain(
      "Fork PR workflows wait for approval everywhere.",
    );
  });
});

/** The repository root, where the trust-model document and CONTRIBUTING live. */
const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

function read(path: string): string {
  return readFileSync(join(repoRoot, path), "utf8");
}

/**
 * The document and CONTRIBUTING must agree with the policy this check
 * requires: a doc naming a looser policy than the check would tell a
 * maintainer the hole is closed when it is not.
 */
describe("docs/fork-pull-requests.md", () => {
  it("names the policy the check requires at every place the check reads", () => {
    const doc = read("docs/fork-pull-requests.md");
    for (const place of ForkTrust.places()) {
      const row = new RegExp(
        `\\|\\s*\`${place.name}\`\\s*\\|\\s*\`${ForkTrust.REQUIRED_POLICY}\`\\s*\\|`,
      );
      expect(doc).toMatch(row);
      expect(doc).toContain(place.path);
    }
  });

  it("names both commands and gives the review rule a workflow-file test", () => {
    const doc = read("docs/fork-pull-requests.md");
    expect(doc).toContain("npm run fork-trust:check");
    expect(doc).toContain("npm run fork-trust ");
    const start = doc.indexOf("**Do not approve**");
    expect(start).toBeGreaterThan(-1);
    const end = doc.indexOf("\n3. ", start);
    expect(end).toBeGreaterThan(start);
    const rule = doc.slice(start, end).replaceAll(/\s+/g, " ");
    expect(rule).toContain("workflow file");
  });

  it("has steps 1 and 2 look at the same directory", () => {
    const doc = read("docs/fork-pull-requests.md");
    const start = doc.indexOf("Open **Files changed**");
    expect(start).toBeGreaterThan(-1);
    const step = doc.slice(start, doc.indexOf("\n", start));
    expect(step).toContain(".github/workflows/");
    expect(step).not.toContain(".github/actions/");
  });

  it("gives the check a caller a person meets: the release checklist", () => {
    expect(read("releasing.md")).toContain("npm run fork-trust:check");
    expect(read(".github/ISSUE_TEMPLATE/release.md")).toContain(
      "npm run fork-trust:check",
    );
  });

  it("is linked from CONTRIBUTING.md's CI section", () => {
    const contributing = read("CONTRIBUTING.md");
    expect(contributing).toContain("docs/fork-pull-requests.md");
    expect(contributing).toContain(ForkTrust.REQUIRED_POLICY);
  });
});
