# Architecture Decision Records — Numbering

This folder holds every cnx Architecture Decision Record. This file governs **how ADRs are
numbered**; [`../architecture-decisions.md`](../architecture-decisions.md) is the companion
index that lists them **by status**.

> This is not the repository root `README.md`. CLAUDE.md's rule _"Sync order: Update ADR file
> FIRST, then README.md"_ refers to the root `README.md`, not this file.

## The rule

**An ADR's number band is the release it must ship in.**

Band `N` holds the work performed during `vN.x`. Cutting `v(N+1)` requires that **every** ADR in
band `N` is fully implemented **and properly tested** — which means it has declared a
scope-context matrix, and every cell it declared `error` is occupied. A band is therefore a
commitment about testing as much as about features, not a label.

**Declared** is the load-bearing word. Undeclared cells default to `off`, so an ADR with no
matrix at all is indistinguishable from one claiming its feature cannot occur anywhere. That
satisfies a gate asking only about implementation, and satisfies nothing else.

Declaring `warn` on a cell that is not yet covered is a **met** obligation, not an unmet one,
provided the ADR says why and the follow-up is filed. Some ADRs cannot occupy an `error` cell at
all: the matrix derives a cell from a diagnostic's position, so an ADR governing generated-code
shape rather than a diagnostic has no way to occupy one until that tooling gap closes. Those
declare `warn` and reference the gap. Requiring `error` of them would be a gate nothing could
pass — which is why the obligation is to _declare honestly_, not to be green.

| Band  | Work performed during | Release gate                          | Allocated so far                                        |
| ----- | --------------------- | ------------------------------------- | ------------------------------------------------------- |
| `0xx` | v0.x                  | All must be implemented to cut **v1** | 001–058, 060–074 (011, 012, 048, 055, 060, 065 retired) |
| `1xx` | v1.x                  | All must be implemented to cut **v2** | 100–106                                                 |
| `2xx` | v2.x                  | All must be implemented to cut **v3** | none yet                                                |

### Choosing a band for a new ADR

Ask **"which release must this ship in?"** — not "when did I write it?" and not "what is the
next free number?". An ADR written today that is deliberately deferred until after v1 ships is
`1xx` work, even though it was filed during v0.x.

### Terminal statuses are exempt from the gate

`Rejected` and `Superseded` are terminal — such an ADR can never become "implemented", so it
never blocks a release. Every other status (`Research`, `Accepted`, `WIP`, `Implemented`) counts
toward its band's gate.

### Numbers are never reused

Gaps are intentional and permanent. `059` and `107` were never allocated; neither will be filled.
`053` was withdrawn on 2026-08-28 -- it described the transpiler's pipeline rather than deciding
anything about the language, so it did not meet the definition of an ADR. The number stays retired.

