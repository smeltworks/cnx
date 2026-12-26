/**
 * The pr-check skill is a prompt, so no type checker sees it. It is the
 * workflow that pushes a PR update, and a branch can be green locally while
 * behind main. The rule is "merge the latest changes from the base branch
 * before every push", with the base branch read from the PR rather than fixed
 * to main. Checked by spelling against the prompt.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CHECK_SKILL = ".claude/skills/pr-check/SKILL.md";

function skill(): string {
  return readFileSync(join(repoRoot, CHECK_SKILL), "utf8");
}

const BASE_BRANCH_FROM_PR = /BASE_BRANCH\s*=\s*<baseRefName/;
const BASE_REPO_FROM_PR = /BASE_REPO\s*=\s*<owner\/repo from PR_URL/;
const FETCH_BASE =
  /git fetch "\$BASE_FETCH_URL" "\+refs\/heads\/\$BASE_BRANCH:\$BASE_REF"/;
const MERGE_BASE = /git merge "\$BASE_REF"/;
const PUSH = /\bgit push\b/;
const APPROVAL_GATED =
  /IF Phase 4 did not pass for CURRENT_SHA[\s\S]*?do not offer to push/;
const ANTI_PATTERN =
  /\*\*DO NOT\*\* push without first merging the latest changes from the base branch/;
const REBASE_PUSHED = /\*\*DO NOT\*\* rebase commits that are already pushed/;
const HTTPS_TOKEN_GUARD =
  /Refusing to send SONAR_TOKEN over non-HTTPS SONAR_HOST/;

describe("the spellings this file recognizes", () => {
  it("recognizes a base branch read from the PR", () => {
    expect(
      BASE_BRANCH_FROM_PR.test('BASE_BRANCH = <baseRefName, usually "main">'),
    ).toBe(true);
    expect(BASE_BRANCH_FROM_PR.test("BASE_BRANCH = main")).toBe(false);
  });
});

describe("pr-check merges the latest base branch before every push", () => {
  it("discovers the base branch and base repository from the PR", () => {
    const text = skill();
    expect(text).toMatch(BASE_BRANCH_FROM_PR);
    expect(text).toMatch(BASE_REPO_FROM_PR);
  });

  it("fetches and merges the base branch before pushing in Phase 5", () => {
    const text = skill();
    const phase5 = text.slice(text.indexOf("### Phase 5:"));
    const fetchAt = phase5.search(FETCH_BASE);
    const mergeAt = phase5.search(MERGE_BASE);
    const pushAt = phase5.search(PUSH);

    expect(fetchAt).toBeGreaterThan(-1);
    expect(mergeAt).toBeGreaterThan(fetchAt);
    expect(pushAt).toBeGreaterThan(mergeAt);
  });

  it("gates push approval on a passing Phase 4 for the exact HEAD", () => {
    expect(skill()).toMatch(APPROVAL_GATED);
  });

  it("handles merge conflicts before treating a failed merge as an error", () => {
    const phase5 = skill().slice(skill().indexOf("### Phase 5:"));
    const conflictsAt = phase5.indexOf("--diff-filter=U");
    const mergeErrorAt = phase5.indexOf("the merge command failed");
    expect(conflictsAt).toBeGreaterThan(-1);
    expect(mergeErrorAt).toBeGreaterThan(conflictsAt);
  });

  it("refuses to send a Sonar token over plain HTTP", () => {
    expect(skill()).toMatch(HTTPS_TOKEN_GUARD);
  });

  it("forbids pushing without syncing and forbids rebasing pushed commits", () => {
    const text = skill();
    expect(text).toMatch(ANTI_PATTERN);
    expect(text).toMatch(REBASE_PUSHED);
  });
});
