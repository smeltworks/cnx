/**
 * Issue #2856: the boundary that keeps an unapproved fork pull request off the
 * persistent self-hosted runners is the fork-PR workflow approval policy, not
 * any workflow file. `first_time_contributors` does not hold it -- a returning
 * fork contributor's run executes with no approval at all -- so the check has
 * to name the exact required policy and refuse every looser one.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { beforeEach, describe, expect, it, vi } from "vitest";

import ForkTrust from "../fork-trust/ForkTrust";
import Repo from "../utils/Repo";
import ToolProcess from "../utils/ToolProcess";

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
 * Every call is kept in `calls` so a test can assert what was written.
 */
function stubGh(policies: IPolicy): void {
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
  it("sets only the loosened places to the required policy and reads them all back", () => {
    stubGh({
      org: "all_external_contributors",
      repo: "first_time_contributors",
    });

    const after = ForkTrust.apply();

    expect(ForkTrust.open(after)).toEqual([]);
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

    ForkTrust.apply();

    expect(calls.filter((args) => args.includes("PUT"))).toEqual([]);
  });

  it("is idempotent: a second apply writes nothing", () => {
    stubGh({ org: "first_time_contributors", repo: "first_time_contributors" });

    expect(ForkTrust.open(ForkTrust.apply())).toEqual([]);
    calls = [];
    expect(ForkTrust.open(ForkTrust.apply())).toEqual([]);
    expect(calls.filter((args) => args.includes("PUT"))).toEqual([]);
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
  it("names the policy the check requires for both places", () => {
    const doc = read("docs/fork-pull-requests.md");
    const row = (place: string): RegExp =>
      new RegExp(
        `\\|\\s*\`${place}\`\\s*\\|\\s*\`${ForkTrust.REQUIRED_POLICY}\`\\s*\\|`,
      );
    expect(doc).toMatch(row("organization smeltworks"));
    expect(doc).toMatch(row("repository smeltworks/cnx"));
  });

  it("names both commands and the approval review step", () => {
    const doc = read("docs/fork-pull-requests.md");
    expect(doc).toContain("npm run fork-trust:check");
    expect(doc).toContain("npm run fork-trust ");
    expect(doc).toContain("Do not approve");
  });

  it("is linked from CONTRIBUTING.md's CI section", () => {
    const contributing = read("CONTRIBUTING.md");
    expect(contributing).toContain("docs/fork-pull-requests.md");
    expect(contributing).toContain(ForkTrust.REQUIRED_POLICY);
  });
});
