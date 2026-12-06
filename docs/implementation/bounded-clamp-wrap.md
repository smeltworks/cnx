# Bounded `clamp` and `wrap`: implementation notes

**Decisions:** [ADR-044, "Bounded `clamp` and `wrap`"](../decisions/adr-044-primitive-types.md#bounded-clamp-and-wrap)
and [ADR-034, "Field Bounds and Initializers"](../decisions/adr-034-bit-fields.md#field-bounds-and-initializers).
**Cards:** #2602 (bounded `clamp` and `wrap`), #2592 (bounded bitmap fields), #2591 (`Reserved`
bits), epic #2585. **Design PR:** #2600.

This document holds what the two ADRs leave out: the open bugs the design depends on, the E0857
changes, the scope-context matrix work and the fixtures to write. It links to the ADRs, and the
ADRs do not link here. Where each rule came from (owner ruling or derived) is recorded on the
issues: [#2602](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7443902885) for
ADR-044 and [#2592](https://github.com/smeltworks/cnx/issues/2592#issuecomment-7443903181) for
ADR-034.

## Status

Both ADRs describe behavior `cnx@0.4.1` does not have, so they are `WIP` (owner direction on
#2600). They return to `Implemented` when the owner confirms the implementation.

## Codes

| Code  | ADR     | Implemented by  |
| ----- | ------- | --------------- |
| E0954 | ADR-044 | #2602           |
| E0955 | ADR-044 | #2602 and #2592 |
| E0956 | ADR-044 | #2602           |
| E0957 | ADR-034 | #2591           |

Each is allocated in `docs/error-codes.md` with the source `Planned`. The implementing change
replaces `Planned` with the analyzer that raises it, and cites its fixtures in the ADR's
Diagnostics row. E0381, E0868 and E0881 gain the bounded causes the ADRs name, and E0428 the
enum-field step and the enum-field constant, each under its own rule (below, "Scope-context matrix"). A literal or folded
value outside a bounded place's bounds is E0868; E0910 stays for arithmetic that overflows its own
type.

E0955 and E0957 both depend on which names are `Reserved` fields (ADR-034, "`Reserved` Fields").
#2614 adds `src/cnx/utils/ReservedGapName.ts` with that predicate, and E0953's numbering hint
uses it. The checks for E0955 and E0957 use the same predicate rather than a second one.

## Open bugs the design depends on

Measured on `cnx@0.4.1`:

- **#2621.** `x +<- k` follows the target's modifier, while `x <- x + k` follows "A mix
  saturates". With `wrap u8 x` at 250 and a plain `k` of 10, the compound form gives 4 and the
  expression form 255. ADR-044 requires the two forms to agree.
- **#2617.** `+<-` on a header value wraps (`r.count += 1U;`), where `+` clamps
  (`cnx_clamp_add_u8`).
- **#2618.** A bitmap field read skips the clamp in arithmetic: `p.HI + 250` at `HI` = 15 gives
  9, where a `u8` gives 255.
- **#2201.** A run-time value written to a bitmap field is masked, not clamped.
- **#2608.** A register member takes neither `clamp` nor `wrap`, and `TIM2.CNT +<- 1` wraps as a
  plain `+=`.
- **#2622.** A literal argument to a bitmap parameter is passed as a pointer, which matters to the
  by-address rule (E0956) for bitmaps.
- **#1988.** A bare `clamp` or `wrap` on a type that is not an integer is accepted and dropped:
  `mut wrap bool flag` and `mut clamp f32 level` exit 0. ADR-044 makes each E0955.
- **#2646.** A compound assignment whose operand writes its target depends on C's evaluation
  order: `total +<- bump()` emits `total = cnx_clamp_add_u8(total, bump());`, and
  `DEV.CR +<- readBus()` emits `DEV__CR += readBus();`. Neither cnx nor cppcheck's MISRA addon
  reports it. The ADRs say each operand is evaluated once, and the order waits on that issue.
- **#2647.** Two bitmaps of different types under one operator compile silently:
  `Ctl a <- shadow + state` emits `shadow + state`, and `shadow &<- state` emits
  `shadow &= state`. ADR-034 defines a whole-bitmap result only for one bitmap type.

The `<resetValue>` mapping in svd2cnx waits on two rulings: #2638. The importer's report of a
store-only register with gaps is stated in ADR-072 Part 3 and does not wait on them.

## Whole-bitmap addition and subtraction

`cnx@0.4.1` emits whole-bitmap arithmetic as arithmetic on the backing integer: `timing +<- 1`
is `timing += 1;`, so a field at its limit carries into the next field. ADR-034 ("Usage") judges
addition and subtraction per field instead: each field takes its own bits of the operand, wraps
or clamps by its own overflow rule (clamp by default, an enum field to its lowest and highest
member), and nothing carries. A constant's bits for a field are a step of that field: E0881 on a
bounded field, and E0428 on a field typed by an enum. The result is a value of the bitmap's own
type, and storing it into another place is a whole write, not a step. On a bitmap with a
`Reserved` field, the result's `Reserved` bits start as its bitmap operand's: a constant with a bit
in that field is E0957 wherever the result goes, and a run-time operand is E0957 when the result is
stored into a RAM bitmap and accepted when it is stored into a readable register. A field typed by
an enum takes no compound assignment of its own (E0925), and a constant written whole whose bits at
one are not a member is E0428. #2591 implements E0957. `*`, `/`, `%`, `<<` and `>>` on a whole bitmap, plain or compound, are E0925 (ADR-034, "Usage"),
and #2639 implements that; a field and an integer are unaffected. The bitwise operators `&`, `|` and
`^` stay legal, and their result is judged against `Reserved` bits as `+` and `-` are, with `&`
judged by whether its constant clears a `Reserved` bit (ADR-034, "Field Bounds and Initializers").
Two bitmaps of different types under one operator wait on #2647.

Enum-typed bitmap fields arrive with #2611. Whichever of #2600 and #2611 merges second folds the
field-start rules into one sentence in ADR-034. ADR-034 now gives E0925 for a compound assignment
on an enum-typed field, where #2611's text says E0857: whichever merges second changes that text to
E0925.

`tests/bugs/issue-2245-atomic-whole-bitmap` adds 1 to a bitmap whose 1-bit field `A` starts at
0, so its execution result stands. Its expected C, an `__LDREXH` or compare-exchange loop around
an integer `+ 1`, changes to the per-field form.

## E0857

ADR-034 no longer has a cause of E0857: every bitmap field takes compound assignment, and a C
header bit-field takes it and clamps at its width. A header bit-field whose width cnx cannot read
gives E0946 on `cnx@0.4.1`, for a read, a write and a compound write, and keeps it. E0857's row
and matrix moved to ADR-007, which states the bit-subscript cause (§1); measured on `cnx@0.4.1`,
it still fires on a bit index (`x[2] +<- 1`), a bit range (`x[0, 4] +<- 1`), a whole array and a
string. Four of its fixtures carry `// test-adr: 007` and occupy ADR-007's same-file cells:
`tests/compound-assign/bit-index-compound.test.cnx`,
`tests/compound-assign/struct-field-bit-index-compound.test.cnx`,
`tests/string-assignment/string-assign-error-compound.test.cnx` and
`tests/string-assignment/string-assign-error-this-compound.test.cnx`. Its imported and exercised
cells are `warn` until fixtures for a target declared in another file exist: #2641. The
implementing change also updates:

- The fixtures `tests/compound-assign/bitmap-field-compound.test.cnx`,
  `tests/adr-034/header-bit-field-compound-error.test.cnx`,
  `tests/adr-034/bitmap-compound-same-file-error.test.cnx`,
  `tests/adr-034/bitmap-compound-imported-direct-error.test.cnx` and
  `tests/adr-034/bitmap-compound-imported-transitive-error.test.cnx`. Each becomes an accepted
  write with an execution test. The comments in
  `tests/compound-assign/bitmap-field-compound-unknown-field.test.cnx` and the
  `tests/adr-034/bitmap-codes-*` fixtures that point at them change with them.
- The bitmap-field and bit-field lines of `docs/diagnostic-manifest/tests/adr-034.md` and
  `docs/diagnostic-manifest/tests/compound-assign.md`, regenerated.

`docs/error-codes.md`'s E0857 row names no bitmap field ("a target that is not a whole storage
location"), and it stays.

## Scope-context matrix

The new codes' tables (ADR-044 E0954, E0955, E0956; ADR-034 E0957) declare `warn`, because
`cnx@0.4.1` raises none of them. ADR-044's E0956 table is `off` for a file-scope and a scope
variable's initializer, which holds no call. The two step rules, `bounded-literal-step` and
`enum-field-step`, are `off` for those initializers and for a `for` header's declaration, which
cannot read the place it declares (E0427). A step in a `for` update is its function's context.

The bounded causes of existing codes are rule tables, not code tables:
`bounded-define-before-use` (E0381), `bounded-constant` (E0868) and `bounded-literal-step`
(E0868) in ADR-044, and `field-bounds-constant` (E0881), `enum-field-step` (E0428) and
`enum-field-constant` (E0428) and `whole-bitmap-operator` (E0925) in ADR-034. A
code table gates its code for every ADR, so a code table for E0381 in ADR-044 would have taken
ADR-016's and ADR-057's E0381 fixtures off the list of codes no ADR declares, though it can never
be occupied by them (#2642). A rule table is occupied only by provenance its rule records, so each
implementing change adds an `AdrProvenance` record where the rule fires, and moves a cell to
`error` once a tagged fixture occupies it.

ADR-034's E0881 code table keeps `cnx@0.4.1`'s cells: its width cause is a write, which no
initializer holds. A constant in a field or variable initializer is the rule
`field-bounds-constant`, whose table covers the initializer contexts.

## Fixtures

Each error fixture fails when its check is reverted, and each has a neighbor that must stay
silent.

### ADR-044 fixtures

| Fixture                          | Shows                                                                                                                                                                                                                                                          |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The reproduction, constant       | `percentage <- 150` is a compile error                                                                                                                                                                                                                         |
| The reproduction, run time       | An execution test stores 100 for 150, and 100 for 100 (the negative control)                                                                                                                                                                                   |
| `wrap(10, 20)` steps             | An execution test: 20 + the literal 1 is 10, 10 - the literal 1 is 20, a plain run-time 25 stored is 14, and 20 plus a plain run-time 250 is 13                                                                                                                |
| A mix                            | Execution tests: `wrap(0, 9)` at 0 `-<- k` with a plain `k` of 1 stores 0, and `x +<- k` and `x <- x + k` on a bare `wrap u8` at 250 with a plain `k` of 10 both give 255 (#2621)                                                                              |
| Operands narrower than the place | An execution test: `clamp(0, 1000) u16 w <- a + b` with plain `u8` operands of 250 is 255, beside a `clamp u16` place, also 255                                                                                                                                |
| `wrap` at the type's limits      | Execution tests: `wrap(0, 9)` at 0 `-<- 1` is 9, `wrap(250, 255)` at 255 `+<- 1` is 250, `wrap(0, 254) u8` and `wrap(1, 255) u8` at each end                                                                                                                   |
| A product                        | Execution tests: `wrap(0, 999) u16` at 301 `*<- 300` is 300, a `u16` product past `INT32_MAX` reduces correctly, and `wrap(1, 4000000000) u32` at 3000000000 `*<- 2` is 2000000000 through `uint64_t`                                                          |
| 64-bit operands                  | Execution tests: `wrap(-10, 10) i64` at 10 `+<- 1` is -10, `wrap(0, 999) u64` at 999 `+<- 1` is 0, and `wrap(0, 10000000000000000000) u64` at its high `*<- 2` is 9999999999999999999                                                                          |
| Signed span                      | An execution test: `wrap(-128, 126) i8` at 126 `+<- 1` is -128, and at -128 `-<- 1` is 126                                                                                                                                                                     |
| Literal operands                 | `p +<- 200` and `p -<- -200` rejected, `p +<- 100` accepted, on `clamp(0, 100)`. `p <- 200 - p`, `kelvin - 273` into `clamp(-40, 125) i16` and `reading + 150` into `clamp(100, 200) u8` accepted                                                              |
| Each declaration error           | `clamp(10, 5)`, `clamp(0, 300) u8`, `clamp(0, 255) u8`, `clamp(0.0, 1.0) f32`, and a bare `wrap bool` (#1988)                                                                                                                                                  |
| Defined before read              | A global `wrap(10, 20) u8 circle;` read before a write rejected with the initializer hint, and `<- 12` accepted. The C output stores 10                                                                                                                        |
| A struct left partly out         | Reading an omitted bounded field is E0381, and an omitted unbounded field reads 0. The C initializer holds `low` when the bounds exclude 0, and 0 otherwise. Passing or copying the struct is E0381                                                            |
| Each place of rule 1             | A variable, a struct field, an array element, a parameter, a function's result and a cast, in C and in C++ output                                                                                                                                              |
| A register member                | `wrap` and `clamp(…)` on a register member (#2608), and a read of one narrowed once                                                                                                                                                                            |
| A `volatile` place               | A read of a `volatile` bounded variable narrowed, and a bounded local or private scope variable read with no narrowing                                                                                                                                         |
| A place C can write              | Reads narrowed: a bounded global, a global struct, bitmap and array with a bounded part, a `mut` bounded parameter of a header-declared function, and a bounded part of a read-only struct parameter of one. A private bounded variable read with no narrowing |
| A parameter                      | `setDuty(150)` rejected at the call, and an execution test gives `percent` 100 for a run-time 150                                                                                                                                                              |
| A return                         | `return 150;` rejected, and an execution test returns 100 for a run-time 150                                                                                                                                                                                   |
| By address                       | `bump(level)` rejected for a `mut u8` parameter, accepted for a `mut clamp(0, 100) u8` one, `step(raw)` with an unbounded `raw` rejected, and a struct with a bounded field rejected likewise                                                                  |
| Evaluate once                    | A call counter shows each operand evaluated once, for a compound assignment, for `digits[next()] -<- 1`, and for a narrowed read. The helper calls are checked on locals or private scope variables, which a read does not narrow                              |
| A named bound                    | `clamp(0, COUNT - 1)` accepted, and a bound reading a `mut` name rejected                                                                                                                                                                                      |
| A folded constant                | `p <- LIMIT` with `LIMIT` at 150 on `clamp(0, 100)` is E0868, not E0910                                                                                                                                                                                        |
| Width                            | `p <- big` with a `u32 big` and `u8 small <- wide` with a bounded `u16 wide` stay E0869, and `p <- big[0, 8]` clamps                                                                                                                                           |
| `--debug`                        | A bounded store, a narrowed argument, a narrowed register read and a bounded wrap each panic                                                                                                                                                                   |
| Contexts                         | The declaration codes from a scope member and through one and two includes                                                                                                                                                                                     |

### ADR-034 fixtures

| Fixture                               | Shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------- |
| The reproduction, `<- 25`             | E0881 on a register member's bounded field                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| The same field, `<- 19` and `<- 0`    | Both ends transpile to `cnx@0.4.1`'s masked store (the negative control)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| A folded constant, `CHANNEL[0, 5]`    | Judged by its folded value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| A lower bound, `clamp(1, 255)`        | `<- 0` is E0881, and a run-time 0 stores 1 (an execution test)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| A bounded wrap, `wrap(1, 15)`         | Execution tests: a run-time 0 stores 15, and at 1 `-<- 2` stores 14                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| A run-time clamp                      | `ch[0, 5]` of 25 stores 19 (an execution test), and `ch` and `(clamp(0, 19) u8)ch` stay E0869                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Field arithmetic                      | An execution test: a field read in `+ 250` clamps at `u8` (#2618)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Each declaration error                | Past the width, `low` above `high`, bounds of 0 to 2ⁿ−1, enum and `Reserved` bounds, a `Reserved` initializer, `clamp(1, 1)` and a bare `wrap` on a 1-bit field, and an initializer outside (E0881)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| An out-of-range read, `clamp`         | Execution tests: bits of 25 in `clamp(0, 19) SQ1[5]` read as 19, bits of 0 in `clamp(1, 255) DATAST[8]` read as 1, and bits of 19 read as 19                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| An out-of-range read, `wrap`          | Execution tests: bits of 0 in `wrap(1, 15) ADDHLD[4]` read as 15, and bits of 7 read as 7. A global bitmap's field narrowed, and a local's not                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `--debug` read                        | The out-of-range read panics, and the in-range one does not                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Compound assignment                   | `+<-` at 15 stores 1 on `wrap(1, 15)`, 0 on a bare `wrap` field, and a field with no modifier (`LEVEL[2]`) at 3 stays 3. `counters.MODE +<- 1` on an enum field is E0925, and `counters +<- 0x01` accepted                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| A header bit-field                    | An execution test: `h.mode +<- 1` at 7 stores 7, and `+<-` and `<-` on a bit-field of unreadable width stay E0946                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Defined before read                   | A global `FmcBtr timing;`: `DATAST` reads 255, `ADDHLD` read before a write is E0381 with the initializer hint, and the C output holds `0x0000FF10`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| A variable initializer                | `mut FmcBtr t <- 0x0000FF10;` accepted, and `<- 0` rejected for `DATAST`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Whole-value, constant                 | `FMC.BTR1 <- 0` rejected for `DATAST`, a constant setting a `Reserved` bit rejected, and an in-bounds constant accepted. `mut Status boot <- 0x03` and `c <- 0x03` rejected for an enum field (E0428), and `0x02` accepted                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Whole-value, run time                 | An execution test: each bounded field narrowed, and the `Reserved` bits of a readable register kept as read. An integer into a RAM bitmap with `Reserved` rejected, as an initializer and as a write, and a same-type copy accepted                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| A run-time value into an enum field   | An execution test: `c <- raw` with a run-time 3 in an enum field's bits stores the enum's highest member                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| A store that cannot read first        | A field write and a whole-value write to a `w0c` and a `wo` member with `Reserved` bits rejected, and the same with none accepted                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| A zero written to a neighbor          | `PUMP.CMD.START <- true` rejected for `clamp(1, 7) LEVEL`, and `PUMP.CMD <- 0x05` accepted                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Whole-bitmap addition and subtraction | An execution test of `Control`: `+<- 1`, `+<- 0x04` and `+<- 0x41` give the fields ADR-034 shows, `c <- c + 1` matches `c +<- 1`, `Pair` at 0x0F `+<- 1` keeps HI at 0, and `Timing` at 0x7F `+<- 0x09` gives SETUP 7 (clamped) and HOLD 1 (wrapped). `t +<- 0x07` and `t.SETUP +<- 7` rejected (E0881), an enum field's `+<- 3` rejected (E0428) and `+<- 2` accepted. On a bitmap with `Reserved` bits: a constant with a `Reserved` bit rejected, a constant without one accepted, a run-time operand rejected on a RAM bitmap and accepted on a readable register. A result stored elsewhere: `Ctl d <- shadow + 0x02` and `DEV.CR <- shadow + raw` accepted, `Ctl e <- shadow + raw` rejected (E0957). Bitwise: `shadow | <- raw`and`Ctl y <- shadow & 0x07`rejected,`Ctl x <- shadow & 0xFF`, `shadow | <- 0x02`and`DEV.CR | <- raw`accepted.`c _<- 2`, `c <<<- 2`and`c /<- 2`rejected (E0925), and`c.COUNT _<- 2` accepted |
| Evaluate once                         | Call counters: a register field compound reads once, `<- readBus()` calls once, and whole-bitmap `c +<- next()` on `Control` and `DEV.CR +<- readBus()` each call the operand once, not once per field                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| A side-effecting subscript            | `pairs[next()].LO +<- 1` is E0890, and `pairs[next()] +<- 1` on the whole element is accepted with `next()` called once                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| A field initializer                   | `SEQ[4] <- 3` accepted and read at once                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Grammar                               | A member named `clamp` (`clamp[2]`) beside a bounded member, and an initializer after a width                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Contexts                              | A scope method, a bitmap declared one and two includes away, and a register parameter                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| C++ output                            | The accepted writes, in `--cpp` mode                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
