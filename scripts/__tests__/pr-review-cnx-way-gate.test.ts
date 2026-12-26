/**
 * The pr-review skill is a prompt, so no type checker sees it. It once carried
 * a copy of the cnx-way rules that applied only "if reviewing a PR that touches
 * cnx files" and drifted from the skill it copied. A review without the
 * cnx-way test is not a review, so the gate is checked by spelling against the
 * prompt itself: the skill must point at `.claude/skills/cnx-way/SKILL.md`,
 * apply the test to every decision and every change, and report a PASS/FAIL
 * verdict. A copy of the rules is not required — the pointer is the rule.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

const REVIEW_SKILL = ".claude/skills/pr-review/SKILL.md";
const WAY_SKILL = ".claude/skills/cnx-way/SKILL.md";

function text(relPath: string): string {
  return readFileSync(join(repoRoot, relPath), "utf8");
}

/** A pointer to the cnx-way skill as the authority for the review. */
const WAY_REFERENCE = /\.claude\/skills\/cnx-way\/SKILL\.md/;

/** The scope of the gate: every decision and every change. */
const EVERY_DECISION_AND_CHANGE = /every decision and every change/i;

/** The verdict the summary must carry. */
const GATE_VERDICT = /\*\*Result:\*\*\s*\{PASS \| FAIL\}/;

/** The retired conditional scope that exempted non-`.cnx` PRs. */
const CONDITIONAL_SCOPE = /If reviewing a PR that touches cnx files/;

/** Loading the policy from the target repository is untrusted input. */
const TARGET_POLICY_FETCH = /contents\/\.claude\/skills\/cnx-way\/SKILL\.md/;

/** The gate is limited to cnx review targets, not every repository. */
const CNX_TARGET_SCOPE = /smeltworks\/cnx/;

/** Unverifiable items are findings, and cannot coexist with a clean verdict. */
const UNVERIFIABLE_FINDING = /"Unverifiable: <what could not be checked/;
const CLEAN_VERDICT_CONDITION = /IF gate result is PASS and no issues found/;

describe("the spellings this file recognizes", () => {
  it("recognizes the cnx-way skill reference", () => {
    expect(WAY_REFERENCE.test("`.claude/skills/cnx-way/SKILL.md`")).toBe(true);
    expect(WAY_REFERENCE.test(".claude/skills/pr-review/SKILL.md")).toBe(false);
  });

  it("recognizes the every-decision-and-change scope", () => {
    expect(
      EVERY_DECISION_AND_CHANGE.test(
        "Every decision and every change in the PR",
      ),
    ).toBe(true);
    expect(EVERY_DECISION_AND_CHANGE.test("every change in the PR")).toBe(
      false,
    );
  });

  it("recognizes the gate verdict", () => {
    expect(GATE_VERDICT.test("**Result:** {PASS | FAIL}")).toBe(true);
    expect(GATE_VERDICT.test("**Result:** {PASS}")).toBe(false);
  });

  it("recognizes the retired conditional scope", () => {
    expect(
      CONDITIONAL_SCOPE.test("If reviewing a PR that touches cnx files, add"),
    ).toBe(true);
    expect(
      CONDITIONAL_SCOPE.test("reviewing a PR that touches cnx files"),
    ).toBe(false);
  });
});

describe("pr-review applies the cnx-way gate to every PR", () => {
  it("points at the cnx-way skill as the authority", () => {
    const review = text(REVIEW_SKILL);
    expect(review).toMatch(WAY_REFERENCE);
    expect(review).toMatch(EVERY_DECISION_AND_CHANGE);
  });

  it("reports a PASS/FAIL gate verdict in the review summary", () => {
    expect(text(REVIEW_SKILL)).toMatch(GATE_VERDICT);
  });

  it("does not limit the cnx-way rules to PRs touching .cnx files", () => {
    expect(text(REVIEW_SKILL)).not.toMatch(CONDITIONAL_SCOPE);
  });

  it("scopes the gate to the cnx repository on a trusted local skill", () => {
    const review = text(REVIEW_SKILL);
    expect(review).toMatch(CNX_TARGET_SCOPE);
    expect(review).not.toMatch(TARGET_POLICY_FETCH);
    expect(review).toMatch(/Skip the cnx-way gate/);
  });

  it("records unverifiable items and never pairs FAIL with a clean verdict", () => {
    const review = text(REVIEW_SKILL);
    expect(review).toMatch(UNVERIFIABLE_FINDING);
    expect(review).toMatch(CLEAN_VERDICT_CONDITION);
  });

  it("the referenced skill exists and carries the non-negotiables", () => {
    const way = text(WAY_SKILL);
    expect(way).toMatch(/## The six non-negotiables/);
    expect(way).toMatch(/## Before you say it is done/);
  });
});
