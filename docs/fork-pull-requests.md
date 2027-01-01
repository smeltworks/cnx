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
`arm64`, or add a workflow file that does so. The repository's nine self-hosted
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

Under `all_external_contributors`, anyone who is not a member or owner of this
repository and not a member of the organization requires a maintainer's approval
before a workflow run from their pull request starts. A run that is waiting for
approval has scheduled no job, so an edited `runs-on` reaches no runner. The
organization setting is the inherited default for every repository in the
organization; the repository setting is the one that governs `cnx` today, and
both must hold.

`first_time_contributors` — the setting before #2856 — did **not** hold this: any
outside contributor who had once had a commit or a typo merged ran workflows with
no approval at all.

### What a maintainer checks before approving

Approving a fork run executes that commit's workflow YAML, edited or not. Before
clicking **Approve workflows to run** on a fork pull request:

1. Open **Files changed** and look at `.github/workflows/` and `.github/actions/`.
2. **Do not approve** a run whose pull request changes a workflow file or adds
   one. Its `runs-on`, job guards and steps are the fork's to write, and a run is
   not routed by the predicates the base branch holds. If the change is wanted,
   land it from a branch in this repository instead.
3. Otherwise approve as usual: the run uses this repository's workflow files from
   the merge with the base branch, and those route fork runs to GitHub-hosted
   runners.

A new push to the pull request is checked again, and requires approval again.

## Checking and setting it

```bash
npm run fork-trust:check   # read both places, exit 1 unless both hold
npm run fork-trust         # set every place that does not hold, then re-read
```

The check reads:

- `gh api orgs/smeltworks/actions/permissions/fork-pr-contributor-approval`
- `gh api repos/smeltworks/cnx/actions/permissions/fork-pr-contributor-approval`

It needs `gh` authenticated with `admin:org` and `repo` scope. It cannot run in
CI: the workflow's `GITHUB_TOKEN` has no permission to read or write Actions
settings, so this is an owner-run check, like `npm run project:check`.

## Why the runner side carries no switch

The nine self-hosted runners (including `gx10-arm64`) are **repository-level**
runners, not members of an organization runner group: the organization's `Default`
group has no runners. GitHub's `restricted_to_workflows` setting existing only on
organization runner groups is therefore not available to them, and a runner group
restricted to `refs/heads/main` would also block every pull request opened from a
branch in this repository, whose runs use `refs/pull/<n>/merge`.

## What this does not close

Approval is a human gate. A maintainer who approves a fork run that edits a
workflow file lets that YAML execute, so the review step above is part of the
boundary, not an extra. Fork runs still get no repository secrets, and their
`GITHUB_TOKEN` is read-only.
