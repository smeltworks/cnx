/**
 * The Static Analysis job of `pr-checks.yml` is a matrix of groups that run
 * side by side. A check is a step with an `id`, and it runs in the group that
 * its `if:` names. A check with no group, or with a group that the matrix
 * does not have, would run nowhere while every job stays green: so each
 * check is held to exactly one group here, and to a line of the report.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";
import YAML from "yaml";

interface IStep {
  name?: string;
  id?: string;
  if?: string;
  run?: string;
  "continue-on-error"?: boolean;
}

interface ILintJob {
  strategy: { "fail-fast": boolean; matrix: { group: string[] } };
  steps: IStep[];
}

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const workflow = YAML.parse(
  readFileSync(
    join(repoRoot, ".github", "workflows", "pr-checks.yml"),
    "utf-8",
  ),
) as { jobs: { lint: ILintJob } };
const lint = workflow.jobs.lint;
const groups = lint.strategy.matrix.group;
const checks = lint.steps.filter((step) => step.id !== undefined);
const report = lint.steps.at(-1);

/** The group that a check's `if:` names, or null when it names none. */
function groupOf(step: IStep): string | null {
  return /^matrix\.group == '([^']+)'$/.exec(step.if ?? "")?.[1] ?? null;
}

describe("the groups of pr-checks.yml's Static Analysis job", () => {
  it("has checks, so that the tests below hold something", () => {
    expect(checks.length).toBeGreaterThan(20);
    expect(groups.length).toBeGreaterThan(1);
  });

  it("runs every check in one group that the matrix has", () => {
    const nowhere = checks
      .filter((step) => !groups.includes(groupOf(step) ?? ""))
      .map((step) => step.id);

    expect(nowhere).toEqual([]);
  });

  it("gives every group of the matrix a check", () => {
    const used = new Set(checks.map((step) => groupOf(step)));

    expect(groups.filter((group) => !used.has(group))).toEqual([]);
  });

  it("goes on after a check that fails, and lets no group stop another", () => {
    const stops = checks
      .filter((step) => step["continue-on-error"] !== true)
      .map((step) => step.id);

    expect(stops).toEqual([]);
    expect(lint.strategy["fail-fast"]).toBe(false);
  });

  it("reports every check in its last step, which always runs", () => {
    const reported = [
      ...(report?.run ?? "").matchAll(
        /^report "\$\{\{ steps\.(\w+)\.outcome \}\}" ".+"$/gm,
      ),
    ].map((match) => match[1]);

    expect(report?.if).toBe("always()");
    expect([...reported].sort()).toEqual(checks.map((step) => step.id).sort());
  });

  it("fails the report for every outcome of a check but success and skipped", () => {
    expect(report?.run).toContain('*) echo "❌ $2"; FAILED=1 ;;');
    expect(report?.run).toContain("skipped) ;;");
    expect(report?.run?.trimEnd().endsWith("exit $FAILED")).toBe(true);
  });
});
