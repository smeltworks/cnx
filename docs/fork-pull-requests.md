# Fork pull requests

A pull request opened from a fork runs the **fork's own copy** of every workflow
file in the pull request's merge commit. That means the fork controls the text of
`.github/workflows/*.yml` for its run: `runs-on:`, every job's `if:` guard, the
steps, and any new workflow file it adds.

## Why the workflow files are not the boundary

`pr-checks.yml` and `arm64.yml` route a fork's expected run to GitHub-hosted
runners with a predicate on `github.event.pull_request.head.repo.fork`, and give
it a concurrency group of its own. That predicate is a **routing choice, not a
trust boundary**: a fork can delete it, rewrite `runs-on` to `self-hosted` or
`arm64`, or add a workflow file that does so. The repository-level self-hosted
runners are persistent (they share `~/.npm` and other state between runs), so a
job scheduled on one of them by an untrusted run could read host files and
credentials, poison shared caches, or persist a backdoor (#2856).

## The boundary: fork-PR workflow approval

GitHub's repository and organization **fork pull request workflow approval
policy** is the boundary. It is set to its strictest option,
`all_external_contributors`, at both places:

| Place                       | Setting                     |
| --------------------------- | --------------------------- |
| `organization smeltworks`   | `all_external_contributors` |
| `repository smeltworks/cnx` | `all_external_contributors` |

Under `all_external_contributors`, GitHub documents that anyone who is not a
member or owner of this repository and not a member of the organization requires
a maintainer's approval before a workflow run from their pull request starts. The
organization setting is the inherited default for every repository in the
organization; the repository setting is the one that governs `cnx` today, and
both must hold.

**Not measured here:** no fork run has been observed waiting at
`action_required` in this repository — `gh api
"repos/smeltworks/cnx/actions/runs?status=action_required&per_page=20" --jq
.total_count` returned `0` on 2027-01-02T04:06Z. So both statements that a
waiting run has scheduled no job and that a later push is checked again are
GitHub's documented behavior, not observations from this repository. The
approval procedure below is written not to depend on carry-over: review the diff
before clicking **Approve workflows to run**, including on a later push to a pull
request you already approved.

`first_time_contributors` — the setting before #2856 — did **not** hold this: any
outside contributor who had once had a commit or a typo merged ran workflows with
no approval at all.

### What a maintainer checks before approving

Approving a fork run executes that commit's workflow YAML, edited or not. Before
clicking **Approve workflows to run** on a fork pull request:

1. Open **Files changed** and look at `.github/workflows/`.
2. **Do not approve** a run whose pull request changes or adds a workflow file.
   Its `runs-on`, job guards and steps are the fork's to write, and a run is not
   routed by the predicates the base branch holds. A composite action under
   `.github/actions/` cannot change a job's `runs-on` — only the workflow YAML
   that calls it can — so it is not part of this rule. If the change is wanted,
   land it from a branch in this repository instead.
3. Otherwise approve as usual: the run uses this repository's workflow files from
   the merge with the base branch, and those route fork runs to GitHub-hosted
   runners. `scripts/__tests__/pr-checks-queue.test.ts` pins that routing for
   `pr-checks.yml` and `arm64.yml` and reads every workflow triggered by
   `pull_request`, so a job on a non-hosted runner outside the trusted predicate
   fails the test; `project-sync.yml` is on `ubuntu-latest` today.

## Checking and setting it

```bash
npm run fork-trust:check   # read both places, exit 1 unless both hold
npm run fork-trust         # set every place that does not hold, then re-read
```

The check reads:

- `gh api orgs/smeltworks/actions/permissions/fork-pr-contributor-approval`
- `gh api repos/smeltworks/cnx/actions/permissions/fork-pr-contributor-approval`

It needs `gh` authenticated with `admin:org` and `repo` scope. The workflow's
`GITHUB_TOKEN` cannot read or write Actions settings, so no workflow runs it; it
is in the release checklist (`releasing.md` and the release issue template), an
owner-run check like `npm run project:check`. A scheduled workflow holding a token
with `admin:org` could run it daily; none is set up today.

## Why the runner side carries no switch

The self-hosted runners (including `gx10-arm64`) are **repository-level**
runners, not members of an organization runner group. Measured on 2027-01-02:

- `repos/smeltworks/cnx/actions/runners` lists them;
- `orgs/smeltworks/actions/runners` reports none;
- the organization's `Default` runner group reports
  `restricted_to_workflows: false` and `selected_workflows: []`.

GitHub's `restricted_to_workflows` setting exists only on organization runner
groups, so it does not cover these runners as they are registered today. Moving
them into an organization group restricted to
`smeltworks/cnx/.github/workflows/pr-checks.yml@refs/heads/main` is possible in
principle, but is **expected, not observed**, to match only that ref — which
would also block runs from a branch in this repository, whose workflow runs use
`refs/pull/<n>/merge`. GitHub's guidance recommends organization runner groups
for self-hosted boundaries and warns against self-hosted runners on public
repositories; the approval policy above is what covers this repository today.

## What this does not close

Approval is a human gate. A maintainer who approves a fork run that edits a
workflow file lets that YAML execute, so the review step above is part of the
boundary, not an extra. GitHub has no rule that makes approval conditional on the
changed files, so the diff is checked by the person approving. Fork runs still
get no repository secrets, and their `GITHUB_TOKEN` is read-only.
