---
name: next-issue
description: "Pick the next cnx issue and start it: find the release being prepared, score its issues with `issue-check`, let the user pick one, then hand off to `start-issue`. Use when the user says /next-issue, 'start the next issue', or '!next_issue'."
user-invocable: true
tools: Bash, Read, Grep, Glob, AskUserQuestion
---

# Next Issue — Pick and Start the Next cnx Issue

Pick the next issue to work on in smeltworks/cnx and start it. The release being prepared is found with `npm run release:preparing`, the `issue-check` skill scores its issues, the user picks one, and the `start-issue` skill begins work on it. The two skills own the scoring rules and the start-work steps; this skill only puts them in order.

## What's Needed From the User

- Nothing to begin with. Optional: a release to use instead of the detected one (e.g. "use V0.4.1").
- One choice during the run: which issue to start.

## Procedure

1. Find the active release: `git fetch --tags && npm run -s release:preparing` prints it. This is the same rule `issue-check` Phase 2 uses (`ReleaseWindows.preparing`, #1912); do not re-derive it from the milestone list, which still holds shipped releases. If the user named a release, use that one.
2. Invoke the `issue-check` skill (`.claude/skills/issue-check/SKILL.md`) for that release. Run every phase through Phase 4, including the Phase 3.5 startability gate.
3. Present the results to the user in one question with selectable options:
   - Release used, and a one-line "not recommended yet" summary (blocked / not startable / grooming, with the reason for each).
   - Options: only issues that passed the Phase 3.5 gate. The highest-scoring one first, labeled "(recommended)", then up to 3 more by score (a question takes 2-4 options). Each option: `#<n> — <title> — <score>/120`, plus one short reason it scored where it did. If only one issue passed, offer it and "not now".
   - Before sending, run the question through the `cnx-way` skill (the user's rule for any question in this repo).
4. Wait for the choice. If the user names an issue that is not on the list, use it.
5. Invoke the `start-issue` skill (`.claude/skills/start-issue/SKILL.md`) with the chosen issue number and follow it to the end, including its blocking wait for the board to reach `WIP`.

## End Result

- The user saw a scored list with the top issue recommended and chose from it.
- The chosen issue is assigned and its board card is in `WIP` (start-issue's Phase 2 confirms this).
- Work has started on a branch, routed into TDD or ADR-first as start-issue decides.

## Advice and Pointers

- Use `gh api` / `gh issue list` (GH_TOKEN is set); unauthenticated `curl api.github.com` is rate-limited.
- "Blocked by" is GitHub's built-in relationship (`gh api repos/smeltworks/cnx/issues/<n>/dependencies/blocked_by`). Treat an issue as blocked if it names an open issue.
- If a skill's scoring looks wrong, say so and propose a fix to the skill. Don't quietly reorder the report.
- If every issue in the release is blocked or not startable, say which blockers are the real work and offer those instead.

## Forbidden Actions

- Do not re-implement scoring or start-work steps here; invoke the skills.
- Do not start, assign, or branch anything before the user picks an issue.
- Do not widen past the active release unless the user asks (`issue-check --all`).
