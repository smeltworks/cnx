# Releasing cnx

This document describes the release process for cnx.

**A release is work, so it gets managed as work.** Open a release issue from the
**Release** issue template, set its milestone to the version being released, and
work it on the board like anything else. The template carries the operational
checklist; this document carries the reasoning behind each step. See
[`docs/WORKFLOW.md`](./docs/WORKFLOW.md).

## Pre-Release Checklist

### 1. Documentation Sync

- [ ] CHANGELOG.md has entry for new version with date
- [ ] ADR files have correct status (Accepted → Implemented when code is complete)
- [ ] `docs/architecture-decisions.md` ADR table matches ADR file statuses
- [ ] `docs/learn-cnx-in-y-minutes.md` reflects new features (if applicable)

### 2. VS Code Extension (if grammar changed)

The VS Code extension is in a separate repo: [vscode-cnx](https://github.com/smeltworks/vscode-cnx)

- [ ] Sync `tmLanguage.json` with new keywords/types/syntax
- [ ] Sync `completionProvider.ts` keywords with actual cnx keywords
- [ ] Tag a new version to publish to marketplace

### 3. Version Bump

- [ ] Bump version in `package.json`
- [ ] Run `npm install` to update `package-lock.json`

### 4. Testing

- [ ] `npm test` — all tests pass
- [ ] `npm run analyze` — transpiled output compiles cleanly
- [ ] `npm run typecheck` — no TypeScript errors
- [ ] `npm run fork-trust:check` — both fork-PR approval policies hold
      (`all_external_contributors`; see `docs/fork-pull-requests.md`)
- [ ] `npm run test:gate` prints `All N checks passed` (`test:all` runs 4 of its checks, and `typecheck` does not cover `scripts/`)

## Release Workflow

### 1. Create Release Branch and PR

```bash
# Create release branch from main
git checkout main
git pull
git checkout -b release/v0.1.19

# Make release changes (version bump, CHANGELOG, etc.)
# ... edit files ...

# Commit and push
git add .
git commit -m "chore: release v0.1.19"
git push -u origin release/v0.1.19

# Create PR for review
gh pr create --title "Release v0.1.19" --body "Release preparation for v0.1.19"
```

### 2. Review and Merge

- Review the release PR to verify all changes are correct
- Merge the PR into main

### 3. Tag and Publish (Manual)

After merging the release PR:

```bash
# Pull the merged changes
git checkout main
git pull

# Create and push the tag
git tag v0.1.19
git push origin v0.1.19
```

The GitHub Actions workflow will automatically publish to npm when a new tag is pushed.

`publish.yml` keeps the repository's code and the publish credentials in
different jobs:

| Job         | Runs                                                                    | Holds                                     |
| ----------- | ----------------------------------------------------------------------- | ----------------------------------------- |
| `pack`      | install, the release checks (`npm run prepublishOnly`), then `npm pack` | no secret, and a token that can only read |
| `publish`   | `npm publish` of the packed file, with scripts off                      | `id-token: write`, and no stored token    |
| `release`   | the GitHub release                                                      | `contents: write`                         |
| `attribute` | `npm run release:milestones`                                            | a token for issues and pull requests      |

`pack` names no secret, and its first step after the checkout fails the job if
its environment or its git configuration holds a credential.

No npm token is stored. npm accepts the publish through
[trusted publishing](https://docs.npmjs.com/trusted-publishers): the `publish`
job's OIDC token names this repository and this workflow, and npm exchanges it
for a token that lasts for the one publish. The package's settings on npmjs.com
name the publisher, and every field must match exactly:

| Field             | Value                                |
| ----------------- | ------------------------------------ |
| Organization      | `smeltworks`                         |
| Repository        | `cnx`                                |
| Workflow filename | `publish.yml`                        |
| Environment name  | empty                                |
| Allowed actions   | `npm publish` as well as the default |

npm does not check these when they are saved. A wrong one shows as a failed
`publish` job, after which nothing is published and no release is written: fix
the field and run the job again. Renaming `publish.yml` needs a new publisher.

A step added to `publish` or `release` must run none of the repository's code:
no checkout, no local action, no `npm run`. `npm publish` of a packed file runs
no `prepublishOnly`, so a new release check goes in that script, which `pack`
runs by name. `scripts/__tests__/publish-workflow.test.ts` fails on either.

It then runs `npm run release:milestones`, which gives every issue and pull
request the milestone of the release that shipped it -- derived from the first
tag containing its closing merge commit, not recorded by hand. Nothing to do:
see [`docs/WORKFLOW.md`](./docs/WORKFLOW.md#which-release-something-shipped-in-is-derived-not-recorded).
If that step fails it does not block the publish; re-run the command locally.

## CHANGELOG Format

Follow [Keep a Changelog](https://keepachangelog.com/):

- `### Added` - new features
- `### Changed` - changes in existing functionality
- `### Fixed` - bug fixes
- `### Removed` - removed features
- `### Deprecated` - features that will be removed
- `### Security` - security fixes

Each version should have a date in format `YYYY-MM-DD`:

```markdown
## [0.1.19] - 2026-01-21

### Added

- New feature description

### Fixed

- Bug fix description (Issue #123)
```

At the bottom, add comparison links:

```markdown
[0.1.19]: https://github.com/smeltworks/cnx/compare/v0.1.18...v0.1.19
```

## ADR Status Transitions

| Transition             | When                                      |
| ---------------------- | ----------------------------------------- |
| Research → Accepted    | Design is approved by team                |
| Accepted → Implemented | Code is complete and tested               |
| Any → Rejected         | Decision made NOT to implement            |
| Any → Superseded       | Replaced by newer ADR (reference new ADR) |

**Important**: Never change ADR status without explicit approval. Update the ADR file FIRST, then update README.md to match.

## Version Numbering

cnx follows [Semantic Versioning](https://semver.org/):

- **MAJOR** (x.0.0): Breaking changes to language syntax or transpiler output
- **MINOR** (0.x.0): New features, ADR implementations
- **PATCH** (0.0.x): Bug fixes, documentation, tooling improvements

During 0.x.x development, minor versions may include breaking changes.

## Hotfix Process

For urgent fixes:

1. Create branch from main: `git checkout -b hotfix/issue-XXX`
2. Make minimal fix
3. Update CHANGELOG with fix
4. Create PR targeting main: `gh pr create`
5. After review and merge, manually tag the new patch release

## Post-Release

1. Verify npm package published: `npm view @smeltworks/cnx versions`
2. Verify GitHub release created with correct tag
3. Test installation: `npm install -g @smeltworks/cnx@latest && cnx --version`
