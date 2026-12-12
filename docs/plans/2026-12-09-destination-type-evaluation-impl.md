# Destination-Type Evaluation (#1754) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Read `.claude/skills/cnx-way/SKILL.md` before Task 1, and again before calling any pull request ready.

**Goal:** Evaluate every cnx expression at its destination's type: each operand is checked against that type and widened to it before any operator runs. With `u8 a = 200`, `u16 wide <- a + a` then gives 400, and every narrowing, sign and category check still applies, operand by operand.

**Architecture:** One decision, made once. 2.1 Analyze already walks every value position (`ValuePositions`). It becomes the only layer that decides each value site's destination type and the type each operator runs at, and it stores both on `IAnalyzedFile`. Every 2.1 check and every 2.2/2.3 reader reads the stored decision instead of deriving it. Today that derivation runs in three passes. The refactor lands first, with no output change (Stage 1). The rule then flips inside the one decider (Stages 2–4).

**Tech Stack:** TypeScript on Node (`tsx`), the transpiler under `src/cnx/`, vitest unit tests, and `.test.cnx` fixtures. Each fixture runs for host, cortex-m7 and atmega328p, in C and C++; it executes on host only. The ADR gates are in `scripts/adr-matrix.ts` and `scripts/adr-independence.ts`.

**Spec:** issue #1754, its body and its 2026-09-28 comment; #1757's slice ruling; and the rulings ledger below. An earlier draft of the ADR text, never pushed, was raw material and **not** the spec, for three reasons. It predated the ADR structure rules (`docs/decisions/README.md`, "A decision, not the record of reaching it"). It named other codes than the card. And it added rules nobody ruled on. Task 0.3 rebuilt the text from the ledger, and #2704 merged it.

## Where this stands

Each line here is a dated fact with its evidence. This section is not kept current: #1754 is the live record, and the pull requests below say what has landed. The checkboxes were last kept on 2026-12-10, so Tasks 0.3 and 0.4 show open boxes although #2704 landed them.

- **2026-12-07:** the owner wants one PR at a time.
- **2026-12-09: Task 0.1 done.** The measurements (X2–X5, X8) and questions Q1–Q5 were posted on #1754 with the owner's OK: https://github.com/smeltworks/cnx/issues/1754#issuecomment-7553545278. #2670's reference to Q2 resolves there.
- **2026-12-09: Gate 0 answered.** The owner answered on #1754: Q1 B, Q2 A, Q3 confirmed, Q4 A, and Q5 "works for me, let's go". Q6 was answered the same day, on #2583 (Q6 below).
- **2026-12-10: #2611 merged,** writing Q6's rule into ADR-034.
- **2026-12-11: PR 1 merged as #2704** (Tasks 0.3 and 0.4). Two departures from the tasks below are recorded in them: the range position is `range-write`, not `bit-range-write`, and `learn-cnx-in-y-minutes.md` moves to Task 5.
- **2026-12-11: Stage 1 (Tasks 1–3) opened as #2720.** Its rulings are listed in https://github.com/smeltworks/cnx/pull/2720#issuecomment-7656809498.
- **2026-12-12: the bounded case of Task 9's fold moved to #2602's PR 2,** #2730 (`b3b05010f`). Task 9 inherits the rest: https://github.com/smeltworks/cnx/issues/1754#issuecomment-7655913110 and https://github.com/smeltworks/cnx/issues/1754#issuecomment-7657193896.
- **What waits on this card (2026-12-12):** #2604 (w0c) and #2588 (owner, 2026-12-06), both open. Task 11 is the part they need.
- **Measurements and filings:** measured on `main` at `903fd9ece` (`cnx@0.4.1`). #2670 was filed from this survey.

## Rulings ledger

Each rule carries one of three labels:

- **Owner:** the owner's own words (the `>` lines on #1754 and #1757).
- **Derived:** follows from Owner rules by the argument given.
- **Silent:** nothing decides it, so it is a question for the owner.

The ADR carries none of these labels, per `docs/decisions/README.md`. This ledger and the issue do.

| id  | rule                                                                                                                                                                                                            | label                                                                                 | source                                             |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------- |
| R1  | The destination's type is fixed first. Each operand is checked and widened to it, then the operators run at that type                                                                                           | Owner                                                                                 | #1754, 2026-09-27                                  |
| R2  | A bit range takes the type of what it is combined with, and its width must be no more than that type's. A narrower range is zero-padded, and against a float its bits are the float's                           | Owner                                                                                 | #1754, 2026-09-27                                  |
| R3  | Widening is same-category only, and a cast is a destination                                                                                                                                                     | Owner                                                                                 | #1754, 2026-09-27                                  |
| R4  | `u16 r <- (x32 * x64)[0, 16]`: the operands meet at u64, multiply there, and the range takes 16 bits as a u16                                                                                                   | Owner                                                                                 | #1754, 2026-09-27                                  |
| R5  | Everything on the right is of the type on the left, unless an intentional cast captures it. A range "gets its type from what it is compared to"                                                                 | Owner                                                                                 | #1754, 2026-09-28                                  |
| R6  | A slice write is an exactly-typed copy: `buf[0, 4] <- magic` with a `u32 magic` is an error                                                                                                                     | Owner                                                                                 | #1757, 2026-09-27 (implemented by #1757, not here) |
| R7  | A literal operand must fit the type its arithmetic runs at. "Yes, error" was the answer for `u32 r <- b + 300` while that compiled at u8                                                                        | Owner, but recorded by a bot                                                          | #1618 comment 6379394725, 2026-10-24. See Q3       |
| D1  | `~` and shifts run at the destination's type: `u16 r <- ~a` is 0xFF37, and `u16 r <- a << 8` is legal                                                                                                           | Derived from R1                                                                       |                                                    |
| D2  | A comparison's two sides meet at the wider of their types, and a literal must fit that type, so `a > 300` is E0868                                                                                              | Derived from R5's "compared to" and from the card's wording, which the owner endorsed |                                                    |
| D3  | A subscript, a shift count, a range's base, an array dimension, an enum value and a variadic argument have no destination. Each is evaluated on its own                                                         | Derived                                                                               |                                                    |
| D4  | Parentheses start no destination. A call starts one for each argument, and a ternary's arms share the ternary's destination                                                                                     | Derived from R5                                                                       |                                                    |
| D5  | A cast distributes over what it encloses, its modifier included, so `(clamp u16)(c - d)` clamps each operand                                                                                                    | Derived from R3 and ADR-044's "a cast keeps its operand's behavior"                   |                                                    |
| D6  | A full-width range in a signed destination is the value's bits (`i8 r <- b[0, 8]` with 0xFF gives -1). A narrower range is zero-padded and never negative                                                       | Derived from R2                                                                       |                                                    |
| D7  | `(f32)b[0, 8]` becomes the byte as a float's low bits, no longer the byte's value (160.0 becomes a denormal). This is a **silent change of meaning** and needs a release note                                   | Derived from R2 and R3                                                                |                                                    |
| D8  | A lone integer written into a float, `f32 r <- i`, is an error (code per Q1)                                                                                                                                    | Derived from R5                                                                       |                                                    |
| D9  | A compile-time constant is judged at the type it is evaluated at. `u16 w <- A + A` with a read-only `u8 A = 200` is 400, not E0910                                                                              | Derived from R1                                                                       |                                                    |
| D10 | clamp saturates and wrap wraps at the evaluation type, and an n-bit destination saturates at n bits                                                                                                             | Derived from R1 and ADR-044                                                           |                                                    |
| D11 | A destination of target-set width (`int`, `long`, `size_t`) is evaluated at its width on the program's target, as a `size_t` operand already is (`cnx_clamp_add_u64` on host, `cnx_clamp_add_u32` on cortex-m7) | Derived from R1 and ADR-024's target widths                                           |                                                    |

