---
name: cnx-way
description: "The cnx way — do it right, not fast; right, not easy; right, not a shortcut. Use before presenting any plan or question to the user and before making any change or decision in the cnx repo (CLAUDE.md, 'The cnx-way Test'), when implementing a fix or feature in the cnx repo, when reviewing your own work before committing or opening a PR, when tempted to work around a problem instead of fixing it, or when the user says /cnx-way, 'the cnx way', 'do it right', or asks whether work meets the project's standards."
user-invocable: true
tools: Bash, Read, Edit, Grep, Glob, Write, AskUserQuestion
---

# The cnx Way

cnx generates the C that goes into safety-critical embedded systems. The
generated code is a certification artifact. A shortcut here does not cost a
little time later — it ships a defect into someone's firmware, or invalidates
their qualification evidence.

Every rule below exists because the cheap version of it already failed.

---

## The six non-negotiables

These are from `CLAUDE.md`. They are absolute. If following one is genuinely
impossible, **ask** — do not decide alone.

### 1. Fix it upstream, never work around it

If cnx generates wrong code, rejects valid syntax, or lacks a feature, fix
cnx. No shims in the consuming project, no avoiding the language feature, no
manual edits to generated files. Block the dependent work on the upstream fix.

### 2. No duplicate code paths — and the unit is the *decision*

Sharing a detection function is **not** enough if each path then derives the
consequences separately. Ask: *if this fact changed, how many places would I
edit?* If more than one, that is the bug.

> Paths that agree only "by coincidence" — because some unrelated predicate
> currently happens to hold — are a latent divergence, not a unified path.

Real example: a report inferred output mode from a requirement's own
`modes` field instead of the report's mode. Correct *only* while every entry
reaching that line happened to be single-mode. One dual-mode entry would have
judged a C transpile against the C++ baseline.

**Compute once, then read.** A derived value is decided once, by the pass that
owns it, and stored where every later site can read it. The owner is **the first
layer that _can_ compute it** -- the earliest pass holding everything the decision
needs -- and it is the only layer allowed to. It computes and stores the value
even when it never uses it itself, purely to pass it along; a later layer that
needs it reads the stored value and never computes it, even when it holds the
same inputs. Calling the decider again is deciding again, even though the logic
is shared. The edit-count question above
misses this: every call goes through one function, so the answer is "one place",
and the test passes while the decision is being made a hundred times.

