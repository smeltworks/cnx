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

| Code  | ADR     | Implemented by                           |
| ----- | ------- | ---------------------------------------- |
| E0954 | ADR-044 | #2602                                    |
| E0955 | ADR-044 | #1988 (a bare modifier), #2602 and #2592 |
| E0956 | ADR-044 | #2602                                    |
| E0957 | ADR-034 | #2591                                    |
| E0958 | ADR-034 | #2648                                    |

Each is allocated in `docs/error-codes.md` with the source `Planned`. The implementing change
replaces `Planned` with the analyzer that raises it and tags its fixtures `// test-adr:` with the
ADR. The ADRs have no Diagnostics tables: each names a code where it states the rule, and
`docs/error-codes.md` holds every cause, a cause not yet implemented marked `Planned`. E0381, E0868
and E0881 gain the bounded causes the ADRs name, E0428 the enum-field
constant, each bounded and enum-field cause under its own rule (below, "Scope-context matrix"). A literal or folded
value outside a bounded place's bounds is E0868. E0910 stays for arithmetic that overflows its own
type, and covers arithmetic over operands of the same bounds, known at compile time, one link of
which leaves them: that link would be clamped or wrapped, which "Compile time first" forbids
(`BoundedOperationAnalyzer`).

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
- **#2618.** A bitmap field read skips the clamp in arithmetic: `p.HIGH + 250` at `HIGH` = 15 gives
  9, where a `u8` gives 255.
- **#2201.** A run-time value written to a bitmap field is masked, not clamped.
- **#2608.** A register member takes neither `clamp` nor `wrap`, and `TIM2.CNT +<- 1` wraps as a
  plain `+=`.
- **#2622.** A literal argument to a bitmap parameter is passed as a pointer, which matters to the
  by-address rule (E0956) for bitmaps.
- **#2646.** A compound assignment whose operand writes its target depends on C's evaluation
  order: `total +<- bump()` emits `total = cnx_clamp_add_u8(total, bump());`, and
  `DEVICE.CONTROL +<- readBus()` emits `DEVICE__CONTROL += readBus();`. Neither cnx nor cppcheck's MISRA addon
  reports it. The ADRs say each operand is evaluated once, and the order waits on that issue.
- **#2648.** A value of another bitmap type compiles silently: `Control a <- control + status`
  emits `const Control a = control + status;`, `control &<- status` emits `control &= status;` and
  `control <- status` emits `control = status;`. ADR-034 makes each E0958.

The `<resetValue>` mapping in svd2cnx waits on two rulings: #2638. The importer's report of a
store-only register with gaps is stated in ADR-072 Part 3 and does not wait on them.

## Operations over bounded operands