## Measured on `903fd9ece`

`python3 -I docs/plans/2026-12-09-destination-type-evaluation-measure.py <checkout> <scratch>` prints the commit it measured and one row per probe (54 in all). Re-run it before quoting a row, because a table is only as fresh as its commit. In every probe below `a` is a `u8` equal to 200 unless stated.

| probe                                                                           | `903fd9ece`                                                               | under R1–R6                                    |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------- |
| `u16 wide <- a + a`, and the same at compound, argument, return and ternary arm | `cnx_clamp_add_u8(a, a)`: 255                                             | 400                                            |
| `u32 big <- a * a`                                                              | 255                                                                       | 40000                                          |
| `u16 r <- 300 + a`, `a + 300` (`a` = 1)                                         | E0868 "300 exceeds u8"                                                    | 301                                            |
| `u8 r <- 300 + a`                                                               | E0868                                                                     | E0868                                          |
| `i16 r <- s * s` (`i8 s` = -100)                                                | 127                                                                       | 10000                                          |
| `u64 r <- x * x` (`u32 x` = 0x10000)                                            | 4294967295                                                                | 4294967296                                     |
| `u16 r <- (u16)(a + a)`                                                         | 255                                                                       | 400                                            |
| `u8 r <- (u8)(w + w)` (`u32 w` = 3)                                             | accepted: 6                                                               | E0869                                          |
| `u8 r <- (u8)(w + 1)` (`u16 w`)                                                 | accepted                                                                  | E0869 (X2)                                     |
| `u8 r <- (u8)w` (`u32 w`), control                                              | E0869                                                                     | E0869                                          |
| `f32 r <- (f32)(i + j)`, `f32 r <- i + j`, `f32 r <- i` (`u32`)                 | accepted                                                                  | error (Q1, D8)                                 |
| `u16 r <- ~a` (`a` = 0xC8)                                                      | `(uint8_t)~a`: 0x37                                                       | 0xFF37                                         |
| `u16 r <- a << 8`                                                               | E0873                                                                     | 0xC800                                         |
| `bool r <- a + a > w` (`u16 w` = 300)                                           | false                                                                     | true                                           |
| `bool r <- a > 300`                                                             | accepted, always false                                                    | E0868 (D2)                                     |
| `u16 w <- A + A` (read-only `u8 A` = 200)                                       | E0910                                                                     | 400 (D9)                                       |
| `u16 r <- c + d` (`mut wrap u8` 200, 201)                                       | `c + d`: 401, through C's integer promotion. ADR-044 on `main` says 145   | 401 (X4)                                       |
| `u16 r <- (clamp u16)(c - d)`                                                   | `(uint16_t)(c - d)`: 65535                                                | 0 (D5)                                         |
| `i8 sr <- b[0, 8] + sa`                                                         | E0869 "u8 to i8"                                                          | valid                                          |
| `u8 r <- b[0, 16]`, `u8 r <- b[0, 16] + a`                                      | E0869, the first naming "a 16-bit extraction"                             | E0869 naming the range's width                 |
| `u8 r <- b[0, 8] + b[8, 8]` (`b` = 0xFFFF)                                      | `cnx_clamp_add_u8(…)`: 255, already clamped (the card's "wraps" is stale) | 255                                            |
| `f32 fr <- b[0, 32] * k` (0x40200000, 2.5)                                      | 2689597440                                                                | 6.25                                           |
| `f32 r <- (f32)b[0, 8] * k` (`b` = 0x40)                                        | 160                                                                       | the byte as a float's low bits, times `k` (D7) |
| `u32 r3 <- a[0, 8] + s` (`u32 a` = 3, `i32 s` = -2)                             | 4294967295                                                                | error (Q1)                                     |
| `i32 t <- s + a[0, 32]` (-2, 0xFFFFFFFF)                                        | 2147483647                                                                | -3 (X3)                                        |
| `i32 r <- s + b[0, 16]` vs `b[0, 16] + s`                                       | the first is accepted, the second is E0869                                | the same for both orders (X5)                  |
| `u32 r <- s + b[0, 16]` vs `b[0, 16] + s`                                       | the first is E0869, the second gives 4294967295                           | the same for both orders (X5)                  |
| `u32 r <- a + s` (`u32 a`, `i32 s`)                                             | E0810                                                                     | Q1                                             |
| `u16 r <- s + s` and `u16 r <- s` (`i8 s`)                                      | E0869 (sign change)                                                       | Q1                                             |
| `reg[0, 12] <- a * a` (`mut u32 reg`)                                           | `cnx_clamp_mul_u8` masked: 255                                            | 4095                                           |
| `reg[0, 4] <- a`, `reg[0, 4] <- 0xFF`                                           | accepted; stores 8 and 0xF                                                | E0869 and E0868 (#2670)                        |
| `reg[0, 12] <- s` (`i8 s` = -3)                                                 | accepted, 0xFFD                                                           | Q2                                             |
| `buf[0, 2] <- magic` (`u32`)                                                    | accepted, serializes bytes                                                | error (R6, which is #1757's job)               |
| `takeSize(a + a)` (C `size_t` parameter)                                        | `cnx_clamp_add_u8`: 255                                                   | 400 at the target's width (D11)                |
| `takeFast(a + a)` (C `uint_fast16_t` parameter)                                 | `cnx_clamp_add_u8`: 255                                                   | Q4                                             |

## Owner questions (Gate 0)

Each question names the rule that fails to answer it. Ask with these lines and the counts from Task 0.2.

**Q1: which code does an operand get when its destination cannot take it?** R1 and R3 make it an error, but no rule says which code. The card names E0810 (box 4 for `(f32)(i + j)`, and the 09-28 comment for `a[0, 8] + s`). It was written before E0945, the Rule 10.3 code for a conversion across categories, existed.

```cnx
u32 r1 <- a + s; // u32 a, i32 s -- cnx@0.4.1: E0810
u16 r2 <- s + s; // i8 s -- cnx@0.4.1: E0869 (sign change)
u32 r3 <- a[0, 8] + s; // cnx@0.4.1: accepted, 4294967295
f32 r4 <- (f32)(i + j); // u32 i, j -- cnx@0.4.1: accepted
f32 r5 <- i * k; // u32 i, f32 k -- cnx@0.4.1: E0810 (an owner-ruled example, 2026-09-26)
```

- **(A)** The operand gets the code the same value gets alone: E0869 for width or sign, E0945 for category. E0810 stays for operands that meet with no destination, as in a comparison. The five lines give E0869, E0869, E0869, E0945 and E0945. Boxes 4 and 5 are amended to name those codes. r5 is the example ADR-024 states for the 2026-09-26 ruling, "the same compile error as a signed/unsigned mix": (A) moves it off E0810, so (A) revises that ruling's code. ADR-024's E0810 `error` cells would also lose every fixture with a destination, and would need comparison fixtures in each context to stay filled.
- **(B)** E0810 for any operand of another category or signedness when an operator is present, and a lone value keeps E0869 or E0945. All five lines give E0810. E0810's cause text becomes "an operand of another category than the type it is evaluated at", and its message no longer says "combines operands", because in r2 both operands are `i8`.
- **Recommendation: (B).** It keeps the code the card names (box 4) and the code of the ruled example r5, and it keeps ADR-024's E0810 matrix filled. The rule stays simple: an operator present means Rule 10.4 and E0810, and a lone value means Rule 10.3 and E0945 or E0869. Width is E0869 in both. (A) is the cleaner single-conversion rule, but it revises a ruled code.
- Task 0.2's counts go beside both options.

**Q2: a signed value written into a bit range.** ADR-007 says a write "takes what the read yields", which is n unsigned bits, so a signed value is a sign change. R2 says a range has no type of its own and takes the type of what it is combined with. The two give different answers.

```cnx
reg[0, 12] <- s; // i8 s = -3 -- cnx@0.4.1: accepted, stores 0xFFD
REG.H[0, 12] <- a ^ b; // i8 a, b -- cnx@0.4.1: accepted
```

- **(A)** A range that is written is n unsigned bits, so a signed value is E0869. The bits are written out explicitly as `reg[0, 12] <- ((i16)s)[0, 12]`, which `cnx@0.4.1` already accepts.
- **(B)** The range takes the value's category, the operators run at n bits of it, and its two's-complement bits are stored.
- **Recommendation: (A).** It keeps one sign rule at every destination and keeps ADR-007's read and write symmetric, and the reinterpretation is written where it happens. #2604's w0c write follows the choice either way.

**Q3: the `b + 300` example.** R7 came on 2026-10-24, after R1. It answered "yes, error" for `u32 r <- b + 300` with `u8 b` while that compiled at u8, and ADR-044 on `main` states the example as E0868. Under R1 the addition runs at u32, where 300 fits. R7's rule, "a literal fits the type its arithmetic runs at", still holds; only its example's outcome changes. The card's box 2 asks for `u16 wide <- 300 + a` to give 301.

- **To confirm:** `u32 r <- b + 300` is legal and gives b + 300, and R7 stands as the rule it states.

**Q4: a destination of unknown width.** R1 evaluates at the destination's type. ADR-024 gives `int`, `long` and `size_t` their width from the program's target, so they are not part of this question (D11). `int_fastN_t`, `uint_fastN_t` and `intmax_t` have no width any rule fixes, and ADR-044 says an integer of unknown width never selects saturating arithmetic. No rule says what type `a + a` runs at for such a destination. Today such an operand gets plain C (`u64 r <- hdrFast + a` emits `hdrFast + a`).

```cnx
#include "sensor.h" // void takeFast(uint_fast16_t v);

void send(u8 a) {
    takeFast(a + a); // cnx@0.4.1: takeFast(cnx_clamp_add_u8(a, a)), 255
}
```

- **(A)** Widen each operand to the destination's C type and run plain, unsaturated C arithmetic there, as ADR-044 already does for an operand of unknown width: `takeFast((uint_fast16_t)a + (uint_fast16_t)a)`, which gives 400.
- **(B)** Make it an error: such a destination takes no operator, and the program writes a cast to a fixed width, `takeFast((u16)(a + a))`.
- **Recommendation: (A).** It extends ADR-044's existing unknown-width rule from operands to destinations, and needs no new rule.

**Q5: how the work splits into PRs, and when.** The recommendation is the five PRs in the PR map at the end, in order. Gate 0's docs PR goes first, and the owner moves ADR-024 to WIP when it merges ahead of the compiler. The owner also picks the slot after #2611.

**Q6: a whole bitmap as destination. Answered; the rule's home is ADR-034, through PR #2611.** The owner confirmed this to the #2611 session on 2026-12-09, and the ruling is recorded on #2583: https://github.com/smeltworks/cnx/issues/2583#issuecomment-7552172740. It reached this plan relayed by that session.

- The constant takes the bitmap's 8-bit type. Ordinary 8-bit arithmetic then runs, carry included, so `c +<- 2` from MODE = Fault and COUNT = 0 gives MODE = Idle and COUNT = 1.
- The owner's words: "in the bitmap case, if the field is an enum, the normal enum clamping has to apply AFTER deciding which bits fill it."

PR #2611 wrote this rule into ADR-034 and merged on 2026-12-10. It replaced the per-field and no-carry text, which had no owner ruling behind it. ADR-024's order-of-operations section links to ADR-034's rule and does not restate it (Task 0.3).

Two questions were left to #2611, not to this plan. ADR-034 answers both as #2611 merged it, in its whole-bitmap section and its Enum-Typed Fields rules:

- what run-time enum treatment means for a non-member, a gap included;
- whether a constant step that can produce a non-member, such as `c +<- 3` or `c |<- 0x03`, is an error.

## Defects found while measuring

| id  | defect                                                                                                                                                                                      | disposition                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| X1  | A bit-range write takes a wider value and drops its high bits                                                                                                                               | Filed as #2670; fixed by Task 11                                                                                                                    |
| X2  | `(u8)(w + 1)` is accepted while `(u8)w` is E0869 (a rule enforced on a value and not on a sum)                                                                                              | Fixed by Task 7. The card row is added by Task 0.1                                                                                                  |
| X3  | `i32 t <- s + a[0, 32]` gives 2147483647                                                                                                                                                    | Fixed by Task 10. The card row is added by Task 0.1                                                                                                 |
| X4  | `u16 r <- c + d` with `wrap u8` operands gives 401 through C's integer promotion, while ADR-044 on `main` says 145                                                                          | The rule changes to 401. Task 5 writes the widening in the C instead of leaving it to promotion (Review Focus 2). The card row is added by Task 0.1 |
| X5  | Operand order changes acceptance (`s + b[0, 16]` vs `b[0, 16] + s`): two composite-category rules disagree (`OperandTyper.compositeType` vs `EssentialCategory.of`)                         | Fixed by Task 4 (one category rule) and Task 10 (fixtures for both orders). The card row is added by Task 0.1                                       |
| X6  | Three facts are each computed in several places: the composite integer type in 2.1, 2.2 and 2.3; the destination three ways in 2.1 and again in 2.2; and the chain constant in three passes | Fixed by Tasks 1–3                                                                                                                                  |
| X7  | `(clamp u16)(c - d)` emits a bare cast and gives 65535                                                                                                                                      | Not a defect on `main`: ADR-044 says a cast's modifier governs the cast's value in the arithmetic around it. D5 changes it to 0 in Task 7           |
| X8  | The card's title row (45) is stale; it has been E0868 since #1618. Box 4's "`b[0, 8] + b[8, 8]` … clamps" already holds                                                                     | Task 0.1 card comment. Box 4 still needs a fixture that pins it                                                                                     |

## Global Constraints

- **ADR text** follows `docs/decisions/README.md`. The ADR:
  - has no `#NNNN`, no provenance and no "owner ruling";
  - labels current behavior `cnx@0.4.1`;
  - runs cnx samples through `npx prettier --write` and C samples through `clang-format -i` with the repository's `.clang-format`;
  - has no diagnostics table and no fixture paths;
  - states each rule once, so ADR-044 and ADR-007 link to ADR-024's rule.

  A paragraph the PR rewrites leaves with none of its old provenance (touching it means owning it). The rest of ADR-024 is #2632's sweep.

- **Gates:** `npm run adr:independence:check` and `npm run coverage:matrix:check` pass in every PR.
- **Status:** never change an ADR's Status. The owner moves ADR-024 (Implemented) to WIP.
- **Generated files** (`*.test.c`, `.h`, `.cpp`, `.hpp`, `*.expected.*`) are regenerated with `npm test -- <path> --update` and never edited. Run `npm run test:q` again after every update, because a snapshot mismatch hides execution.
- **Execution fixtures** check every value with a unique return code (`if (r != 400) { return 1; }`) and return 0 only when all pass. Calls stay out of `if` conditions (MISRA 13.5). The operands are file-scope `mut` variables or parameters. A read-only `u8 a <- 200` is a compile-time constant and takes the E0910 path instead, and a local `mut` that nothing writes is E0899.
- **Fixture discipline:**
  - Every new fixture has a negative control beside it.
  - Every new fixture is mutation-checked: one mutation reddens exactly the fixture it targets, and the run asserts that the mutation changed the file.
  - A unit test names its fixture's mutation in a comment.
- **Layers:** a 2.1 module never reaches `TranspileState` (depcruise `*-reads-no-later-pass`), and a contract shared across passes lives in `src/cnx/types/`.
- **Naming:** spell names out, with no invented abbreviations.
- **Sonar:** zero open issues on the PR (`statuses=OPEN,CONFIRMED`), whatever the quality gate says. `npx knip` reports nothing new.
- **Before pushing:** run `npm run test:gate` on AC power only, when `cat /sys/class/power_supply/AC/online` prints 1. On battery, rely on CI.
- **The card:** tick a DoD box only with evidence, in the same push that makes it true. Never reword a box; Q1 amends boxes 4 and 5 only with the owner's OK.

## Review Focus

These are the five input classes the card implies but no DoD box tests, most likely to bite first.

1. **A destination of target-set or unknown width.** `size_t` and C `int` are evaluated at each target's width (D11), so atmega328p's 16-bit `int` saturates at 32767. `uint_fast16_t` follows Q4's answer. Both are checked on all three targets and in C++, in Task 6.
2. **C promotion standing in for the rule.** On atmega328p `int` is 16 bits. Every widening must therefore be a leaf cast in the C: `u32 r <- c + d` with `wrap u16` operands must not rely on promotion. Execution runs on host only, so the snapshot is the guard. Its test is in Task 5.
3. **A destination declared across a file boundary:** a parameter of a function in an included `.cnx` (direct and transitive), a C header parameter, a scope method's parameter called from another file, and a `for` header. A destination 2.1 cannot type must fail loudly, never fall back to typing from the operands. Its test is in Task 6.
4. **Side-effecting operands are evaluated once** after widening: `u16 r <- next() + next()`, `t[next()] +<- a + a` and `(u16)(next() + a)`, checked with a call counter. Its test is in Task 5.
5. **Operand order.** Every mixed-operand fixture also runs with its operands swapped (X5). Its tests are in Tasks 4 and 10.

## Architecture: the one decision and who owns it

2.1 Analyze is the first layer that holds both where a value lands (`ValuePositions`) and the typing context (`OperandTyper` with `IAnalysisContext`), so it owns three facts:

| fact                                    | today, computed by                                                                                                                                                                                                                                                                                                               | after Stage 1, computed by                                  | read by                                   |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------- |
| a value site's destination type         | `ValuePositions` (the site only); `IntegerConversionAnalyzer.checkDeclaration` (`type.text`); `checkSite` (`OperandTyper.typeOfTarget`); and again in 2.2 by `FilePlanner.planExpectedTypes` (`spellSite`, `assignedValueType`, `argumentExpectedType`)                                                                          | `ValuePositions`, stored as `IValueSite.destination`        | every 2.1 check; 2.2 spells its C from it |
| the type each operator node runs at     | `CompositeType.integerOf` through `OperandTyper.compositeType`, uncached. Called by `IntegerConversionAnalyzer` (`conversionSource`, `levelRange`, `checkCompound`), `ShiftAnalyzer.shiftedType`, `FilePlanner` (`compositeClampType`, `integerTypeOf`, `planCasts`, `lazyTernaryType`, `overflowChain`) and the walker's thunks | `Evaluations.of`, stored as `IAnalyzedFile.evaluations`     | the same readers, reading the map         |
| clamp or wrap; a constant chain's value | `OverflowBehaviorUtils.ofLeaves` (2.2). The chain constant is folded three times: `IntegerConversionAnalyzer.foldAt`, `PlanTyping.constantValue` and `CodeGenWalker.constantValue`                                                                                                                                               | `Evaluations.of`, as `IEvaluation.overflow` and `.constant` | 2.2's helper choice; 2.3                  |

The new contracts live in `src/cnx/types/`, one per file, following the repository's pattern:

```ts
/** The type one expression node is evaluated at (ADR-024, order of operations) */
interface IEvaluation {
  /** Every leaf below this node is converted to this type before its operators run */
  readonly type: IOperandType;
  readonly origin: TEvaluationOrigin;
  /** Decided from the leaves and any enclosing cast's modifier (ADR-044) */
  readonly overflow: TOverflowBehavior;
  /** The node's value when it is a constant chain, folded at `type`; else null */
  readonly constant: TFold | null; // TFold moves to src/cnx/types if it is not there
}

type TEvaluationOrigin =
  | { readonly kind: "destination"; readonly site: TValueSite }
  | { readonly kind: "cast" }
  | { readonly kind: "meeting" } // comparison sides, a range's base: the widest operand
  | { readonly kind: "standalone" }; // subscript, shift count, dimension, enum value, variadic argument

interface IEvaluations {
  readonly of: ReadonlyMap<TExpression, IEvaluation>;
}
```

`Evaluations.of(program: IProgramSyntax, positions: IValuePositions, context: ITypingContext): IEvaluations` lives in `src/cnx/TRANSPILE/1-Analyze/helpers/Evaluations.ts`. It runs in `runAnalyzers` straight after `ValuePositions`, before any analyzer that reads it, and it is **the only caller** of the composite-typing code.

---

## Gate 0: the definition, and the owner's approval (PR 1, docs and matrix tooling)

### Task 0.1: Put the measurements on the card

**Files:** none. This is a comment on #1754.

- [x] **Step 1:** Posted on 2026-12-09 with the owner's OK: https://github.com/smeltworks/cnx/issues/1754#issuecomment-7553545278. The posted text is Appendix A plus Q1–Q5, with the plan's internal labels replaced by plain wording.

### Task 0.2: Count what each Q1 option moves

**Files:** a throwaway counting script in the job's scratch directory. It is not committed.

- [ ] **Step 1:** Classify every E0810 and E0869 line in `tests/**/*.expected.error` by position, using `scripts/matrix/FixturePosition.ts`. Count the fixtures whose code changes under Q1 (A) and under (B).
- [ ] **Step 2:** Put both counts, with the fixture lists, into the Q1 question for the owner.

### Task 0.3: ADR-024 defines the order of operations

**Files:**

- Modify: `docs/decisions/adr-024-type-casting.md`. Replace "Correction: widening a composite expression is not safe" with "Order of operations: the destination's type comes first". Rewrite the bit-range paragraph under the operand rules, the summary table and the Rule 10.3 paragraph.
- Modify: `docs/decisions/adr-044-primitive-types.md` ("An operation happens at …", the literal-fit bullet, "Compile time first"); each becomes a link to ADR-024.
- Modify: `docs/decisions/adr-007-type-aware-bit-indexing.md`: the bit rows and the write sentence, per Q2.
- Modify: `docs/error-codes.md`: the cause text of E0810, E0868, E0869, E0873, E0910 and E0945, per Q1. **Leave the ADR cells as they are.** A cell may name ADR-024 only if ADR-024 holds a `MATRIX-SEVERITY` table for that code. E0810, E0868, E0869 and E0945 already name it; E0873 (`—`) and E0910 (`ADR-017, ADR-036, ADR-044`) do not, and listing every ADR whose text states a case is #2666.
- ~~Modify: `docs/learn-cnx-in-y-minutes.md`: the widening section.~~ Moved to Task 5 (2026-12-10). Its widening sample, `u32 large <- small;`, holds under both rules, and the docs-first precedents `de8136407`, `8d7884fa3` and `a21a9d993` changed neither it nor the CHANGELOG.

- [ ] **Step 1:** Rebuild the text on `origin/main` from the ledger as answered, borrowing prose from the earlier draft (see Spec) where it still holds. Each rule is stated once. Every position on the card's "What the full definition has to cover" list gets its sentence, as do the slice write (a link to ADR-007's rule), the bit-range write (Q2), the unknown-width destination (Q4) and a whole bitmap as destination (Q6: a link to ADR-034's rule, which PR #2611 writes; never a restatement).
- [ ] **Step 2:** Format the samples with `npx prettier --write` for cnx and `clang-format -i` for C, then copy them back.
- [ ] **Step 3:** Run `npm run adr:independence:check && npm run coverage:matrix:check && npx prettier --check docs`. Expected: all pass.
- [ ] **Step 4:** In the PR body, map each item on the card's list to its ADR heading. Then list every derived rule that silently changes code `cnx@0.4.1` accepts, each with its before and after values from the measured table, as its own line for the owner to approve: D1 (`~a` 0x37 becomes 0xFF37), D2 (`a > 300` becomes E0868), D7 (`(f32)b[0, 8] * k` 160 becomes the bits' value), D8 (`f32 r <- i` becomes an error), D9 (`A + A` E0910 becomes 400) and D11. A long ADR diff does not count as approval of them.
- [ ] **Step 5:** When the owner approves and the PR merges, tick box 1 with the merge SHA.

### Task 0.4: The matrix knows the two new destinations

**Files:**

- Modify: `scripts/matrix/MatrixCell.ts`: add `"cast-operand"` and `"range-write"` to `POSITIONS`. The parse tree cannot tell a scalar's bit range from an array's or a string's range, so the position is named for what the classifier sees (2026-12-10).
- Modify: `scripts/matrix/FixturePosition.ts`: classify a diagnostic inside a cast's operand, and one on a bit-range write's value.
- Test: the position test beside it in `scripts/__tests__/`.
- Modify: ADR-024's E0868 and E0869 `MATRIX-POSITION` tables. Add both rows at `warn`, since an unmeasured cell is `warn`, never `off`.

**Interfaces:** produces the position names `cast-operand` and `range-write`, which Tasks 7 and 11 occupy.

- [ ] **Step 1:** Write the failing tests:
  - `classifies a diagnostic inside (u8)(w + 1) as cast-operand`
  - `classifies a diagnostic on the value of reg[0, 4] <- a as range-write`
  - the control: `still classifies u8 r <- a + w as declaration-initializer`
- [ ] **Step 2:** Run `npx vitest run scripts/__tests__/<that file>`. Expected: the two new tests fail.
- [ ] **Step 3:** Implement the two classifications.
- [ ] **Step 4:** Re-run the tests and expect PASS. Then delete the cast branch, re-run, and confirm that exactly the cast test goes red. Restore the branch.

---

## Stage 1: one decision, read everywhere, with no output change (PR 2)

The pass criterion for every task in this stage is that `npm run test:update` leaves `git status --short tests/` empty, and that `npm run unit` passes.

### Task 1: The destination type is stored once, per value site

**Files:**

- Modify: `src/cnx/types/IValueSite.ts` (or the type `IValuePositions.sites` holds): add `readonly destination: IOperandType | null`.
- Modify: `src/cnx/TRANSPILE/1-Analyze/helpers/ValuePositions.ts`: resolve it with `OperandTyper.typeOfTarget` or the declared type, once per site.
- Modify: `src/cnx/TRANSPILE/1-Analyze/IntegerConversionAnalyzer.ts`: `checkDeclaration` and `checkSite` read it.
- Modify: `src/cnx/TRANSPILE/2-Plan/FilePlanner.ts`: `planExpectedTypes` spells its C from it. Delete the derivations no caller needs any more.
- Test: `src/cnx/TRANSPILE/1-Analyze/helpers/__tests__/ValuePositions.test.ts`.

**Interfaces:** produces `IValueSite.destination`.

- [ ] **Step 1:** Write the failing tests:
  - `records the declared type as an initializer's destination`
  - `records the parameter's type for an argument to a function declared in an included file`
  - `records the return type for a return`
  - `records no destination for a comparison operand`
- [ ] **Step 2:** Implement, then run `npm run unit`. Expected: PASS.
- [ ] **Step 3:** Run `npm run test:update && git status --short tests/`. Expected: empty output.
- [ ] **Step 4:** Commit with the message `refactor(#1754): 2.1 decides each value site's destination type once`.

### Task 2: `Evaluations`, the one decider, at today's rule

**Files:**

- Create: `src/cnx/types/IEvaluation.ts`, `IEvaluations.ts` and `TEvaluationOrigin.ts` (shapes as above).
- Create: `src/cnx/TRANSPILE/1-Analyze/helpers/Evaluations.ts` and its `__tests__/Evaluations.test.ts`.
- Modify: `src/cnx/types/IAnalyzedFile.ts` (add `readonly evaluations: IEvaluations | null`) and `runAnalyzers.ts`.
- Modify the readers listed in the Architecture table so that they read `evaluations` instead.

**Interfaces:**

- Consumes `IValueSite.destination` (Task 1).
- Produces `IAnalyzedFile.evaluations` and `Evaluations.of`.

- [ ] **Step 1:** Write the failing tests at today's rule:
  - `evaluates a + a over u8 operands at u8` (this assertion flips in Task 4)
  - `sizes each node on its own: in 100 + i * 10 the multiply is at u8`
  - `gives a cast's operand the cast's outer site` (this one flips in Task 7)
- [ ] **Step 2:** Implement, with `overflow` taken from `OverflowBehaviorUtils.ofLeaves`, then switch every reader.
- [ ] **Step 3:** Run `grep -rn "compositeType\|CompositeType.integerOf\|ofLeaves" src/cnx --include=*.ts | grep -v __tests__`. Expected: only `Evaluations.ts` and the defining files.
- [ ] **Step 4:** Run the Stage 1 criterion and `npx knip`. Expected: empty diff, and no new findings.
- [ ] **Step 5:** Commit with the message `refactor(#1754): one decider for the type an operator runs at`.

### Task 3: A constant chain is folded once

**Files:**

- Modify: `Evaluations.ts`, which stores `constant` from the existing fold.
- Modify: `src/cnx/TRANSPILE/2-Plan/PlanTyping.ts` (`constantValue`) and `src/cnx/TRANSPILE/CodeGenWalker.ts` (`constantValue`), which read it.

- [ ] **Step 1:** Write the failing test `stores 200 + 55 as the constant 255 on the node`.
- [ ] **Step 2:** Implement. Run `grep -rn "constantValue\|foldAt" src/cnx --include=*.ts | grep -v __tests__`. Expected: no folding outside 2.1.
- [ ] **Step 3:** Run the Stage 1 criterion. Expected: an empty diff.
- [ ] **Step 4:** Commit with the message `refactor(#1754): a constant chain is folded once, in 2.1`.

---

## Stage 2: the rule flips for integers, casts, unary and shift, comparisons and constants (PR 3)

### Task 4: `Evaluations` puts the destination first

**Files:** `Evaluations.ts` and its tests.

- [ ] **Step 1:** Flip and add the tests:
  - `evaluates a + a at u16 in a u16 destination`
  - `meets a + a > w at u16`
  - `gives s + b[0, 16] and b[0, 16] + s the same evaluation` (X5)
  - `evaluates a + a at the cast's type in (u16)(a + a)` (stays red until Task 7)
  - the Q4 test: per the answer, for a `size_t` destination
- [ ] **Step 2:** Implement. A node under a site whose destination is a fixed-width integer or float is evaluated at that destination's type. A meeting or standalone group meets at its widest operand, under **one** category rule (`EssentialCategory`, per leaf). Delete `compositeType`'s "sign from the first counted leaf".
- [ ] **Step 3: Measure the fixture impact (box 7).** Run `npm run test:update`, then `git status --short tests/`. Classify each changed file as one of three kinds and post the counts and the classified list on the card **before** the PR is ready:
  - the value changed (behavioral);
  - only the C changed;
  - the diagnostic changed.
- [ ] **Step 4:** Commit.

### Task 5: Render at the evaluation type

**Files:**

- Modify: `src/cnx/TRANSPILE/2-Plan/FilePlanner.ts`:
  - `planClamps` and `overflowChain` name the helper for `evaluation.type`;
  - each widened leaf gets a planned conversion (`(uint16_t)a`);
  - no composite is ever cast (Rule 10.8);
  - `~` renders as `(uint16_t)~(uint16_t)a`.
- Create: `tests/adr-024/destination-type-execution.test.cnx` and `tests/adr-024/destination-literal-execution.test.cnx` (`// test-execution`, `// test-adr: 024`).
- Create: `tests/adr-024/destination-type-evaluate-once.test.cnx`.
- Modify: `docs/learn-cnx-in-y-minutes.md`: the widening section gains a destination-first example (`u16 sum <- a + b;` adds at `u16`), moved here from Task 0.3 because this task makes the compiler do it.
- Create: `tests/adr-024/destination-type-wrap-leaf-casts.test.cnx`.

- [ ] **Step 1:** Write the execution fixture. The return codes are unique, and each row has its control beside it:

```cnx
// test-execution
// test-adr: 024
mut u8 a <- 200;

u16 identity(u16 v) {
    return v;
}

u16 doubled(u8 v) {
    return v + v;
}

u32 main() {
    u16 wide <- a + a;
    if (wide != 400) {
        return 1;
    }
    u8 narrow <- a + a; // control: still saturates at u8
    if (narrow != 255) {
        return 2;
    }
    u32 big <- a * a;
    if (big != 40000) {
        return 3;
    }
    mut u16 total <- 0;
    total +<- a + a;
    if (total != 400) {
        return 4;
    }
    u16 passed <- identity(a + a);
    if (passed != 400) {
        return 5;
    }
    u16 returned <- doubled(a);
    if (returned != 400) {
        return 6;
    }
    return 0;
}
```

Add the ternary arm, `i16 <- s * s` = 10000 and `u64 <- x * x` = 4294967296, each with codes 7 onward and a narrow-destination control. The literal rows go in their own fixture, `tests/adr-024/destination-literal-execution.test.cnx`: `u16 r <- 300 + one` and `one + 300` both give 301, with `mut u8 one <- 1` at file scope. On today's rule that fixture fails at transpile with E0868, which is a different failure from this one, so the two must not share a file.

- [ ] **Step 2:** Run `npm test -- tests/adr-024/destination-type-execution.test.cnx` and `npm test -- tests/adr-024/destination-literal-execution.test.cnx`. Expected on today's rule: the first FAILS at run time with code 1 (255, not 400), and the second FAILS at transpile with E0868 "Value 300 exceeds u8 range". Both checks were run on `903fd9ece`.
- [ ] **Step 3:** Write the evaluate-once fixture. `next()` increments a counter; `u16 r <- next() + next()`, `t[next()] +<- a + a` and `(u16)(next() + a)` each assert the counter.
- [ ] **Step 4:** Write the wrap fixture. With `mut wrap u16 c <- 65535` and `d <- 1`, `u32 r <- c + d` is 65536 on host. Its snapshot must hold `(uint32_t)c + (uint32_t)d`, and it compiles for atmega328p (Review Focus 2).
- [ ] **Step 5:** Implement. Run `npm test -- tests/adr-024/` and `npm run test:q`. Expected: PASS.
- [ ] **Step 6:** Mutation-check. Revert the leaf conversion in `planClamps` and confirm that only the wrap fixture's snapshot goes red. Size the helper at u8 again and confirm that only the execution fixture goes red. Tabulate the result for box 9.
- [ ] **Step 7:** Commit.

### Task 6: Each operand is checked at the evaluation type, in every context

**Files:**

- Modify: `IntegerConversionAnalyzer.ts`:
  - `conversionSource` judges each leaf against `evaluation.type`, and nothing judges a whole composite any more;
  - E0868 is checked at the evaluation type (R7, Q3);
  - the codes follow Q1.
- Modify: `MixedTypeCategoryAnalyzer.ts`: under Q1 (B), E0810 is reported for every operand under an operator whose category differs from its evaluation type, a meeting group included; under (A), for meeting groups only.
- Create, in `tests/adr-024/`, the error fixtures. Each comes with a passing control sibling:
  - `destination-operand-narrowing-error`: `u8 r <- a + w`;
  - `destination-literal-error`: `u8 small <- 300 + a`;
  - `destination-sign-error`: `u16 r <- s + s`;
  - `destination-category-error`: `f32 r <- i + j` and `f32 r <- i` (D8);
  - `destination-unknown-width`, per Q4.
- Create the context variants, using the existing `conversion-*` layout: `destination-imported-direct-error`, `-imported-transitive-error` (support files `destination-declarations.cnx` and `destination-relay.cnx`), `-in-scope-error`, `-other-scope-error`, `-for-header-error` and `-c-header-error` (with `destination.h`).
- Modify: ADR-024's matrix cells move from `warn` to `error` as fixtures fill them.

- [ ] **Step 1:** Write the fixtures. Confirm that each error fixture fails on `903fd9ece` with the old code or with no error, and that each control passes.
- [ ] **Step 2:** Implement. Run `npm test -- tests/adr-024/ && npm run coverage:matrix:check`. Expected: PASS.
- [ ] **Step 3:** Mutation-check each position separately: drop the leaf check for one site kind at a time, and confirm that exactly that position's fixture goes red.
- [ ] **Step 4:** Commit.

### Task 7: A cast is a destination

**Files:**

- Modify: `src/cnx/types/TValueSite.ts`: add `{ readonly kind: "cast"; readonly cast: TExpressionOf<"cast"> }`.
- Modify: `ValuePositions.place`: the `"cast"` case gives the operand the cast's own site, not the outer one.
- Modify: `IntegerConversionAnalyzer.checkCast`: it judges composites.
- Modify: `Evaluations`: D5 (the cast's modifier passes to its operands).
- Create: `tests/adr-024/cast-destination-execution.test.cnx`, plus `cast-destination-narrowing-error` and `cast-destination-category-error`.

- [ ] **Step 1:** Write the fixtures:
  - `(u16)(a + b)` with 250 and 250 gives 500 (box 5);
  - `(clamp u16)(c - d)` with `wrap u8` 200 and 201 gives 0;
  - the controls: `(u16)a + (u16)b` gives 500, and `u8 r <- (w + 1)[0, 8]` (`u16 w`) is accepted;
  - errors: `(u8)(w + 1)` is E0869 (X2), and `(f32)(i + j)` takes the Q1 code, with the control `(f32)i + (f32)j`.
- [ ] **Step 2:** Implement. Run the fixtures and `npm run coverage:matrix:check`. The `cast-operand` cells become `error`.
- [ ] **Step 3:** Mutation-check: restore the outer site in `place` and confirm that only the cast fixtures go red.
- [ ] **Step 4:** Commit.

### Task 8: Unary and shift run at the evaluation type

**Files:** `ShiftAnalyzer.ts` (`shiftedType` reads the evaluation) and `tests/adr-024/unary-shift-destination-execution.test.cnx`, plus a `-error` sibling.

- [ ] **Step 1:** Write the fixtures:
  - `u16 r <- ~a` (0xC8) gives 0xFF37;
  - `i16 r <- -s` (-128) gives 128;
  - `u16 r <- a << 8` gives 0xC800;
  - the control: `u8 lost <- a << 8` stays E0873.
- [ ] **Step 2:** Implement, run, mutation-check and commit.

### Task 9: Positions with no destination, and constants

**Files:** `Evaluations.ts`, `IntegerConversionAnalyzer.ts` (E0910 is checked at the evaluation type), and fixtures `tests/adr-024/no-destination-execution.test.cnx`, `no-destination-literal-error` and `constant-destination-error`.

- [ ] **Step 1:** Write the fixtures:
  - `a + a > w` (300) is true;
  - `a > 300` is E0868 (D2);
  - `u16 r <- (x32 * x64)[0, 16]` multiplies at u64 (R4);
  - a subscript, a dimension and an enum value are evaluated on their own;
  - `u16 w <- A + A` (read-only 200) gives 400, with the control `u8 n <- A + A`, which is E0910 (D9).
- [ ] **Step 2:** Implement, run, mutation-check and commit. Then run the full gate and open PR 3.

## Stage 3: a bit range as an operand (PR 4)

### Task 10: A range takes the evaluation type

**Files:**

- Modify: `Evaluations.ts` and `OperandTyper.subscriptOf`: a range leaf has no type of its own until it is evaluated.
- Modify: `IntegerConversionAnalyzer.ts`: E0869 names the range's width, as "a 16-bit extraction" does today.
- Modify: the float case goes through the existing float-bit path (`src/cnx/TRANSPILE/2-Plan/FloatBitType.ts` and the ADR-007 float-bit lowering). **Do not add a second path.**
- Create: `tests/adr-024/bit-range-destination-execution.test.cnx`, `bit-range-destination-width-error` and `bit-range-destination-order.test.cnx`.

- [ ] **Step 1:** Write the fixtures (box 4):
  - `i8 sr <- b[0, 8] + sa` is valid, and `i8 r <- b[0, 8]` with 0xFF is -1 (D6);
  - `u8 r <- b[0, 16]` and `u8 r <- b[0, 16] + a` are errors that name 16 bits;
  - `u8 r <- b[0, 8] + b[8, 8]` (0xFFFF) clamps to 255;
  - `b[0, 32] * k` (0x40200000, 2.5) gives 6.25, and a narrower range is zero-padded;
  - `i32 t <- s + a[0, 32]` gives -3 (X3);
  - `u32 c <- a + b[0, 32]` is legal;
  - `u32 r3 <- a[0, 8] + s` takes the Q1 code;
  - every mixed row runs in both operand orders (X5);
  - `(f32)b[0, 8]` follows D7, with a comment for the release note.
- [ ] **Step 2:** Implement. Run the fixtures and `npm run test:q`.
- [ ] **Step 3:** Mutation-check. Make signed ranges zero-extend again and confirm that only the D6 row goes red. Route the float case through a value conversion and confirm that only the 6.25 row goes red.
- [ ] **Step 4:** Commit, run the gate, and open PR 4. Tick box 4 with the merge SHA.

## Stage 4: a bit-range write is a destination (PR 5)

### Task 11: A write of n bits

**Files:**

- Modify: `Evaluations.ts`: a bit-range write site is a destination of n bits, of the category Q2 gives.
- Modify: `IntegerConversionAnalyzer.ts`: E0869 for a wider operand and E0868 for a literal over 2^n - 1 (#2670).
- Modify: the bit-write lowering, so that the operators run at n bits and clamp saturates at 2^n - 1.
- Create: `tests/adr-024/bit-range-write-destination-execution.test.cnx`, a `-error` sibling, and register-member variants. `w0c` is not on `main` until #2604 merges, and #2604 waits for this PR, so the `w0c` variants land in #2604 when it merges this PR's `main`.

- [ ] **Step 1:** Write the fixtures:
  - `reg[0, 12] <- a * a` gives 4095;
  - `reg[0, 4] <- 0xFF` is E0868, with the control `reg[0, 4] <- 0xF`;
  - `reg[0, 4] <- a` is E0869, with the control `reg[0, 4] <- a[0, 4]`;
  - Q2's lines;
  - the same on `REG.H[0, 12]` of a `w0c` member, in #2604 (see Files).
- [ ] **Step 2:** Implement, run, mutation-check (one mutation per row) and commit. Then run the gate and open PR 5, which closes #2670. Tell #2604 to merge `main` once it lands.

## Close-out

### Task 12: The card

- [ ] **Step 1:** On #1166, comment that destination-first evaluation supersedes it. Close it only with the owner's OK.
- [ ] **Step 2:** Run `npm run validate:c` and record the Rule 10.8 and 10.6 counts on #846 and #860.
- [ ] **Step 3:** Post the mutation table on the card (box 9).
- [ ] **Step 4:** Check that every box has its evidence. Box 8 is the matrix cells: `npm run coverage:matrix:check` green, with no ADR-024 `warn` left that a fixture now fills.

## PR map (a recommendation; the owner decides, Q5)

| PR                                 | tasks    | what it settles                                        |
| ---------------------------------- | -------- | ------------------------------------------------------ |
| 1, docs and matrix tooling         | 0.3, 0.4 | box 1                                                  |
| 2, refactor with no output change  | 1–3      | X6                                                     |
| 3, the rule for integers and casts | 4–9      | boxes 2, 3, 5, 6 and 7; box 8 in part                  |
| 4, ranges as operands              | 10       | box 4; X3 and X5                                       |
| 5, bit-range writes                | 11       | #2670; unblocks #2604                                  |
| none                               | 12       | #1754 (with the owner) and #1166 (with the owner's OK) |

## Appendix A: card comment for Task 0.1 (posted 2026-12-09 as https://github.com/smeltworks/cnx/issues/1754#issuecomment-7553545278, with Q1–Q5 added)

> **Re-measured on `main` at `903fd9ece` (`cnx@0.4.1`).** Each row is its own program, transpiled with `--target host`, then compiled and run. `u8 a = 200` unless stated.
>
> The headline row has changed since the title was written: `u16 wide <- 300 + a` and `a + 300` are now **E0868**, "Value 300 exceeds u8 range", not 45. Box 4's `b[0, 8] + b[8, 8]` already clamps (`cnx_clamp_add_u8`, giving 255). The other rows of the issue's table reproduce as written.
>
> | cnx                                                                                             | `903fd9ece`                                                    | under the ruling                        |
> | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------- |
> | `w +<- a + a` (`mut u16 w <- 0`)                                                                | `cnx_clamp_add_u16(w, cnx_clamp_add_u8(a, a))`: 255            | 400                                     |
> | `identity(a + a)` (`u16` parameter), `return a + a;` (`u16` function), a ternary arm into `u16` | 255                                                            | 400                                     |
> | `i32 t <- s + a[0, 32]` (`s = -2`, `a = 0xFFFFFFFF`)                                            | **2147483647**                                                 | -3                                      |
> | `u8 r <- (u8)(w + 1)` (`u16 w`)                                                                 | **accepted**                                                   | E0869, because a cast is a destination  |
> | `u16 r <- c + d` (`mut wrap u8`, 200 and 201)                                                   | 401, through C's integer promotion; ADR-044 on `main` says 145 | 401, with the widening written in the C |
> | `i32 r <- s + b[0, 16]` vs `b[0, 16] + s`                                                       | the first is accepted, the second is E0869                     | the same for both orders                |
> | `u32 r <- s + b[0, 16]` vs `b[0, 16] + s` (`s = -2`, `b = 1`)                                   | the first is E0869, the second gives **4294967295**            | the same for both orders                |
> | `takeSize(a + a)` (C `size_t` parameter)                                                        | `cnx_clamp_add_u8(a, a)`: 255                                  | 400, at the target's width              |
> | `takeFast(a + a)` (C `uint_fast16_t` parameter)                                                 | `cnx_clamp_add_u8(a, a)`: 255                                  | not decided (unknown width)             |
>
> Codes today: `u32 r <- a + s` (`u32 a`, `i32 s`) is **E0810**, while `u16 r <- s + s` and `u16 r <- s` (`i8 s`) are **E0869**. E0945, the Rule 10.3 code for a value converted across categories, was added after this card was written.
>
> Filed from this survey: #2670. A bit-range write accepts a value wider than its range, while a bitmap field rejects it.
>
> No Definition-of-done box is ticked by this comment.
>
> _Measured by Claude (agent). Nothing in this comment is an owner ruling._