The same judgement, applied by the rewrite test rather than by eye, retired six more on
2026-08-31 (#1403). Each described how the transpiler or its toolchain is built rather than what
cnx decides, so none would survive a rebuild in another stack. They were moved, not deleted:

| Retired | Moved to                                      | Was about                       |
| ------- | --------------------------------------------- | ------------------------------- |
| `011`   | `docs/implementation/vscode-extension.md`     | the editor extension            |
| `012`   | `docs/implementation/static-analysis.md`      | running cppcheck over output    |
| `048`   | `docs/implementation/cli-distribution.md`     | npm packaging                   |
| `055`   | `docs/architecture/symbol-resolution.md`      | the symbol model's construction |
| `060`   | `docs/implementation/extension-separation.md` | splitting the extension repo    |
| `065`   | `docs/architecture/codegen-decomposition.md`  | splitting one generator class   |

A reference to any of these numbers -- in a source comment, the changelog, or an old issue --
resolves to the row above, and those references are deliberately **not** rewritten.
A retired number stays retired, so that an old issue or commit referencing it can never resolve
to a different decision than the one its author meant.

The rule binds from 2026-08-23, when it was first written down, so `046` and `051` are its two
exceptions — both were vacated on 2026-01-07 and refilled before it existed (`051` on
2026-01-10, `046` on 2026-01-19), which means a reference to either from before its refill date
means the decision the renumbering history maps it to, not the one holding the number today.

`111` is the third exception, by the owner's ruling of 2026-11-18 ("111 can be reused because it
was a mistake, and every reference, even historical can be updated"). When it moved to `072`,
every reference in the repository was rewritten, and the number may be refilled. Issues, PR
titles and commit messages cannot all be rewritten, so a reference to ADR-111 from before its
refill date means ADR-072.

### Moving an ADR to a different band

When an ADR's target release changes, its number changes with it:

1. `git mv` the file to its new number, keeping the file stem.
2. Update **every** reference in the repository — docs, `src/`, `grammar/`, and `.test.cnx`
   fixture comments.
3. Regenerate test snapshots. ADR references inside `.test.cnx` comments are carried into
   generated `.c`/`.cpp` output by ADR-043 comment preservation, so `npm run test:update` is
   required and its diff must contain comment lines only.
4. Put a `> **Formerly ADR-NNN.**` note under the new file's title, giving the old number and
   the date.
5. Add a row to the renumbering history below.

Precedent: commit `a2277b87` (2026-01-07) moved ADR-051 → ADR-104 and ADR-046 → ADR-105 this way.

## Changing an existing ADR

**Until v1.0.0 ships, a `0xx` ADR is edited in place.** A change rewrites the ADR's own sections, its
Decision and scope-context matrix, so that the file always reads as the one current
decision. There is no `## Proposal`, `## Amendment` or similar section appended beside the
Decision. A section like that is a second home for the same rule, and while it waits for acceptance
it sits inside an ADR whose Status tells readers it is working syntax. The open pull request is the
proposal. Review happens there, and nothing reaches `main` until the owner accepts it.

**When merged text runs ahead of the compiler, Status moves with it.** An `Implemented` ADR whose
edit describes behavior the compiler does not have yet moves to `WIP` in the same change, and
returns to `Implemented` when the owner confirms the implementation. Only the owner moves Status.

**After v1.0.0, a `0xx` ADR is final.** It is no longer edited in place. A change to it is a new
`1xx` (or later) ADR that supersedes it.

## Writing a new ADR

Start from [`TEMPLATE.md`](TEMPLATE.md). Copy it to `adr-NNN-short-stem.md`,
pick the band per the rule above, and fill in the sections — the guidance
comments explain what each one is for and delete as you go.

### The rewrite test

**If the transpiler were rebuilt from scratch in a different language and stack, every ADR must
still be fully applicable.** An ADR decides something about the cnx language; it does not
record how today's TypeScript/ANTLR/Node implementation satisfies that decision.

**This table is the single source of truth for what that admits.** CLAUDE.md, `TEMPLATE.md` and
CONTRIBUTING.md state the test and link here; none of them repeats the list. That is deliberate:
the test is an invariant and restating it is harmless, but the list is derived from it and is
the part that will change, so it gets one home. The rule this replaces reached seven copies
before anyone noticed.

| In an ADR                                                            | Not in an ADR                                                               |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| cnx snippets; generated C/C++ snippets                               | TypeScript/JavaScript source                                                |
| EBNF grammar productions                                             | ANTLR-only directives (`-> skip`, `channel()`)                              |
| Prior art in any language, including TS and JS                       | `src/**` paths; transpiler class/method names                               |
| A code named where its rule is stated, plus the scope-context matrix | A diagnostics table: codes and their causes live in `docs/error-codes.md`   |
| Rejected alternatives and why                                        | Phasing, checklists, migration plans                                        |
| Each rule, stated once, as a decision                                | cnx issue or pull-request numbers and links                                 |
| A link to another ADR's rule                                         | A restatement of another ADR's rule                                         |
| Another project's issue, cited as prior art                          | Who ruled, when, quoted rulings, "owner ruling" / "derived" labels          |
| Current behavior, labelled with its release `cnx@0.x.y`              | History of the change: earlier drafts, review rounds, its commits           |
| `Status` and `Related ADRs` in the header                            | `Date`, `Decision Makers` and `Related Issues` header fields                |
|                                                                      | Fixture paths, fixture plans, open-bug lists, files to update with the code |
|                                                                      | npm, `package.json`, CI config, tool commands                               |

Implementation detail belongs in `docs/architecture/` (how the transpiler is structured) or
`docs/implementation/` (how one decision is carried out).

This is the rule that retired `053` above, generalized. That withdrawal judged a whole file;
the test judges a passage, which is what was needed — **40 of 76** ADRs had drifted past the
un-testable version of the rule, five of them filed after it was written down (#1403). A hand
audit of the same corpus found 29; the gate found the rest.

An ADR therefore **points at nothing in `src/`, and names no fixture**. A fixture path is how
one implementation shows that it conforms, which makes it implementation detail. The fixtures
that hold a decision to account carry the ADR's `// test-adr:` tag, and its scope-context matrix
fails when a cell it declares `error` loses its fixture, so the ADR needs no list of them.

### A decision, not the record of reaching it

The lower rows of the table follow from a second test beside the rewrite test: **an ADR reads as
the language's current decision, with no trace of how it was reached.** The record of reaching it
already has homes that keep it accurate: the issue holds the discussion and the rulings, the pull
request holds the review, and git holds who changed what and when. A copy of any of them in the ADR
only goes stale.

- **No cnx tracker references.** No `#NNNN`, no issue or pull-request links, no `Related Issues`
  field. If an issue holds something an implementation needs, it goes to `docs/implementation/`.
  Another project's issue cited as prior art is a citation like a standards clause, and is allowed.
- **No provenance.** State the rule, not who ruled it or when. An answer the owner gave and an
  answer derived from it read the same, as rules. The header carries no `Date` or
  `Decision Makers`, because git records both.
- **No history of the change.** Nothing that refers to an earlier draft, a review round or a commit
  of the same pull request: "this replaces the earlier rule", "revised in review", "withdrawn".
  A reader of `main` never saw the draft, so the sentence explains nothing to them.
- **One home per rule.** A rule is stated once. A second ADR that depends on it links to it, and so
  does a later section of the same ADR. A rule restated in two places drifts when one is edited.
  An example belongs next to the one rule it illustrates.
- **No open questions dressed as decisions.** A passage that is "open to correction" is an open
  question. It goes under Open Questions, or it is answered before merge and stated as a rule.
- **Current behavior names its release.** A snippet or sentence about what the compiler does now
  says which release, as `cnx@0.4.1`. "Today" with no release becomes false without anything
  failing.

### Code samples

Every code sample in an ADR is formatted, so a sample never differs from what the formatter
would make of it:

- **cnx:** copy the sample into a `.cnx` file, run `npx prettier --write` on it (the repository's
  prettier configuration applies the cnx plugin to `*.cnx` files), and copy the result back. A
  sample in syntax the grammar does not parse yet is formatted by hand in the plugin's style, and
  is put through the plugin once the grammar has it.
- **C and C++:** copy the sample into a `.c` or `.cpp` file, run `clang-format -i` on it with the
  repository's [`.clang-format`](../../.clang-format), which matches the C the transpiler
  generates (`sudo apt-get install clang-format`), and copy the result back.
- **A release's exact output** is pasted verbatim, labelled with its release (`cnx@0.4.1` emits:),
  and is not reformatted, because reformatting it would make it something the release does not
  emit.

### Sections

`Context`, `Decision`, and `References` appear in nearly every existing ADR and
the template treats them as required. Two things are easy to skip and
expensive to skip:

- **Error codes** — where a code is named is in the table above. Every code an
  ADR introduces is allocated in `docs/error-codes.md` in the same change, with
  its cause, and its row's ADR cell is filled in as the top of
  [`docs/error-codes.md`](../error-codes.md) describes. A code reserved and
  never allocated reads as implemented when it is not.
- **Scope-Context Matrix** — required for any ADR whose behavior a fixture can
  observe. Undeclared cells default to `off`, so an ADR without a matrix is
  indistinguishable from one claiming its feature cannot occur anywhere, and for
  an ADR the ADR column does not name, nothing in the gate will tell you. `off`
  is a claim that a cell **cannot exist**, and it is reviewed as one.

  An ADR that [the ADR column](../error-codes.md) names holds a
  `<!-- MATRIX-SEVERITY code: E0nnn -->` table for each code the column gives
  it, and an ADR with a matrix holds a code table for no other code. An ADR the
  column names that has no matrix yet carries this line instead, on a line of
  its own, where its Scope-Context Matrix section would go:

  ```markdown
  <!-- MATRIX-NONE -->
  ```

  The line makes "no matrix" a stated fact, so deleting an ADR's last table
  fails the gate unless the line is added in the same change. It does not lift
  the requirement above: it records where the requirement is unmet. The gate
  fails the line beside a `MATRIX-SEVERITY` or `MATRIX-POSITION` table, since
  either is a matrix, and the line in an ADR the column gives no code, so the
  line cannot outlive the codes it stands for. The line stands only for a code
  the column gives that ADR alone ([what a cell names](../error-codes.md)). A
  marker inside a fenced code block, like the one above, is an example: the gate
  reads none there, and it fails a fenced block left open, which would hide the
  markers after it: one that never closes, or one still open where another block
  opens. A block that shows a fence uses a longer outer fence. The gate reads a
  marker only alone on its line, from the first column, so prose that names one
  carries none; a line that starts like a marker but is not one fails. A table
  follows its marker before the next heading or marker, so a marker whose table
  was deleted fails rather than taking the next table's rows. A matrix table
  is one whose header row starts with `Context` and has at least three
  columns, or with `Position` and at least two. It ends at its first line that
  is not a table row, as in GFM. A matrix table that no marker claims fails
  too, so a table whose marker is misspelled or deleted is not lost.

The template carries the tooling limits and the two dimensions the axes cannot
see. [ADR-051](adr-051-division-by-zero.md) section 5 is the worked example,
including how it staged `warn` → `error` while a cell was known broken;
[ADR-070](adr-070-return-value-use.md) is the example of arguing rows to `off`
from the grammar.

## Renumbering history

GitHub issues and merged pull requests permanently reference the numbers that were current when
they were written. This table is how those references stay resolvable.

| Old     | New     | Title                       | When       | Why                                          |
| ------- | ------- | --------------------------- | ---------- | -------------------------------------------- |
| ADR-046 | ADR-105 | Prefixed Includes           | 2026-01-07 | Deferred to the v2 roadmap                   |
| ADR-051 | ADR-104 | ISR-Safe Queues             | 2026-01-07 | Deferred to the v2 roadmap                   |
| ADR-108 | ADR-064 | Volatile Keyword            | 2026-08-23 | v0 work mis-filed in the `1xx` band          |
| ADR-109 | ADR-065 | CodeGenerator Decomposition | 2026-08-23 | v0 work mis-filed in the `1xx` band          |
| ADR-110 | ADR-066 | DO-178C Compliance          | 2026-08-23 | Required for v1; mis-filed in the `1xx` band |
| ADR-112 | ADR-067 | All-Paths-Return            | 2026-08-23 | v0 work mis-filed in the `1xx` band          |
| ADR-113 | ADR-068 | Forever Loops               | 2026-08-23 | v0 work mis-filed in the `1xx` band          |
| ADR-114 | ADR-069 | Dead-Code / Reachability    | 2026-08-23 | Required for v1; mis-filed in the `1xx` band |
| ADR-115 | ADR-070 | Return-Value Use            | 2026-08-23 | Required for v1; mis-filed in the `1xx` band |
| ADR-111 | ADR-072 | Safe Hardware Abstraction   | 2026-11-18 | Promoted to the v1 roadmap                   |

A changed file stem is not a renumbering and does not belong in this table. ADR-022 was
rewritten in place in commit `1f56e2d8` (`adr-022-ternary-operator.md` was replaced by
`adr-022-conditional-expressions.md`), but it kept its number, so nothing needed to be
remapped.

### Why the 2026-08-23 corrections were needed

ADRs 100–106 were created on 2026-01-04 as a deliberate v2 bucket, and `a2277b87` moved two more
ADRs into that bucket three days later. But the convention lived only in those commit messages,
so every ADR filed afterward (108, 109, 110, 112, 113, 114, 115) simply continued the integer
sequence and landed in the wrong band. Writing the rule down here — and in CLAUDE.md — is what
stops that from recurring.