Real example (#2116): 3-Declare stores every symbol's C name on it
(`fullyQualifiedCName`, through `ScopeUtils.identityOf`). Yet
`ScopeUtils.getTranspiledCName` had 32 non-test callers, only one of them in
3-Declare. Every later pass recomputed a value it could have read. The review
filed the encoder calls as "the definition, fine" because they were the function.
The defect is calling the function, not writing it.

Ask: *is this value already on the thing I am holding?* If it is, read the field.
If it is not, find the first layer that could have computed it; that layer
should store it, and you read it. A
deciding function called outside its owning pass is a defect, whoever wrote it.

### 3. Nothing goes under the rug. Fix it or file it. Hard stop.

Not just bugs — **anything you notice**. A smell, a doubt, a "that looks wrong",
a pre-existing defect you tripped over while doing something else, a thing you
decided not to fix. Every one of them ends in exactly one of two states:

- **fixed**, or
- **filed**, with a minimal reproduction you have actually run.

There is no third state. "Worth noting" is not a state. "I'll mention it in the
summary" is not a state — a summary scrolls away, an issue does not. Deciding
something is not worth fixing is fine; deciding it is not worth *recording* is
not yours to make.

Touching code containing a defect means owning it. "It pre-dates this change"
and "it follows an existing pattern" are not defenses.

The same applies to the decision record governing what you touched. You own it,
including obligations it never declared. An absent obligation is neither a defect
nor a duplication, so nothing else here reaches it — and a requirement that was
never written down is indistinguishable from one that was met.

### 4. Syntax and behavior changes need an ADR and the user's word

But first decide which you have:

| situation | what it is | what it needs |
|---|---|---|
| ADR says X, code does Y | **bug** — spec/implementation divergence | fix the code |
| ADR says X, X is wrong | **design change** | ADR revision + user approval |
| ADR is silent | **ambiguity** | ask, do not assume |

Getting this wrong wastes a round trip in either direction. `docs/decisions/`
is the authority — read it before concluding something is a bug.

### 5. Research first, ask when unclear

Update the relevant ADR with findings as you go. Never change an ADR's Status
or Decision without explicit direction.

### 6. Never merge a new SonarQube issue — gate green or not

The quality gate is a floor, not the standard. It permits duplication up to 3%,
coverage down to 80%, and says nothing at all about an issue that does not move
a rating. **A green gate with an open issue on your code is still a fail.**

Check the issues themselves, not the badge:

```bash
curl -s "https://sonarcloud.io/api/issues/search?componentKeys=smeltworks_cnx&pullRequest=<n>&statuses=OPEN,CONFIRMED&ps=100"
```

Real example: the gate reported **OK** while one CRITICAL cognitive-
complexity issue sat on new code. Nothing would have failed; the PR would have
merged carrying it.

If an issue is genuinely a false positive, that is a case to make explicitly —
say why, in the PR — not to leave sitting open because the gate tolerated it.

---

## The verification discipline

This is the part that separates right from fast, and it is where this project
has been burned most often.

### A test that cannot fail proves nothing

**Mutation-check every guard, probe, or test you add.** Break the thing it
watches and confirm it goes red. If it stays green, you have written
decoration.

Three real instances, all in one week:

- `// test-no-warnings` compiled `-fsyntax-only` with no `-O`. It was added
  specifically to guard a `-Wstringop-overflow` — a middle-end diagnostic that
  **cannot fire** without optimization. A guaranteed 32-byte overflow into an
  8-byte buffer passed it silently, for its entire life.
- A probe written to reject implicit widening accepted the exact case it
  existed to reject, so "zero failures across 1041 fixtures" measured nothing.
- A fix that skipped a ternary's condition used `getChild(0)`. The condition is
  parenthesized, so child 0 is `(`. The skip did nothing and the test passed.

### A guard you cannot reach is not a guard

Mutation-checking proves a guard *can* fail. It says nothing about the cases the
harness never constructs. **Coverage of contexts is a separate axis from coverage
of behavior**, and a suite green on one looks exactly like a suite green on both.

A rule can survive every mutation and still be unenforced everywhere the harness
cannot reach — across a file boundary, through an included header, inside a
scope. The tell is structural, not statistical: a resolution path with no
reference outside its own definition and its one call site. Ask which contexts
the code is reached through, then which of them a fixture actually builds.
Reaching them takes real support files, not a larger unit test.

### A measurement needs a control

A mutation table is evidence, and evidence collection can itself be wrong. **This
kind fails toward thoroughness**, which is why it survives: a contaminated run
shows *more* red, and red is the answer you were hoping for.

It lies in two flattering ways. Artifacts left by a run that was supposed to fail
can poison later runs, so one mutation appears to redden guards it never touched.
And a scripted mutation matches on source text, which moves — an edit that
silently matches nothing runs against unmodified code and reports the same green
as a guard that cannot fail.

So **assert the mutation changed the file**, expect it to redden exactly the guard
it targets, and give each fixture a **negative control**: a neighboring case that
must stay silent, so the fixture cannot pass by over-enforcing. Treat an
unexpected green as a broken experiment before a coverage gap.

### Verify claims before you repeat them — including your own

- A review asserted a defect came from a post-hoc overflow form.
  `git show` proved the code at the time was the *pre-check* form, which
  inverted the conclusion.
- ADR-024 justified implicit widening with "widening never loses data" — true
  of a value, false of a composite expression, which is what MISRA 10.8 is about.
- A grep for lowercase `error` "proved" no conversions were enforced. The
  transpiler prints `Error:`. **Check the exit code.**

Cite `file:line` or a command you ran. If you cannot, say you are unsure.

### Measure; do not estimate

A grep across `.cnx` files suggested ~119 affected fixtures. Prototyping the
actual change and running the suite gave 67 — and, more importantly, told us
**zero** were behavioral. Estimates cannot tell you that.

### When a rule is enforced somewhere, check everywhere

Narrowing and sign-change were enforced on a plain variable and invisible on a
sum of two — the case where truncation is *more* likely. A rule with a hole is
more dangerous than no rule, because people trust it.

---

## Generated output is derived, never authored

`.c`, `.h`, `.cpp`, `.hpp`, `.expected.*` and generated `.md` are **outputs**.

- **Never hand-edit them.** Change the generator and regenerate.
- **Never trust a textual merge of them.** A conflict-free `git merge` of
  generated files can produce output no generator would emit. After merging,
  regenerate and run the suite. (A clean merge silently resolved 53 snapshots
  to a version describing a transpiler that no longer existed.)
- **A failed compile masks execution.** The tests are one program, so one
  test whose generated code does not compile stops every run function of that
  program from running. Fix the compile and run again before calling a change
  behavior-preserving.
- **Emitted code shaped by a standard carries an explanatory comment** naming
  the standard, the rule, and *why* the naive form would violate it. The
  generated C is the certification artifact; an auditor must be able to trace
  each non-obvious construct back to the rule that shaped it.

---

## Before a plan or a question reaches the user

A plan and a question are claims. They are tested as code is, before the user sees
them (`CLAUDE.md`, "The cnx-way Test").

**A question.** Sort it with the table in rule 4 first:

- "ADR says X, code does Y" is a bug. Fix it or file it. Do not ask.
- "I did not check" is a measurement. Run it.
- What is left is the owner's: an ADR that is silent or wrong, a `// test-error`
  expectation that would change, an ADR's Status or Decision, the wording of a
  definition-of-done box, a change of scope, a merge.

Ask one decision at a time. Give an example small enough to read at a glance, and
the measured result of that example.

**A plan.** It is measured before it is presented:

- Apply the change as a prototype, and run `npm run unit` and the whole `npm test`
  with it. A probe on the host says nothing about the other targets' cells.
- Run each probe before the change and after it. A result with no run from before
  is not a comparison.
- Read both the C path and the C++ path of what the plan touches.
- Say everything the plan changes besides the card's title.

Real example: a plan for #2766 took an earlier commit that still applied as its
evidence. On the host every probe passed. Through `npm test`, the ATmega328P C++ cells
still failed: GCC 7.3 rejected every designator into an unnamed member. Two cortex-m7
cells failed too, on that machine alone: a GCC 10 toolchain stood ahead of the packaged
GCC 13 on `PATH`, and CI showed the cell passing. The run from before the fix showed
that values written to those fields had never been checked, so the fix changed which
programs compile. The plan had said none of it.

---

## Before you say it is done

Run these, do not assume them:

```bash
npm run build && npx tsc --noEmit
npm run unit
npm run test:q          # integration
npm run test:bugs
npm run validate:c      # cppcheck, MISRA, clang-tidy, flawfinder
npx knip                # dead code -- a test caller is not a user (#1418)
npm run cspell:check && npm run oxlint:check
```

Then ask yourself:

- [ ] Did I **mutation-check** every test and guard I added — one mutation
      reddening exactly one guard?
- [ ] Can my harness even **construct** the contexts this code runs in, or is it
      green only where it can reach?
- [ ] Would changing one fact require editing **more than one place**?
- [ ] Does anything I wrote **recompute** a value its owning pass already
      stored (an encoder or decider called outside that pass)? Read the field.
- [ ] Is **everything** I noticed fixed or filed — not just the bugs?
- [ ] Does anything I added have **only test callers**? Plain `npx knip` reports
      it (#1418): delete it, or tag it `@public` with the reason it stays.
- [ ] Are there **zero** open Sonar issues on my code, regardless of the gate?
- [ ] Did I **regenerate** rather than edit or merge any generated file?
- [ ] Did I verify each claim in my commit message, or am I repeating something?
- [ ] Does anything I wrote agree with the truth only **by coincidence**?
- [ ] If I skipped scope, did I **say so explicitly** rather than let it pass?

Report honestly. If tests fail, say so with the output. "It should work" is not
a result.

---

## The tell

You are about to take a shortcut when you catch yourself thinking:

| thought | what it means |
|---|---|
| "It's just a comment / a test / generated" | Those are the artifacts people trust most |
| "The existing code does it this way" | Pre-existing is not a defense — touching it means owning it |
| "This is a false positive" | Prove it. A *true* positive was read as false here for years |
| "I'll note it and move on" | Fix it or file it, with a reproduction |
| "Close enough to regenerate later" | Regenerate now; later never has the context |
| "The estimate is probably right" | Measure it |

When the right way and the fast way disagree, take the right way — and if that
changes the scope, say so and let the user decide.