2.1 decides which operations reduce: an operation's evaluation carries `overflowBounds` only when
every operator is arithmetic and every operand that carries a modifier carries the same bounds
(ADR-044's mix table). Everything below reads that one fact.

- **2.2** plans a reduction on every link of such a chain or fails an invariant
  (`FilePlanner.overflowChain`, `BoundsNarrowing.ofLinks`), at the type the chain's existing
  helpers use, which becomes the destination's with #1754.
- **A `clamp` link** keeps its saturating helper and is narrowed by the store's helper:
  `cnx_clamp_bounds_u8(cnx_clamp_add_u8(a, b), 0U, 100U)`. Clamping at the type's limits and then
  into the bounds gives the bound nearest the exact value, because the bounds lie inside the type.
  A link with no helper (an unsigned `/`) is narrowed as written.
- **A `wrap` link** calls one helper that computes the operation:
  `cnx_wrap_bounds_sub_u8(digit, 1U, 0U, 9U)`. Up to 32 bits it computes the exact value in the
  wider type `ClampTypes.wideFor` picks (ADR-044's table, with `/` and `%` beside `+` and `-`)
  and wraps it there. At 64 bits it reduces each operand modulo the span and operates on the
  residues in `uint64_t`, so no step overflows. A `/` or `%` helper takes its divisor in the wider
  type, as every type helper does (#94), so a divisor past the operands' type, which #2415 allows,
  divides whole: `a / 260` on `wrap(10, 20) u8` is 0, wrapped to 11, not `a / 4`. An unsigned
  quotient is computed in the divisor's type and converted from a variable (MISRA C:2012 Rule
  10.8). Templates are in `BoundsHelperTemplates`; one
  test compiles them all under `-Wconversion -Wsign-conversion` and checks them against a 128-bit
  reference.
- **The store** skips narrowing a reduced operation whose bounds lie inside its own
  (`BoundsNarrowing.trustedBoundsOf`), from the same 2.1 fact.
- **Compile time**: a chain over known operands folds link by link, and a link outside the
  bounds is E0910, so a folded value and the run-time one agree.
- **A link is written in one place**, `OverflowLink`, which a chain's links and a compound
  assignment's one link both call, so `x op<- v` and `x <- x op v` give the same C value.

### Compound assignments

`x op<- v` into a bounded place is `x <- x op v`. 2.1 types it as that operation
(`Evaluated.compound`), so its operands share the place's bounds or they do not, and 2.2 plans
it with `BoundsNarrowing.ofCompound`:

- Operands sharing the bounds: the one link reduces, as a chain's does (`ofLinks`).
  `digit -<- 1` on `wrap(0, 9)` is `digit = cnx_wrap_bounds_sub_u8(digit, 1U, 0U, 9U);`.
- Anything else, a mix or a bitwise operator: the link saturates, wraps or is plain C, and the
  store narrows it into the place's bounds.
  `circle +<- m` is `circle = cnx_wrap_bounds_u8(cnx_clamp_add_u8(circle, m), 10U, 20U);`.

The plan is `IFilePlan.boundedCompounds`. 2.3 sends every bounded compound, whatever its target's
shape, to the one write the overflow and whole-bitmap handlers share: `target = result(target)`,
or through a temporary pointer where a subscript has a side effect. An `atomic` place receives
the same link as its read-modify-write's new value, so the compare-exchange loop, the LDREX/STREX
loop and the interrupt-mask region all reduce.

The generated shape differs from ADR-044's sample C, which casts at the call site
(`(uint8_t)cnx_wrap_bounds_i32((int32_t)digit - 1, 0, 9)`). The ADR calls its helper names
illustrative and the wide type "only the means".

### Casts

A cast that names bounds is a store into them. 2.1 records its operand among the bounded stores
(`Evaluations.boundedStoresOf`), with the cast's own type as the destination, so a constant is
judged by E0868 as every other store is and a run-time value is planned by
`BoundsNarrowing.ofStores`. 2.3 narrows the cast's value where it renders the cast
(`CodeGenWalker.renderCast`): `(clamp(0, 100) u8)raw` is
`cnx_clamp_bounds_u8((uint8_t)raw, 0U, 100U)`.

A store of a cast trusts the cast's bounds (`BoundsNarrowing.trustedBoundsOf`), so the value is
narrowed once. A bare cast keeps its operand's bounds, as its type does: E0869 rejects every
bare cast that narrows or changes sign, so the value is unchanged. A cast that names a modifier
and no bounds trusts nothing.

A cast that names a modifier gives it to every operand it encloses (ADR-024 "Overflow"), and its
bounds with it: `(clamp u16)(c - d)` over `wrap u8` operands is `cnx_clamp_sub_u8(c, d)`, and
`(wrap(0, 9) u8)(e + f)` is `cnx_wrap_bounds_add_u8(e, f, 0U, 9U)`. `Evaluations.enclosingCasts`
reads once per file which cast encloses each operation, by the descent value leaves are found with
(`OperandTyper.valueNodes`): a level's operands, a ternary's arms, a wrapper's operand. A cast is a
leaf of it, so an inner cast's own modifier wins for what it encloses, and a call's arguments and a
subscript's index land in their own destinations. `Evaluations.operation`'s overflow takes the
cast's (`OperandTyper.writtenOverflowOf`) in place of the operands', so the store of the cast then
trusts bounds its operation already reduced into.

### Parameters

A bounded parameter passed by value, read-only and not an array, is narrowed on entry, whoever
calls it, C included. The C signature and the generated header keep the parameter's name, since
MISRA C:2012 Rule 8.3 wants one name in both and Rule 17.8 forbids writing a parameter. The value
is narrowed into a `const` local the body reads instead:

```c
uint8_t echo(const uint8_t percent) {
    /* ADR-044 / Issue #2602: each bounded parameter is narrowed on entry, ... */
    const uint8_t cnx_narrowed_percent = cnx_clamp_bounds_u8(percent, 0U, 100U);
    return cnx_narrowed_percent;
}
```

1.4 names the local with the parameter's C name (`ILocalDeclaration.entryLocalName`, through
`ReservedCnxName.narrowedParameter`), so 2.2 and 2.3 both read one answer:
`TranspileState.localCName` returns it for every read of the parameter, and the parameter binding
stops being one (`parameterDeclarationAt` skips it), so a read is the plain local whatever C
passed. A parameter a C callback typedef makes a pointer (#895) is dereferenced once, in the
entry statement. 2.2 plans the entry statement (`EntryLocals.of`, `IFilePlan.entryLocals`)
only where the body reads the parameter, so no local goes unused, and a store of the parameter
trusts its bounds.

The same mechanism gives a `mut` C string parameter a local. ADR-046 passes the pointer by value,
so a write to it stays in the function, and MISRA C:2012 Rule 17.8 forbids writing the parameter:
it is copied into `cnx_copied_<name>`, which the body uses and may write.

`cnx_narrowed_` and `cnx_copied_` are families of ADR-063's reserved `cnx_` prefix, and
`ReservedCnxName` builds every name that has it.

A constant argument is judged at the call instead (E0868). 2.1's value walk gives each argument
the parameter's type, bounds included, and the cnx function the call reaches, resolved once
(`TValueSite`'s `callee`). `Evaluations` folds each argument to a bounded parameter at its type
into `IEvaluations.arguments`, apart from `stores`, so 2.2 never narrows an argument at the call:
the callee narrows it. `BoundedStoreAnalyzer` judges both maps alike, and an argument's
diagnostic is about the function an include may declare.

The type's range is judged before the bounds, by `IntegerConversionAnalyzer`, and it reads the same
fold: a value in `stores` or `arguments` is not folded a second time at the place's type
(`boundedFoldOf`). Values stored into places without bounds are still folded there, until #1754
has 2.1 fold every stored value once.

### Literal steps

A write that adds a constant to its own place, or takes one from it, is E0868 when the constant's
size is not below the bounds' span: `p +<- k`, `p -<- k`, `p <- p + k`, `p <- k + p` and
`p <- p - k` (`BoundedStep`). "The place" is what 1.4 bound: `level` and `this.level` are one
place, a local that shadows a global is not, and an element is the same only through the same
literal or the same name read without a side effect, never through a call. The step is any value
known at compile time, as the type-range rule takes its literal operands, so a named constant is
judged as the literal it folds to.

Still to do:

- `--debug`, under which a clamp link panics at its type's limits but nothing panics at the
  bounds yet.

### Safe division

ADR-051's `safe_div(out, n, d, k)` is `out <- n / d` when `d` is not zero and `out <- k` when it
is, so a bounded output is kept inside its bounds as those stores are. 2.2 plans each call
(`BoundsNarrowing.ofSafeDivision`, `FilePlanner.planSafeDivisions`):

- **The quotient** reduces into the numerator's and divisor's shared bounds as a `/` link does
  (`ofLinks`): a `clamp` reduction narrows the type's quotient, and a `wrap` one computes the
  division itself, so `MIN / -1` over `wrap(MIN, 0)` is -1. A `wrap` reduction takes the
  divisor whole, so its helper needs no past-type guard.
- **The result** is narrowed into the output's bounds by the output's modifier, unless the
  reduction's bounds lie inside them. The unsigned past-type guard's 0 or numerator goes
  through both.
- **The default** is a store into the output (`IValuePositions.stores`), so a constant outside
  its bounds is E0868 and a run-time one is narrowed at the call.
- **A quotient known at compile time** is judged, never clamped or wrapped. 2.1 folds the exact
  `n / d` or `n % d` once, onto the division's `IEvaluation.constant`. One outside the
  operands' shared bounds is E0910, as a `/` link's is (`BoundedOperationAnalyzer`). One they
  hold, or one with no shared bounds, is the value stored (`IEvaluations.quotients`), and
  E0868 when it lies outside the output's (`BoundedStoreAnalyzer`). E0910's stage runs first,
  so the two never report one call.

One helper body serves every call with its name, so the bounds are parameters after the
default, and the name says which apply: `cnx_safe_div_u8_wrap_bounds_into_clamp_bounds(&out,
n, d, k, 10U, 20U, 0U, 11U)`. `ReservedCnxName.safeDivisionHelper` builds it. A call with no
bounds keeps its helper and its bytes.

### Defined before read

ADR-015's E0381 analysis tracks a variable as initialized or not, and treats a global or scope
variable as initialized because C zero-initializes it. A bounded place is tracked beside that, by
path: `""` for a bounded variable, `width` or `first.width` for a bounded field at any depth
(`InitializationAnalyzer`). An array's elements are not told apart, so `spare[0].width` is the
path `spare.width`. A path is undefined until a write of it, or of a place holding it.

- **One record decides a place's paths**: what 1.3 recorded for the declaration, a local's
  `ILocalDeclaration` or a global's or scope variable's `IVariableSymbol` alike, this file's or an
  included one's: its type, its bounds, whether it has an initializer, and the fields that
  initializer lists (`initializerFields`, from `WrittenFields`). A struct initializer lists the
  fields it writes; an array initializer, the fields every element writes.
- **File-level places** start each function, and each global's or scope variable's initializer,
  as they were declared, so a write in one function defines the place nowhere else. A global
  another file declares is tracked from its first use here. An initializer can read only what
  E0909 allows, which for a bounded part is a whole read-only struct.
- **Every spelling** is the same place: bare, `this.`, `global.` and `Scope.member`. ADR-015's
  own check still reads only the bare spelling outside a call's arguments (#2028, #2059).
- **Branches** keep a path undefined after an `if` or `switch` unless every way through writes it;
  a `switch` with no `default` that is not on an enum includes the way through no case (one on an
  enum names every member, E0714). ADR-015's own analysis keeps
  what either arm assigned (#2059); the bounded paths do not follow it.
- **Call arguments** still count as initialized after the call (#2028), but a bounded path is
  checked when the argument is read, whether the parameter takes it by value or by address: the
  callee reads what it is passed, and nothing shows it writes first.
- **Writes** through a subscript or a bit range define nothing, so a bounded array is defined by
  an initializer or a whole-array write.

Storage follows the same facts: an unwritten bounded variable or field starts at `low` when its
bounds exclude 0 (`OverflowBounds.start`, planned by `FilePlanner.planBoundedStarts` and
`StructDefault.fieldsOf`), and a struct initializer that leaves fields out writes each field's
default in declaration order, a callback's function and an enum's default member included.

## Whole-bitmap operations

`cnx@0.4.1` emits whole-bitmap arithmetic as arithmetic on the backing integer: `timing +<- 1`
is `timing += 1;`, so a field at its limit carries into the next field. ADR-034 ("Usage") keeps
that carry (#2611, owner rulings on #2583), and each field then takes its own bits of the
result: a bounded field its own clamp or wrap, and a field typed by an enum its nearest member.
A constant operand is not a step of any one field, so `t +<- 0x07` on `Timing` is clamped at run
time and is not E0881. A compound assignment on one field (`t.SETUP +<- 7`) is a write to that
field alone and keeps ADR-044's literal-step E0881.
The result is a value of the bitmap's own
type, and storing it into another place is a whole write, not a step. A field typed by an enum
takes no compound assignment of its own (E0925), and a constant written whole whose bits at one
are not a member is E0428. `*`, `/`, `%`, `<<` and `>>` on a whole bitmap, plain or compound, are
arithmetic at the bitmap's width, then each field's clamp or wrap, as `+` and `-` are (owner
ruling on #2583, 7557866933, which replaces the E0925 answer of #2639 for a whole bitmap); a field
takes them once #2592 lifts E0857. Every operator that takes an unsigned integer and gives one
takes a whole bitmap, and ADR-034 ("Usage") states one rule for its result, whatever the operator
(owner answer on #2583, 7560458154: "every operator should be covered"): computed at the bitmap's width, then
judged as a value written whole, for the field clamps, the known-bits fold's E0428 and the
`Reserved` bits. Every whole-bitmap operation is emitted at the bitmap's width, one operation at
a time, for every bitmap, plain or with an enum-typed field, compound or written whole, at every
operator of a chain, as a `u8` chain saturates at each operator. A bitmap is `clamp`, as every
type without a modifier is (owner, 2026-12-10: "there are NO types in cnx that use neither
clamping not wrapping, the ADR clearly says clamping is the default"; a `clamp` or `wrap` on a
bitmap is E0955). So a `+`, `-` or `*` whose operands are values the bitmap's width holds calls
ADR-044's saturating helper of that width, the one a `u8`, `u16` or `u32` calls
(`OverflowHelper.ofBitmap`), and a `bitmap24` one that saturates at 0xFFFFFF in a `uint32_t`
(`ClampTypes.ofBitmapWidth`). The helper panics under `--debug`, and an operation the fold knows
exactly whose result leaves the width is E0910 (ADR-044, "Compile time first"). 2.1 decides once
whether the operands fit (`IComputedOperation.operandsFit`), per operator of a chain: each an
unsigned integer no wider than the bitmap, a value of the bitmap, or a constant from 0 to its
largest value. The left value of a later operator is the result before it, so `p + x - wide`
saturates `p + x` as `(p + x) - wide` does. 2.2 plans the
helper beside the integer ones (`planClamps`), 2.3 writes its call, and the fold leaves a result
that may saturate unknown. An operation with an operand wider than the bitmap, or signed, is not
saturated: it is computed in the wider type and reduced to the width (derived by the tech lead:
that is the truncation a wider value written whole to a bitmap already has, which #2643 tracks
for a value and #2690 for an operand). That closes #2673 (a `bitmap24` stays within 24 bits after
every operation, `~` included) and #2675 (a `bitmap32`'s compound and its form written whole
call one helper, and both saturate), and makes the fold below sound against the emitted C on
every path. Which operations are whole-bitmap operations is
decided by where the result goes (derived by the tech lead from the owner on #1754: "the result
must be of type u16, so anything on the equation side that is smaller can be auto cast larger" and
"everything on the right must be of the type on the left"): one whose result goes to a bitmap is
one, and one whose result goes to no place, such as a comparison's operand, is one only when every
operand that is not a literal is that bitmap's. Also derived: a call argument whose parameter type
is not known goes to no place, an operand of another bitmap under a bitmap destination is
converted to it, and "literal" means a literal as written, not a named const. An operation is
computed in an unsigned type of at least 32 bits, at least the bitmap's width and at least its
widest integer operand's, with every integer operand converted to it. An operand whose value cnx
knows, an integer literal, an enum member or an integer C macro cnx reads, is as wide as its value,
in the one helper that types a literal (derived by the tech lead: cnx reads the macro's value, so
`BIG_A * BIG_B` of two `0x10000` macros into a `bitmap32` is E0910, where C's `int` overflows). A shift's count and a float are not converted. An operand of unknown width (a C macro
cnx cannot read, such as a cast, or a value past `INT_MAX`, which the macro reader does not read)
that is not known to be a float is an integer of unknown width: 64 bits, so the operation is
computed in `uint64_t` and the operand converted (derived by the tech lead: before, such an operand
was not converted, and C computed in the macro's own type, where `CAST_ONE << 31` shifts into the
sign bit of `int` and AVR's 16-bit `unsigned int` wraps `HALF_WORD + HALF_WORD` to 0). A float
macro cnx cannot read is converted as an integer and loses its fraction: a known limit, beside
#2684, which covers the float operands cnx can see.
The fold computes an operation with a float operand on exact values only, and leaves its `/`, `%`
and `>>` unknown (derived by the tech
lead from the owner's "anything that can be detected at compile time is an error"). A constant shift
amount is followed below the width E0873 judges it against, the shifted value's own, one helper
(`ShiftedWidth`) for both; an unsuffixed literal, which E0873 judges no width of, is shifted at its
value's width, and a value of the bitmap, a later link of a chain included, at the bitmap's
(derived). E0873 judges a shifted whole-bitmap operation against its bitmap's width, read from
2.1's whole-bitmap decision: before, `b * x >> 16` on a `bitmap32` with a `u16` `x` was judged
against the 16 bits of `x`. A bitmap read from a place and shifted by its width or more is still
accepted, which #2678 tracks. A write to an enum-typed bitmap is judged when the fold knows the field's bits and
clamped when it does not, never neither (derived from the owner's "clamping is a run time only
behavior"). Only the enum-typed fields' bits decide it, one test (`knowsEnumFields`) for the
clamp and for a static's E0909: `(CAST_ONE & 0xFC) | 0x01` fixes MODE whatever the macro holds, so it
is written as its expression (derived by the tech lead, review of #2611). ADR-044's rule for a
macro cnx cannot read is one test for every static, a bitmap's included
(`StaticInitializerAnalyzer.unchecked`): the value has a `+`, `-`, `*` or `<<`
(`StaticInitializers.wraps`) and settles on a header value the evaluator calls foreign. A `u8`'s
value is settled whole. A whole-bitmap operation is settled operand by operand
(`StaticInitializers.checked`, each value settled once), so the test is asked of the whole value for
each operand, and not for one in the arm a known condition does not select, which the evaluator does
not follow for a `u8` either. `(CAST_ONE << 2) | 0x01` is E0909 so, as in `cnx@0.4.1`, and so is
`(CAST_ONE << 2) + 1`, whose saturating helper C takes in no static initializer (#2697). The enum
step records only a value whose enum-typed field bits the fold does not know
(`IUnknownBitmapValue`), the arms of a conditional in one entry, and the static-initializer pass
reports it. A whole-bitmap divisor
that is 0 once reduced to the width, `(WIDE | 0)` with WIDE 0x100 in a bitmap8, is E0800 or E0802
(`(WIDE + 0)` is E0910 before that: the sum is known and outside the width):
the fold's divisors (`zeroDivisors`) feed a second pass of ADR-051's analyzer after the enum step,
so one reporter covers every position and a static is not E0909 (derived by the tech lead). A value
of the bitmap's own type is copied unclamped only when the program wrote it; a register
member read whole, a header's variable and a C function's result are clamped (derived by the tech
lead from the owner's ruling on #2583, a non-member known only at run time is clamped to the nearest
member). The typer gives a header's value no bitmap type, so the one test is the type and no
register member on the chain. A static-storage initializer cannot call a clamp, so one of a bitmap with an
enum-typed field that the fold does not know is E0909 (derived by the tech lead from the same
two rulings); before, it was written as a clamp call, which C rejects in a static initializer.
That includes `Gauge Y <- BASE >> 8` (#2678) and a const another file declares (#2681), whose
issues stay open for the fold that would know them. Nor can it call ADR-044's saturating helper:
2.1 records the folded value of each whole-bitmap operation placed there, an arm of a conditional
included (`IClampedBitmapWrites.folded`, keyed by the operation), 2.2 plans each as a static value
(`FilePlanner.foldedBitmapValues`) and 2.3 writes an arm through that plan
(`CodeGenWalker.renderArm`). `StaticInitializers.checked` hands the evaluator such a conditional
part by part, since the evaluator folds an arm's `0x80000000 | 1` as an `i32`. A bitmap const
named alone is still written as its name (#2695). 2.1 decides the type once, and the fold and the plan both read it. The fold follows every whole-bitmap operation, arithmetic included (derived by
the tech lead from the owner's "anything that can be detected at compile time is an error" and
"every operator should be covered"), so `g <<<- 2` that leaves a field at no member is E0428. A prefix `-` takes no unsigned operand, so `-c` on a whole bitmap is E0925 (owner
ruling on #2652, 7560538197), and #2652 implements it. On a bitmap with a `Reserved` field, each
`Reserved` bit of the result is followed from its bitmap operand's: a bit the operation sets,
clears or flips whatever the operand held is E0957 wherever the result goes, and a bit that
depends on a value known only at run time is E0957 into a RAM bitmap and kept as read in a
readable register (derived, ADR-034, "Field Bounds and Initializers"). #2591 implements E0957. A value of another bitmap type under an operator,
in a comparison, as a conditional arm or written whole is E0958 (ADR-034, "Usage"), with or
without a `Reserved` field. There is no bit-range route, because E0883 still applies; #2648
implements it.

Enum-typed bitmap fields arrived with #2611, which folded the field-start rules into one
sentence in ADR-034 and gives E0925 for a compound assignment on an enum-typed field.

`tests/bugs/issue-2245-atomic-whole-bitmap` adds 1 to a bitmap whose 1-bit field `A` starts at
0, so its execution result stands. Its expected C, an `__LDREXH` or compare-exchange loop around
an integer `+ 1`, is the same loop around ADR-044's saturating helper at the bitmap's width.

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

`docs/error-codes.md`'s E0857 row names a bitmap field and a C header bit-field as `cnx@0.4.1`
behavior, Planned under #2592. The implementing change removes that clause and keeps the rest.

## Scope-context matrix

The new codes' tables (ADR-044 E0954, E0955, E0956; ADR-034 E0957) declare `warn`, because
`cnx@0.4.1` raises none of them. ADR-044's E0956 table is `off` for a file-scope and a scope
variable's initializer, which holds no call. The step rule, `bounded-literal-step`, is `off` for
those initializers and for a `for` header's declaration, which
cannot read the place it declares (E0427). A step in a `for` update is its function's context.

The bounded causes of existing codes are rule tables, not code tables:
`bounded-define-before-use` (E0381), `bounded-constant` (E0868) and `bounded-literal-step`
(E0868) in ADR-044, and `field-bounds-constant` (E0881),
`enum-field-constant` (E0428) and `whole-bitmap-operator` (E0925) in ADR-034.
[`docs/decisions/README.md`](../decisions/README.md#sections) says where a code table may stand,
and [the ADR column of `docs/error-codes.md`](../error-codes.md) gives E0381 to ADR-015, E0868
to ADR-024 and E0428 and E0925 to ADR-017. ADR-034 already holds E0881's code table. Naming
ADR-034 and ADR-044 too is pending (#2666). A rule table is occupied only by provenance its rule
records, so each implementing change adds an `AdrProvenance` record where the rule fires, and
moves a cell to `error` once a tagged fixture occupies it. E0958 is ADR-034's own code, so its
table is a code table, as E0957's is.

ADR-034's E0881 code table keeps `cnx@0.4.1`'s cells: its width cause is a write, which no
initializer holds. A constant in a field or variable initializer is the rule
`field-bounds-constant`, whose table covers the initializer contexts.

## Fixtures

Each error fixture fails when its check is reverted, and each has a neighbor that must stay
silent.

### ADR-044 fixtures

| Fixture                          | Shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The reproduction, constant       | `percentage <- 150` is a compile error                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| The reproduction, run time       | An execution test stores 100 for 150, and 100 for 100 (the negative control)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `wrap(10, 20)` steps             | An execution test: 20 + the literal 1 is 10, 10 - the literal 1 is 20, a plain run-time 25 stored is 14, and 20 plus a plain run-time 250 is 13                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| A mix                            | Execution tests: `wrap(0, 9)` at 0 `-<- k` with a plain `k` of 1 stores 0, and `x +<- k` and `x <- x + k` on a bare `wrap u8` at 250 with a plain `k` of 10 both give 255 (#2621)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Operands narrower than the place | An execution test: `clamp(0, 1000) u16 w <- a + b` with plain `u8` operands of 250 is 500, beside a `clamp u16` place, also 500. It waits on #1754's destination-first evaluation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `wrap` at the type's limits      | Execution tests: `wrap(0, 9)` at 0 `-<- 1` is 9, `wrap(250, 255)` at 255 `+<- 1` is 250, `wrap(0, 254) u8` and `wrap(1, 255) u8` at each end                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| A product                        | Execution tests: `wrap(0, 999) u16` at 301 `*<- 300` is 300, a `u16` product past `INT32_MAX` reduces correctly, and `wrap(1, 4000000000) u32` at 3000000000 `*<- 2` is 2000000000 through `uint64_t`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 64-bit operands                  | Execution tests: `wrap(-10, 10) i64` at 10 `+<- 1` is -10, `wrap(0, 999) u64` at 999 `+<- 1` is 0, and `wrap(0, 10000000000000000000) u64` at its high `*<- 2` is 9999999999999999999                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Signed span                      | An execution test: `wrap(-128, 126) i8` at 126 `+<- 1` is -128, and at -128 `-<- 1` is 126                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Literal operands                 | `bounded-store-constants`: `p +<- 101`, `p <- p + STEP`, `p <- 101 + p`, `p <- p - 101` on `clamp(0, 100)`, an element's, a member's written as `level` and `this.level`, and `-<- -101` on `clamp(-50, 50) i16` rejected; a step one below the span, `p <- 200 - p`, `p * 2`, another place's value and a shadowing local's accepted. A `u8` place's `-<- -200` is the type-range E0868 first. `bounded-arguments-imported-transitive` two includes away                                                                                                                                                                                                                                                    |
| Safe division                    | `bounded-safe-division`: each `safe_div` and `safe_mod` beside its written-out `out <- n / d`, for operands and output of one `clamp` bounds, `wrap(MIN, 0)` `i32` and `i64` at `MIN / -1`, plain operands into `clamp` and `wrap` outputs, `wrap` operands into a plain output and into other bounds, a divisor past the type into a `clamp` output and over `wrap` and `clamp` operands, and a run-time default by a zero divisor; plain into plain is the control. `bounded-store-constants` and `bounded-arguments-imported-transitive` reject a default or a known quotient outside the output's bounds, and `bounded-operation-constants` a known quotient outside the operands' shared bounds (E0910) |
| A cast's modifier                | `tests/bugs/issue-2732-cast-modifier-encloses`: `(clamp u16)` and `(clamp u8)` over `wrap u8` operands, `(wrap(0, 9) u8)` over a sum past `u8`, a ternary's arm, and a cast inside a cast, each against its value; an argument inside the cast is the negative control                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| The type's range first           | `bounded-store-type-range-error`: a sum past `u8` stored into a bounded variable and one passed to a bounded parameter are E0910 at the type, read from the fold 2.1 stored; 25 + 25 into each is the negative control                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Each declaration error           | `clamp(10, 5)`, `clamp(0, 300) u8`, `clamp(0, 255) u8`, `clamp(0.0, 1.0) f32`, and a bare `wrap bool` (#1988)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Defined before read              | A global `wrap(10, 20) u8 circle;` read before a write rejected with the initializer hint, and `<- 12` accepted. The C output stores 10                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| A struct left partly out         | Reading an omitted bounded field is E0381, and an omitted unbounded field reads 0. The C initializer holds `low` when the bounds exclude 0, and 0 otherwise. Passing or copying the struct is E0381                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Each place of rule 1             | A variable, a struct field, an array element, a parameter, a function's result and a cast, in C and in C++ output                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| A register member                | `wrap` and `clamp(…)` on a register member (#2608), and a read of one narrowed once                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| A `volatile` place               | A read of a `volatile` bounded variable narrowed, and a bounded local or private scope variable read with no narrowing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| A place C can write              | Reads narrowed: a bounded global, a global struct, bitmap and array with a bounded part, a `mut` bounded parameter of a header-declared function, and a bounded part of a read-only struct parameter of one. A private bounded variable read with no narrowing                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| A parameter                      | `bounded-store-constants`: `setLocal(101)`, `setShared(LIMIT)` an include away, `Meter.set(13)` and a call through a callback rejected at the call, each beside its bound accepted; `bounded-arguments-imported-transitive` two includes away. `bounded-parameter-entry` gives `percent` 100 for a run-time 150                                                                                                                                                                                                                                                                                                                                                                                              |
| A return                         | `return 150;` rejected, and an execution test returns 100 for a run-time 150                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| By address                       | `bump(level)` rejected for a `mut u8` parameter, accepted for a `mut clamp(0, 100) u8` one, `step(raw)` with an unbounded `raw` rejected, and a struct with a bounded field rejected likewise                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Evaluate once                    | A call counter shows each operand evaluated once, for a compound assignment, for `digits[next()] -<- 1`, and for a narrowed read. The helper calls are checked on locals or private scope variables, which a read does not narrow                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| A named bound                    | `clamp(0, COUNT - 1)` accepted, and a bound reading a `mut` name rejected                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| A folded constant                | `p <- LIMIT` with `LIMIT` at 150 on `clamp(0, 100)` is E0868, not E0910                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Each link reduces                | `bounded-operations`: `80 + 80 - 70` on `clamp(0, 100)` is 30, and each width's wide type at its boundary; `a \| b` reduces nothing and a mix saturates (the negative controls)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Compounds                        | `bounded-compounds`: each compound beside its expanded form, into a variable, an element, an element whose subscript has a side effect (called once), a field, a scope member, a `mut` parameter and a `for` update; shared bounds, a mix, bitwise, signed `/<-` and `%<-`, and a 32-bit place                                                                                                                                                                                                                                                                                                                                                                                                               |
| Atomic compounds                 | `bounded-compound-atomic-host` executes the compare-exchange loop; `-cortex-m` and `-mask` pin the LDREX/STREX and interrupt-mask forms                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Entry narrowing                  | `bounded-parameter-entry`: a run-time argument outside a parameter's `clamp` and `wrap` bounds read narrowed by a comparison, a call argument, a bit range, a subscript, a compound's operand and a `for` header; a scope function; a parameter a C callback typedef passes by pointer; a block-local of the same name, and a plain parameter, read as they are                                                                                                                                                                                                                                                                                                                                              |
| Casts                            | `bounded-casts`: a run-time value narrowed into a cast's `clamp` and `wrap` bounds, into a bounded and a plain result, as a bounded operand, and kept when it lies inside the bounds already, through a bounded and a bare cast. `bounded-store-constants`: a constant cast outside its bounds is E0868, and one inside them is not                                                                                                                                                                                                                                                                                                                                                                          |
| A folded bounded operation       | `bounded-operation-constants`: E0910 where a link of known operands leaves the bounds, the first link of a chain included; a chain inside them folds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Width                            | `p <- big` with a `u32 big` and `u8 small <- wide` with a bounded `u16 wide` stay E0869, and `p <- big[0, 8]` clamps                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `--debug`                        | A bounded store, a narrowed argument, a narrowed register read and a bounded wrap each panic                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Contexts                         | The declaration codes from a scope member and through one and two includes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

### ADR-034 fixtures

| Fixture                             | Shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The reproduction, `<- 25`           | E0881 on a register member's bounded field                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| The same field, `<- 19` and `<- 0`  | Both ends transpile to `cnx@0.4.1`'s masked store (the negative control)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| A folded constant, `CHANNEL[0, 5]`  | Judged by its folded value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| A lower bound, `clamp(1, 255)`      | `<- 0` is E0881, and a run-time 0 stores 1 (an execution test)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| A bounded wrap, `wrap(1, 15)`       | Execution tests: a run-time 0 stores 15, and at 1 `-<- 2` stores 14                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| A run-time clamp                    | `ch[0, 5]` of 25 stores 19 (an execution test), and `ch` and `(clamp(0, 19) u8)ch` stay E0869                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Field arithmetic                    | An execution test: a field read in `+ 250` clamps at `u8` (#2618)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Each declaration error              | Past the width, `low` above `high`, bounds of 0 to 2ⁿ−1, enum and `Reserved` bounds, a `Reserved` initializer, `clamp(1, 1)` and a bare `wrap` on a 1-bit field, and an initializer outside (E0881)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| An out-of-range read, `clamp`       | Execution tests: bits of 25 in `clamp(0, 19) SQ1[5]` read as 19, bits of 0 in `clamp(1, 255) DATAST[8]` read as 1, and bits of 19 read as 19                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| An out-of-range read, `wrap`        | Execution tests: bits of 0 in `wrap(1, 15) ADDHLD[4]` read as 15, and bits of 7 read as 7. A global bitmap's field narrowed, and a local's not                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `--debug` read                      | The out-of-range read panics, and the in-range one does not                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Compound assignment                 | `+<-` at 15 stores 1 on `wrap(1, 15)`, 0 on a bare `wrap` field, and a field with no modifier (`LEVEL[2]`) at 3 stays 3. `counters.MODE +<- 1` on an enum field is E0925, and `counters +<- 0x01` accepted                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| A header bit-field                  | An execution test: `h.mode +<- 1` at 7 stores 7, and `+<-` and `<-` on a bit-field of unreadable width stay E0946                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Defined before read                 | A global `FmcBtr timing;`: `DATAST` reads 255, `ADDHLD` read before a write is E0381 with the initializer hint, and the C output holds `0x0000FF10`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| A variable initializer              | `mut FmcBtr t <- 0x0000FF10;` accepted, and `<- 0` rejected for `DATAST`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Whole-value, constant               | `FMC.BTR1 <- 0` rejected for `DATAST`, a constant setting a `Reserved` bit rejected, and an in-bounds constant accepted. `mut Status boot <- 0x03` and `c <- 0x03` rejected for an enum field (E0428), and `0x02` accepted                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Whole-value, run time               | An execution test: each bounded field narrowed, and the `Reserved` bits of a readable register kept as read. An integer into a RAM bitmap with `Reserved` rejected, as an initializer and as a write, and a same-type copy accepted                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| A run-time value into an enum field | An execution test: `c <- raw` with a run-time 3 in an enum field's bits stores the enum's highest member                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| A store that cannot read first      | A field write and a whole-value write to a `w0c` and a `wo` member with `Reserved` bits rejected, and the same with none accepted                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| A zero written to a neighbor        | `PUMP.COMMAND.START <- true` rejected for `clamp(1, 7) LEVEL`, and `PUMP.COMMAND <- 0x05` accepted                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Whole-bitmap operations             | An execution test of `Control`: `+<- 1`, `+<- 0x04` and `+<- 0x41` give the fields ADR-034 shows, `c <- c + 1` matches `c +<- 1`, `Pair` at 0x0F `+<- 1` carries into HIGH (0x10), and `Timing` at 0x7F `+<- 0x09` carries to 0x88, then SETUP 0 clamps to 1 (HOLD 1, FLAG 1). `t +<- 0x07` accepted and clamped at run time, and `t.SETUP +<- 7` rejected (E0881), an enum field's `+<- 3` clamped to a member. On a bitmap with `Reserved` bits, ADR-034's `Reserved` example: `shadow +<- 0x02` (a carry out of MODE), `shadow +<- 0x08` (flips bit 3) and `shadow +<- raw` rejected (E0957), and `DEVICE.CONTROL +<- 0x02` and `DEVICE.CONTROL +<- raw` accepted. A result stored elsewhere: `DEVICE.CONTROL <- shadow + raw` accepted, and `Control d <- shadow + 0x02` and `Control e <- shadow + raw` rejected (E0957). Bitwise: `shadow \|<- raw`, `Control y <- shadow & 0x07`, `shadow <- ~shadow` and `DEVICE.CONTROL <- ~shadow` rejected (E0957); `Control x <- shadow & 0xFF`, `shadow \|<- 0x02` and `DEVICE.CONTROL \|<- raw` accepted. A bitwise result into a bounded or an enum-typed field narrowed by an execution test. Whole-bitmap multiplication, division and shift on `c` give the values ADR-034 shows, a prefix minus on it rejected (E0925), and the same multiplication on `c.COUNT` accepted. Another bitmap type: the five E0958 lines of ADR-034's `Control` and `Status` example rejected, and `control.MODE <- status.COUNT[0, 2]` accepted |
| Evaluate once                       | Call counters: a register field compound reads once, `<- readBus()` calls once, and whole-bitmap `c +<- next()` on `Control` and `DEVICE.CONTROL +<- readBus()` each call the operand once, not once per field                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| A side-effecting subscript          | `pairs[next()].LOW +<- 1` is E0890, and `pairs[next()] +<- 1` on the whole element is accepted with `next()` called once                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| A field initializer                 | `SEQ[4] <- 3` accepted and read at once                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Grammar                             | A member named `clamp` (`clamp[2]`) beside a bounded member, and an initializer after a width                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Contexts                            | A scope method, a bitmap declared one and two includes away, and a register parameter                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| C++ output                          | The accepted writes, in `--cpp` mode                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
