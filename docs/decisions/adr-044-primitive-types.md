# ADR-044: Primitive Types

**Status:** Implemented
**Date:** 2025-12-30
**Decision Makers:** cnx Language Design Team

## Context

cnx needs well-defined primitive types that:

1. **Guarantee fixed widths** - Unlike C's `int` which varies by platform (16-bit on AVR, 32-bit on ARM)
2. **Map cleanly to C99 stdint.h types** - For interoperability and portability
3. **Support embedded systems** - Where knowing exact memory layouts is critical
4. **Enable type-aware features** - Like bit indexing (ADR-007) and length properties (ADR-058)

### The Problem with C's Built-in Types

```c
// C type sizes are platform-dependent
int value;       // 16 bits on AVR, 32 bits on ARM
long data;       // 32 bits on most 32-bit, 64 bits on many 64-bit systems
```

This causes real bugs when code moves between microcontrollers or when data structures are serialized.

---

## Research: How Other Languages Handle This

### Rust

Rust uses explicit-width types as the default:

```rust
let x: i32 = 42;     // Always 32-bit signed
let y: u8 = 255;     // Always 8-bit unsigned
let z: f64 = 3.14;   // Always 64-bit float
```

Rust also has `isize` and `usize` for pointer-sized integers.

### Zig

Zig follows a similar pattern with explicit widths:

```zig
const x: i32 = 42;
const y: u8 = 255;
const z: f64 = 3.14;
```

Zig also supports arbitrary bit-width integers like `u3`, `i17`, etc.

### C99 with stdint.h

C99 added fixed-width types via `<stdint.h>`:

```c
#include <stdint.h>
int32_t x = 42;
uint8_t y = 255;
```

This is widely supported but requires explicit includes.

---

## Decision

### Primitive Type Mappings

CNX provides fixed-width types that transpile to C99 stdint.h types:

| CNX Type | C Type     | Description             |
| -------- | ---------- | ----------------------- |
| `u8`     | `uint8_t`  | 8-bit unsigned integer  |
| `u16`    | `uint16_t` | 16-bit unsigned integer |
| `u32`    | `uint32_t` | 32-bit unsigned integer |
| `u64`    | `uint64_t` | 64-bit unsigned integer |
| `i8`     | `int8_t`   | 8-bit signed integer    |
| `i16`    | `int16_t`  | 16-bit signed integer   |
| `i32`    | `int32_t`  | 32-bit signed integer   |
| `i64`    | `int64_t`  | 64-bit signed integer   |
| `f32`    | `float`    | 32-bit floating point   |
| `f64`    | `double`   | 64-bit floating point   |
| `bool`   | `bool`     | Boolean (stdbool.h)     |

### Usage Examples

```cnx
// Integer types
u8 byte <- 255;
i32 counter <- -100;
u64 bigNumber <- 0xFFFFFFFFFFFFFFFF;

// Floating point
f32 temperature <- 23.5;
f64 preciseValue <- 3.141592653589793;

// Boolean
bool isReady <- true;
bool hasData <- false;
```

### Generated C

```c
#include <stdint.h>
#include <stdbool.h>

uint8_t byte = 255;
int32_t counter = -100;
uint64_t bigNumber = 0xFFFFFFFFFFFFFFFF;

float temperature = 23.5f;
double preciseValue = 3.141592653589793;

bool isReady = true;
bool hasData = false;
```

### Length Properties

A type's width is read through the length properties in [ADR-058](adr-058-explicit-length-properties.md). This ADR defines none.

---

## Design Decisions

### No Implicit Type Coercion

CNX does not allow implicit narrowing conversions:

```cnx
u32 big <- 1000;
u8 small <- big;     // ERROR: Cannot implicitly convert u32 to u8

u8 small <- (u8)big;  // OK: Explicit cast (see ADR-024)
```

This prevents subtle truncation bugs common in C.

### Integer Literals

An integer literal is written in decimal (`42`), hexadecimal (`0x2A`) or binary (`0b101010`), with
an optional type suffix (`42u8`). Leading zeros after a `0x` or `0b` prefix are allowed (`0x001`,
`0b0000001`). **There is no octal literal** (owner ruling, 2026-10-03, #1728): a decimal literal
never begins with `0` unless it is `0` itself, so `010` is an error, where C would read it as 8.

Integer literals default to the smallest type that fits the context at compile time, or `i32` when
unspecified (owner ruling, 2026-10-03):

```cnx
u8 a <- 42;          // 42 fits in u8, OK
u8 b <- 256;         // ERROR: 256 doesn't fit in u8
i32 c <- 42;         // Default to i32
u8 d <- 010;         // ERROR: a leading zero; there is no octal literal
u8 e <- 0x0A;        // OK: 10
i64 f <- 2147483647 + 1; // 2147483648: each literal takes i64, its context's type
```

### Floating Point Literals

Floating point literals default to `f64` unless explicitly typed:

```cnx
f32 temp <- 23.5;    // OK: f64 literal narrowed to f32 (loses precision)
f64 precise <- 23.5; // OK: f64 literal assigned to f64
```

### Integer Overflow Behavior

See **Research: Integer Overflow** section below for the full decision.

**Summary:** CNX uses per-variable overflow semantics with `clamp` (default) and `wrap` keywords:

```cnx
clamp u16 sensorValue <- 0;  // Saturates at boundaries (safe default)
wrap u32 counter <- 0;       // Two's complement wrap (opt-in)
u8 normal <- 0;              // Default: clamp
```

**What can be caught at compile time is an error, never a clamp or a wrap.** `clamp` and `wrap`
apply only to values not known until runtime, and `--debug` still makes every one of them panic
on overflow during development. See _Compile time first_ below.

---

## Research: Integer Overflow

Integer overflow is a major source of bugs in embedded systems. This section documents real-world failures, how other languages handle overflow, and options for CNX.

### Real-World Disasters

| Incident                | Cause                                          | Consequence                                          |
| ----------------------- | ---------------------------------------------- | ---------------------------------------------------- |
| **Ariane 5 (1996)**     | 64-bit float to 16-bit signed integer overflow | Rocket destroyed 37 seconds after launch, $370M loss |
| **Therac-25 (1985-87)** | Arithmetic overflow + no hardware safety       | 6 deaths from radiation overdoses                    |
| **Boeing 787 (2015)**   | 32-bit signed counter after 248 days           | FAA ordered periodic resets to prevent power loss    |
| **WhatsApp (2022)**     | CVE-2022-36934 integer overflow                | Remote code execution during video calls             |

Integer overflow ranked **#14 in CWE Top 25** most dangerous software weaknesses (2023).

> "The software had been considered bug-free since it had been used in many previous flights, but those used smaller rockets which generated lower acceleration than Ariane 5."
> — [Wikipedia: Integer Overflow](https://en.wikipedia.org/wiki/Integer_overflow)

### C's Undefined Behavior Problem

In C, signed integer overflow is **undefined behavior**. This means:

1. The compiler assumes it **cannot happen**
2. Overflow checks can be **optimized away**
3. Code that worked in older compilers may **silently break** in newer ones

```c
// This "overflow check" gets REMOVED by modern compilers!
if (a + 1 < a) {
    handle_overflow();  // DELETED - compiler assumes this is dead code
}
```

Why compilers do this:

- **Performance**: 30-50% speedup in tight loops when exploiting signed overflow UB
- **Standard compliance**: C standard says signed overflow is undefined

> "When GCC's developers changed their compiler in 2008 such that it omitted certain overflow checks that relied on undefined behavior, CERT issued a warning against the newer versions of the compiler."
> — [A Guide to Undefined Behavior in C](https://blog.regehr.org/archives/213)

**Unsigned integers** wrap predictably (two's complement), but this silent wrapping can still cause bugs.

### How Other Languages Handle Overflow

| Language      | Debug Mode                          | Release Mode | Explicit Control                          |
| ------------- | ----------------------------------- | ------------ | ----------------------------------------- |
| **C**         | Undefined (signed), Wrap (unsigned) | Same         | `-fwrapv` flag                            |
| **Rust**      | Panic                               | Wrap         | `checked_*`, `wrapping_*`, `saturating_*` |
| **Zig**       | Panic                               | Panic        | `+%`, `-%`, `*%` wrapping operators       |
| **Swift**     | Trap (crash)                        | Trap (crash) | `&+`, `&-`, `&*` overflow operators       |
| **Ada/SPARK** | Constraint_Error                    | Configurable | Range types, preconditions                |

#### Rust's Approach

Rust provides **different behavior per build mode** plus explicit methods:

```rust
let a: u8 = 255;

// Debug mode: panics
// Release mode: wraps to 0
let b = a + 1;

// Explicit control (works same in all modes):
let c = a.wrapping_add(1);     // 0 - always wraps
let d = a.saturating_add(1);   // 255 - clamps to max
let e = a.checked_add(1);      // None - returns Option
let (f, overflow) = a.overflowing_add(1);  // (0, true)
```

> "When compiling in release mode with the --release flag, Rust does not include checks for integer overflow that cause panics. Instead, if overflow occurs, Rust performs two's complement wrapping."
> — [Rust Book: Data Types](https://doc.rust-lang.org/book/ch03-02-data-types.html)

#### Zig's Approach

Zig treats overflow as **illegal by default** in all builds:

```zig
var a: u8 = 255;
a = a + 1;    // Runtime panic! (illegal overflow)

a = a +% 1;   // OK: wrapping add, result is 0
```

> "In Zig both signed and unsigned integers have illegal behavior on overflow, contrasted to only signed integers in C."
> — [Zig Guide: Integer Rules](https://zig.guide/language-basics/integer-rules/)

#### Swift's Approach

Swift **always traps** on overflow (cannot be caught):

```swift
var a: UInt8 = 255
a = a + 1     // Fatal error: crash

a = a &+ 1   // OK: overflow operator, wraps to 0
```

> "In Swift, arithmetic operators do not overflow or underflow by default... the result is a crash."
> — [Apple: Integer Overflow](https://developer.apple.com/documentation/xcode/integer-overflow)

#### Ada/SPARK's Approach

Ada raises an exception; SPARK can **prove at compile-time** that overflow is impossible:

```ada
X : Integer := Integer'Last;
X := X + 1;  -- Raises Constraint_Error at runtime

-- SPARK can prove this is safe with preconditions:
procedure Increment(X : in out Integer)
  with Pre => X < Integer'Last;
```

> "GNATprove can be used to demonstrate statically that none of these errors can ever occur at runtime."
> — [AdaCore: Proof of Program Integrity](https://learn.adacore.com/courses/intro-to-spark/chapters/03_Proof_Of_Program_Integrity.html)

### MISRA C Guidelines

MISRA C treats signed overflow as a critical issue:

<!-- cspell:disable-next-line -- verbatim MISRA C:2012 Rule 1.3 text; the standard is written in British English -->

- **Rule 1.3**: "There shall be no occurrence of undefined or critical unspecified behaviour"
- **Signed overflow**: Undefined behavior (violation)
- **Unsigned overflow**: Well-defined wrap, but flagged in constant expressions

> "Appendix H of MISRA:C 2012 lists hundreds of cases of undefined and critical unspecified behavior in the C programming language standard."
> — [SPARK for the MISRA C Developer](https://learn.adacore.com/courses/SPARK_for_the_MISRA_C_Developer/chapters/07_undefined_behavior.html)

### Decision: Per-Variable Overflow Semantics

CNX takes a unique approach: **overflow behavior is declared per-variable** using keywords, with a safe default.

#### Syntax

```cnx
// Explicit overflow behavior at declaration (keyword before type)
clamp u16 egtTemp <- 0;      // Saturates at 0 and 65535
wrap u32 cycleCounter <- 0;  // Wraps intentionally (two's complement)
u8 normalVar <- 0;           // Default: clamp (safe)
```

#### Keywords

| Keyword | Behavior                     | Use Case                                         |
| ------- | ---------------------------- | ------------------------------------------------ |
| `clamp` | Saturates at min/max of type | Sensor readings, control values, safety-critical |
| `wrap`  | Two's complement wrap-around | Counters, checksums, timing, hashing             |
| (none)  | Default to `clamp`           | Most variables                                   |

#### Compile time first: clamp and wrap are for runtime values only

**Owner ruling, 2026-10-23 (#1618):** anything the compiler can catch at compile time is a
compile error. `clamp` and `wrap` never apply to it. They exist only for values that are not
known until runtime, where no compiler could have caught the overflow.

How that ruling applies to each operator. The owner sent the scope question to the cnx-way
skill rather than ruling on it, so this is the principle applied, not a further ruling
([#1618](https://github.com/smeltworks/cnx/issues/1618#issuecomment-6376354988)):

- A literal operand of `+`, `-` or `*` that does not fit the target is E0868 (ADR-024), with
  `clamp`, with `wrap` and with neither: clamp or wrap would act on a known value.
  `u8 a +<- 300` and `a <- a + 300` are rejected; they do not saturate to 255 or wrap to
  `a + 44`. A literal operand of `|` or `^` must fit the target's width, since bits past it
  would be dropped: `u8 a <- b | 0x100` is rejected, `i16 m ^<- 0xAAAA` is not.
- A literal operand of `&`, or a `/` or `%` divisor, that does not fit the target does not make
  the result overflow: `b & 0x1FF` keeps only `b`'s bits and `b / 300` is 0. Nothing is
  rejected: `u8 a <- b & 0x1FF` and `a <- b / 300` compile. A `+`, `-` or `*`
  inside such an operand is still checked: `a &<- (b + 300)` is rejected.
- A literal operand of `+`, `-` or `*` must also fit the type its arithmetic happens at, when
  that is narrower than the target, since the clamp acts there
  ([owner ruling, 2026-10-24](https://github.com/smeltworks/cnx/issues/1618#issuecomment-6379394725)): with `u8 b`, `u32 r <- b + 300` is E0868, where it
  compiled to `cnx_clamp_add_u8(b, 300U)`. `u32 r <- (u32)b + 300` compiles.
- A value the compiler folds, bound names included, is checked as one value, at the target's
  width. A name that is not `mut` is a constant, and so is arithmetic over it
  ([owner ruling, 2026-10-24](https://github.com/smeltworks/cnx/issues/1618#issuecomment-6379394725)): inside a function too, `u8 a <- 250; u8 c <- a + a;` is
  E0910. `u32 x <- 0x10000 * 0x10000` is E0910, the code a static initializer's overflow
  already had, and so is `u32 y <- BIG * BIG` after `u32 BIG <- 0x10000`. The first analyzer
  stage that can detect the overflow reports it. A value a typed name
  folds to keeps its type's range, which E0869 judges. `i8 x <- -(128)` compiles.
- A wider operand is E0869 (ADR-024): `u8 a +<- big` with `u32 big` is rejected, and code that
  means the low bits says so with `a +<- big[0, 8]`.
- Clamping or wrapping a runtime value is still allowed, but it can hide a bug. `--debug`
  (below) is there to catch that: every `clamp` and `wrap` operation panics on overflow instead,
  so the overflows they would hide in production surface during development.

```cnx
mut clamp u8 level <- 200;
level +<- 300;         // ERROR E0868: 300 is known at compile time and does not fit u8
level +<- reading();   // runtime value: clamps at 255; --debug panics instead
```

#### Struct fields and array elements

A struct field takes the same modifier, in the same place, with the same
default (#1411, owner ruling 2026-10-11). An array element has its array's
behavior (#1887). Every rule in this ADR about "the value" holds for a field
and an element exactly as for a variable:

```cnx
struct Reading {
    u8 level; // clamp (default)
    clamp u8 peak; // clamp
    wrap u8 checksum; // wraps
}

Reading r <- { level: 250, peak: 250, checksum: 250 };
r.level <- r.level + 10; // 255
r.checksum +<- 10; // 4

wrap u8[4] ring;
ring[0] +<- 10; // wraps, as `ring` does
u8[4] levels <- [250, 250, 250, 250];
levels[1] +<- 10; // 255
```

The field's modifier is its own: it does not come from the struct variable it
is reached through. A clamping compound assignment evaluates its target once,
so `levels[next()] +<- 10` calls `next()` once, as `+=` does in C.

#### Call results and casts

A function's return type takes `clamp` or `wrap` like a variable, and a call
result has that behavior; without one it clamps, the default _(owner ruling,
2026-10-29, #1703)_. A scope method is declared the same way, and the
modifier travels with the function, so a call from another file behaves the
same.

A cast keeps its operand's behavior: `(u16)w` of a `wrap` value wraps. To
choose another, write it in the cast: `(clamp u16)w` clamps and `(wrap u16)a`
wraps _(owner ruling, 2026-10-29, #1703)_. A cast of a literal is a literal,
and counts no more than one does.

```cnx
u8 full() {
    return 255;
}

wrap u8 ring() {
    return 255;
}

u8 a <- full() + 1; // 255
u8 b <- ring() + 1; // 0
u8 c <- (u8)ring() + 1; // 0 -- the cast keeps `wrap`
u8 d <- (clamp u8)ring() + 1; // 255
```

The modifier changes what the call's result does in its caller's arithmetic.
It does not change the function's own `return` expression, which follows its
own operands.

#### Scope: expressions, not just compound assignment

The modifier governs **every arithmetic operation on the value**, not only
compound assignment. These are equivalent:

```cnx
u8 a <- 250;
u8 b <- 250;

mut u8 viaCompound <- 250;
viaCompound +<- b; // 255

u8 viaExpression <- a + b; // 255 -- same helper, same result
```

Both generate `cnx_clamp_add_u8(...)`. Between #238 and #1152 only the compound
form did, so `a + b` wrapped to 244 while `a +<- b` saturated to 255, and `wrap`
generated byte-identical code to `clamp` in every expression -- the opt-in
modifier bought nothing and the default protected nothing.

**An operation happens at the operands' width.** `u16 wide <- a + b` saturates
at `u8` and then widens, giving 255; to add at `u16`, widen the operands:
`(u16)a + (u16)b` (ADR-024).

**A mix saturates.** An expression wraps only when every integer operand was
declared `wrap`; one saturating operand is enough to make the result saturate.
That is what makes a bounds guard trustworthy when one of its terms can
saturate -- see #231, where an unclamped `offset + length` wrapped past a guard
and wrote out of bounds.

**A C value clamps.** An operator written in cnx is cnx code, even when every
operand comes from a C header -- a function's result, a variable, a macro. Such
an operand has no `clamp` or `wrap` of its own, so ADR-044's default decides it:
`largest() + one()`, two header functions returning `INT32_MAX` and `1`, is
`INT32_MAX`, and under `--debug` it panics. cnx does not change C: a header
function's body and the arithmetic inside a macro's own expansion keep C's
semantics, a risk the program takes by including them. A literal does not
count; an expression of literals alone is folded at compile time
_([owner ruling](https://github.com/smeltworks/cnx/issues/2409#issuecomment-6895149321), #2409, revising the [earlier one](https://github.com/smeltworks/cnx/issues/2409#issuecomment-6859549254))_.
`safe_div` and `safe_mod` follow it (ADR-051).

Applies to every `+`, `-` and `*`, wherever it stands in an expression. In a
chain that mixes them with `/` or `%`, each `+`, `-` and `*` saturates where it
stands; an unsigned `/` or `%` is ordinary C, and a signed one follows the rule below (#1790):

```cnx
u32 halveDouble(u32 x) {
    return x * 2 / 2; // x = 4000000000 gives 2147483647: the product saturates to 4294967295, then halves
}
```

Unsigned division and modulo cannot overflow. Signed division overflows in exactly one
case, `MIN / -1`, whose true quotient is one past the type's maximum. C leaves it
undefined, and on x86 it traps. [Owner ruling, 2026-11-12](https://github.com/smeltworks/cnx/issues/1790#issuecomment-6846924329) (#1790): cnx defines it.

| operation  | `clamp`        | `wrap`         |
| ---------- | -------------- | -------------- |
| `MIN / -1` | the type's MAX | the type's MIN |
| `MIN % -1` | 0              | 0              |
| `-MIN`     | the type's MAX | the type's MIN |

**The rule behind the table.** `clamp` takes the exact mathematical answer and gives the value
of the type nearest to it: an answer past the maximum is the maximum, one past the minimum is
the minimum. This is the rule `+ - *` already follow. `MIN / -1` is exactly MAX + 1, so it
gives MAX. `MIN % -1` is exactly 0, which every type holds, so it gives 0 under either
modifier. It is not a limit. A zero divisor has no exact answer, and ADR-051 decides it:
rejected at compile time, `safe_div`'s default at run time.

The `wrap` quotient is the two's-complement result. Compound `/<-` and `%<-` follow the
same table, and so do ADR-051's `safe_div` and `safe_mod`, whose numerator and divisor pick
the modifier as `/` does, and which report `false` here because their divisor was not zero.

```cnx
i32 quotientOf(i32 n, i32 d) {
    return n / d; // quotientOf(-2147483647 - 1, -1) is 2147483647
}
i32 remainderOf(i32 n, i32 d) {
    return n % d; // remainderOf(-2147483647 - 1, -1) is 0
}
```

**Unary `-` is an operator of its own.** [Owner ruling, 2026-11-14](https://github.com/smeltworks/cnx/issues/2418#issuecomment-6885627043)
(#2418): `-` saturates or wraps where it stands, as each operator of a chain does. Its one
overflow is `-MIN`, exactly MAX + 1, so `clamp` gives MAX and `wrap` gives MIN, and under
`--debug` it panics. The operator that reads a negation gets that value, never C's promoted
one, so `-n + d` is `(-n) + d`:

```cnx
i8 negated(i8 n) {
    return -n; // negated(-128) is 127
}
i8 negatedSum(i8 n, i8 d) {
    return -n + d; // negatedSum(-128, -1) is 126: -n saturates to 127 first
}
```

A value fixed at compile time is different: `MIN / -1` and `-MIN` there are rejected, as below.

#### Values fixed at compile time

Owner ruling, 2026-10-03 (#1175): some values are fixed while the program compiles, such as an
array's size and an enum member's value. They use the same arithmetic as every
other expression: an operation happens at its operands' width, and a literal takes the smallest
type that fits its context at compile time, or `i32` when unspecified (see Integer Literals
above). **Where that arithmetic would
clamp or wrap, the program is rejected.** The operand's modifier makes no difference: neither a
`clamp` nor a `wrap` operand silently saturates or wraps a size or a value that is fixed at
compile time.

```cnx
u8 A <- 200;

u8[A + A] buf; // ERROR: A + A overflows u8 (clamp would give 255, C would give 400)
u8[(u16)A + (u16)A] wide; // OK: 400, added at u16
```

A clamped size is a buffer smaller than its arithmetic says, and a wrapped one is smaller
still. At run time, saturating protects a value that cannot be known in advance. Here the
value is known in advance, so the rejection reports the overflow while it can still be fixed.

Owner ruling, 2026-10-21 ([#1735](https://github.com/smeltworks/cnx/issues/1735#issuecomment-6329098698)): a file-scope or scope variable's initializer is a value fixed
at compile time too, with or without `mut`, and **in C++ output as in C**. It is written as its
folded value. Where its arithmetic would clamp or wrap, the program is rejected. An initializer
with no value at compile time, such as a read of a `mut` variable or a function call, is rejected
as well. A cast of a value its type does not hold is rejected too, because ADR-024 forbids a
narrowing cast; that is not part of this ruling.

Owner ruling, 2026-10-21 ([#1735](https://github.com/smeltworks/cnx/issues/1735#issuecomment-6329098698)), on a header macro in such an initializer. A macro cnx can
read, such as `#define LIMIT 10`, is checked like any other value and written as the macro, so
`u32 L <- LIMIT + A` with `A` at 4 is written `LIMIT + 4`. A macro it cannot read, such as
`#define UNREAD (sizeof(int) * 100)`, is written through to C when it is used alone. Arithmetic
over one it cannot read is rejected (E0909), even though C would compile it, because cnx
cannot check that the arithmetic does not clamp or wrap. An enum member's value is rejected the
same way (ADR-017).

```cnx
mut u32 g <- 4;
u8 D <- 250;

u32 F <- g;     // ERROR: g has no value at compile time, also with --cpp
u8 E <- D + 10; // ERROR: D + 10 overflows u8
u8 G <- D + 5;  // OK: written as 255
```

C would refuse a static initializer it could not settle. C++ would run it before `main` (dynamic
initialization), so `--cpp` could accept what C refuses. The same cnx program means the same
thing whichever language it is written out in, so cnx settles the value, or rejects the
program, before either compiler sees it.

#### Rationale

1. **Intent is documented at declaration** - Code is self-documenting
2. **Default to safe (clamp)** - Must opt-in to dangerous wrap behavior
3. **No hidden surprises** - Behavior is explicit and predictable
4. **Matches embedded reality** - Different variables genuinely need different behavior
5. **Uniform across contexts** - The same arithmetic means the same thing wherever it is written

#### Why Clamp is the Default

From [MATLAB Fixed-Point documentation](https://www.mathworks.com/help/fixedpoint/ug/saturation-and-wrapping.html):

> "For most control applications, **saturation is the safer way** of dealing with fixed-point overflow."

The disasters (Ariane 5, Therac-25, Boeing 787) were all **wrap-around bugs**:

- EGT sensor: 65535 + 1 = **0** with wrap (reads "cold" - engine melts)
- EGT sensor: 65535 + 1 = **65535** with clamp (reads "max hot" - safe)

#### Debug Mode: `--debug` Flag

When compiled with `--debug`, **every** arithmetic operation written in cnx panics on overflow regardless
of `clamp`/`wrap` keywords, one over C header values included ("A C value clamps", above); C's own
code is left as it is _([owner ruling](https://github.com/smeltworks/cnx/issues/2409#issuecomment-6895149321), #2409)_:

```cnx
mut clamp u8 temp <- 255;
temp <- temp + 1; // Normal: clamps to 255
// --debug: PANIC! Overflow detected

mut wrap u8 counter <- 255;
counter +<- 1; // Normal: wraps to 0
// --debug: PANIC! Overflow detected
```

A `wrap` operation panics under `--debug` the same way, through the same helper a `clamp` one
calls (#2408, decided in #1790).

This catches bugs during development before they matter in production.

#### Examples

```cnx
// Safety-critical: exhaust gas temperature (clamp is explicit but matches default)
mut clamp u16 egtTemp <- 0;
egtTemp <- egtTemp + 100; // If at 65535, stays at 65535

// Intentional wrap: CPU cycle counter for timing
mut wrap u32 cycleCount <- 0;
cycleCount <- cycleCount + 1; // At 0xFFFFFFFF, wraps to 0

// Default behavior (clamp): most variables
mut u8 brightness <- 200;
brightness <- brightness + 100; // Clamps to 255, not 44
```

#### Generated C

```c
// clamp u16 egtTemp <- 0;
uint16_t egtTemp = 0;

// egtTemp <- egtTemp + 100;
egtTemp = cnx_clamp_add_u16(egtTemp, 100);

// wrap u32 cycleCount <- 0;
uint32_t cycleCount = 0;

// cycleCount <- cycleCount + 1;
cycleCount = (uint32_t)(cycleCount + 1);  // Natural wrap

// With --debug flag, ALL operations become:
// cnx_clamp_add_u16(egtTemp, 100);  // Panics on overflow
// cnx_clamp_add_u32(cycleCount, 1); // wrap too: panics on overflow
```

#### Helper Functions (Generated)

Transcribed from actual transpiler output. Note that `b` is the **wider** type,
not the value type: the right-hand operand is checked before any narrowing, so
an out-of-range operand cannot be truncated into an in-range one (Issue #94).

```c
// Saturating addition for u16 (default: clamp)
static inline uint16_t cnx_clamp_add_u16(uint16_t a, uint32_t b) {
    if (b > (uint32_t)(UINT16_MAX - a)) return UINT16_MAX;
    return (uint16_t)(a + (uint16_t)b);
}
```

With `--debug`, the same function name is generated with a panic body -- there
is no separate `cnx_debug_*` symbol, so switching modes changes what the helper
does and never what a caller is linked against:

```c
static inline uint16_t cnx_clamp_add_u16(uint16_t a, uint32_t b) {
    if (b > (uint32_t)(UINT16_MAX - a)) {
        fprintf(stderr, "PANIC: Integer overflow in u16 addition\n");
        abort();
    }
    return (uint16_t)(a + (uint16_t)b);
}
```

Debug mode therefore pulls in `<stdio.h>` and `<stdlib.h>`, which a freestanding
target may not have. Release mode needs neither.

**The range check is the whole overflow test.** Falling through it proves
`a + b <= UINT16_MAX` _and_ that `(uint16_t)b` does not truncate, so the
addition below it cannot overflow.

Between #238 and #1143 these helpers also called `__builtin_add_overflow` /
`__builtin_sub_overflow` / `__builtin_mul_overflow` after the range check. That
call was unreachable for exactly the reason above, and was removed in #1143:

- Verified unreachable over 58,903,538 cases (u8 exhaustive, u16 exhaustive,
  u32/u64 boundary-biased); the builtin branch fired zero times, and the range
  check alone produced the correct saturating value every time.
- It was introduced as a value-range hint to suppress a `-Wstringop-overflow`
  false positive (#231), but it does not suppress that diagnostic: with and
  without it, GCC emits identical `-Wstringop-overflow` and `-Warray-bounds`
  output.
- Removing it drops a **GCC 5+ / Clang 3.8+** floor from generated code, which
  is otherwise C99, and shrinks these helpers by roughly 30% at `-Os` on
  Cortex-M4.

#### Trade-offs

**Advantages:**

- Intent is always clear at declaration
- Safe default prevents catastrophic wrap bugs
- Explicit `wrap` keyword documents intentional wrapping
- Debug mode catches all overflow bugs during development
- More expressive than any other language surveyed

**Disadvantages:**

- Slight runtime cost for clamp checks (mitigated by compiler optimization)
- New syntax for C programmers to learn
- Generated C is more verbose

---

## Platform-Specific Considerations

### 8-bit Microcontrollers (AVR)

On 8-bit platforms, 64-bit types may be emulated in software. CNX should:

1. Allow their use (for portability)
2. Warn about performance implications
3. Never silently fail

---

## Trade-offs

### Advantages

1. **Portability** - Code works identically across platforms
2. **Clarity** - Type size is obvious from the name
3. **Safety** - No surprise narrowing or widening
4. **Interoperability** - Clean mapping to C99 types

### Disadvantages

1. **Unfamiliar syntax** - `u32` vs `int` looks different to C programmers
2. **Learning curve** - C programmers must adapt
3. **No "native" int** - Can't get optimal register-sized type

---

## Interaction with Other Features

### Bit Indexing (ADR-007)

Bit width is known from the type:

```cnx
mut u8 flags <- 0;
flags[7] <- true; // OK: bit 7 exists in u8
flags[8] <- true; // ERROR: u8 only has bits 0-7
```

### Type Casting (ADR-024)

Explicit casts between numeric types:

```cnx
i32 signed <- -42;
u32 unsigned <- (u32)signed;   // Explicit cast required
```

### Arrays

Array element types are explicit:

```cnx
u8[256] buffer;      // 256-byte buffer
i32[10] values;      // 10 32-bit integers
```

---

## Implementation Notes

### Required C Headers

The transpiler must emit:

```c
#include <stdint.h>   // For uint8_t, int32_t, etc.
#include <stdbool.h>  // For bool, true, false
```

### Type Width Tracking

Bit widths come from the type table above; ADR-058's length properties expose
them. Nothing here restates them -- three copies of a width table is three
chances for them to disagree.

---

## Success Criteria

1. All primitive types transpile to correct C99 types
2. No implicit narrowing conversions allowed
3. `<stdint.h>` and `<stdbool.h>` are automatically included when needed
4. Type errors caught at compile time, not runtime
5. `clamp` keyword generates saturating arithmetic
6. `wrap` keyword generates natural two's complement wrap
7. Default (no keyword) behaves as `clamp`
8. `--debug` flag causes panic on any overflow

---

## Proposal: Bounded `clamp` and `wrap` (#2602)

> **Proposal, with every question answered.** This section does not change this
> ADR's Status or Decision. The owner ruled the syntax on #2602 on 2026-12-04, and
> then the questions listed under [Owner's rulings](#owners-rulings-2602). The other
> answers are [derived](#derived-answers), and are accepted when this ADR is
> approved. Each item of both lists carries an example. The syntax ruling reads:
>
> > Current clamp only clamps to the min and max values that a type can hold, but
> > there are times that a dev wants to clamp to arbitrary values, such as for a
> > percentage. So instead of `clamp u8 percentage <- 0;` the dev should be able to do
> > `clamp(0,100) u8 percentage <- 0;` and this gives the compiler a method for
> > catching bugs at compile time in addition to run time clamping. wrap should work
> > the same way, for example `wrap(10,20) u8 circle <- 10;` should wrap from 20 back
> > to 10.
>
> The same form on a bitmap field is ADR-034's proposal "Bounded `clamp` and `wrap`
> on Bitmap Fields" (#2592).

### The problem

`clamp` saturates at its type's limits and `wrap` wraps across its type's whole range.
A value with a narrower domain has no way to say so:

```cnx
#pragma target cortex-m7
mut clamp(0, 100) u8 percentage <- 0;
void set(u8 reading) {
    percentage <- reading;
}
```

That is a parse error today. Without the bounds it compiles, and `set(150)` stores 150
in a percentage: `percentage = reading;`.

### The form

```ebnf
overflow-modifier = ( "clamp" | "wrap" ) [ "(" constant "," constant ")" ] ;
```

Everything that holds an integer takes `clamp` or `wrap`, bare or bounded, in the
same position and with the same modifier order (`atomic mut clamp(0, 100) u8`). The
owner's words: _"everything accepts clamp/wrap or should, it is the cnx way"_. There
is one form, not one per place:

```cnx
mut clamp(0, 100) u8 percentage <- 0;                   // a variable
struct Mixer { clamp(0, 100) u8 level; }                // a struct field
wrap(0, 9) u8[4] digits <- [0*];                        // an array: each element
clamp(-40, 125) i16 readTemperature(i16 raw) { return raw; }   // a function's result
u8 duty <- (clamp(0, 100) u8)request;                   // a cast
void setDuty(clamp(0, 100) u8 percent) { }              // a parameter
register Tim { 0x24 rw wrap u32 CNT, }                  // a register member (#2608)
```

A bitmap field takes it too (ADR-034's proposal). A register member takes neither
keyword today and wraps silently, as a plain `+=` does (#2608). `low` and `high` are
both included. `clamp` and `wrap` are reserved words, so `clamp(` cannot start any
expression today, and the form adds no ambiguity.

### Rule 1: the places

The bounds belong to the place that holds the value: a variable, a field, an
element, a parameter, a register member, a function's result or a cast's result.
Every store into that place is narrowed into `low..high` (rule 3). That covers:

- an initializer, an assignment and a compound assignment;
- an element, a field or a member written through a chain;
- an argument, on entry to a bounded parameter;
- a `return` in a function with a bounded result;
- the cast itself.

A `return` stores into the result, so a constant out of range is a compile error
there, and a run-time value is narrowed. A caller never reads a value outside the
bounds the function declares.

**A read of a bounded place is always inside its bounds.** A read gives the value
with its own modifier, its bounds included, and arithmetic on it follows rule 3. A
place that only cnx writes is inside its bounds already, because every store
narrows, so the code that narrows a read may be left out there. A place that
something outside cnx writes is narrowed when it is read, by its own modifier, as a
store would be. That is a register member, a bitmap field of one, or a `volatile`
place, which the hardware, another bus master or an interrupt can set (derived
answer 6). Hardware that leaves 0 in a `clamp(1, 15)` field reads as 1, and in a
`wrap(1, 15)` field reads as 15, because 0 is one below 1. `--debug` panics on a
read that had to be narrowed. ADR-034's proposal sets it out for fields.

**A parameter.** A constant argument outside a bounded parameter's bounds is a
compile error at the call: `setDuty(150)` is rejected. A run-time argument is clamped
or wrapped on entry, so `setDuty(reading)` with 150 gives `percent` 100. A bare
`clamp` or `wrap` on a parameter uses the type's own limits, as on a variable.

**A place passed by address.** A `mut` parameter is passed by address, and so is a C
pointer that is not `const`. The callee's writes reach the caller's place, and the
caller's writes reach what the callee reads. So a `mut` parameter and its argument
must have the same bounds, or both have none, in both directions (derived answers 4
and 9). A bounded place passed where the parameter has other bounds or none is an
error, because the callee could write a value outside the place's bounds. An
unbounded place passed to a bounded `mut` parameter is an error too, because the
callee could read a value outside its own bounds where the narrowing of the read was
left out. That covers an aggregate with a bounded part: a struct, a bitmap or an
array. Today `void bump(mut u8 x) { x <- 200; }` called as `bump(level)` compiles,
and it would write 200 into a `clamp(0, 100)` place.

### Rule 2: compile time first

What can be caught at compile time is an error, never a clamp or a wrap (owner ruling
on #1618, above). The bounds are the target's range, so every rule above that judges
a value against its target's range judges it against `low..high`:

- A value known at compile time stored into a bounded place lies inside the bounds, or
  the write is an error. `clamp(0, 100) u8 p <- 150;` is rejected, and so are
  `p <- LIMIT` with `u8 LIMIT <- 150`, a fill `[150*]` into a bounded array,
  `setDuty(150)` and `return 150;` from a bounded result.
- A literal operand of `+`, `-` or `*` must fit the target's type, which is E0868
  today. When the other operand of `+` or `-` is the bounded place itself
  (`p +<- k`, `p <- p + k`, `p <- p - k`), the literal's size, `|k|`, must also be
  below the bounds' span, `high - low + 1`. Such a step is, on its own, more than
  the place can hold: no two of its values differ by that much. `p +<- 200` and
  `p -<- -200` on `clamp(0, 100)` are rejected, and `p +<- 10` compiles and clamps at
  run time. The second condition does not apply to `*`, or to an operand that is not
  the place: `clamp(-40, 125) i16 c <- kelvin - 273` and
  `clamp(100, 200) u8 p <- reading + 150` are accepted (derived answer 1).
- A cast of a constant is a constant: `(clamp(0, 100) u8)150` is rejected.
- A constant written out is judged whatever its value. A fill `[0*]` into a
  `wrap(10, 20) u8` array is rejected, because the program wrote 0.

**A bounded place is defined by an initializer, or by a write.** A place with an
initializer starts at it and can be read at once. A place without one has its
storage start at `low` when its bounds exclude 0, and at 0 otherwise, and it must be
written before it is read. That holds for bounds that include 0, such as
`clamp(0, 19)`, as well as bounds that exclude it (derived answer 11), and for a
local, a global and a scope variable alike, which goes further than ADR-015's define-before-use, checked today for a
local only. A read before a write is E0381, and its help suggests an initializer.

```cnx
mut wrap(10, 20) u8 circle;              // a global, no initializer: storage holds 10
mut wrap(10, 20) u8 ring <- 12;          // defined: can be read at once
void tick() {
    u8 now <- circle;                    // ERROR E0381: circle is not written first
    u8 next <- ring;                     // OK: 12
    circle <- next;
}
```

```c
uint8_t circle = 10U;
uint8_t ring = 12U;
```

The check is conservative: a read is accepted only where cnx can show that a write
comes first on every path to it. A global read in one function and written in
another cannot be shown that way, so in practice it needs an initializer.

**A struct initializer that leaves out a bounded field** leaves that field
undefined, and its storage holds `low`, which the C initializer writes. A field
without bounds that is left out reads 0, as today. Reading the whole struct reads
every field, so copying it or passing it by value while a bounded field is undefined
is E0381 too (derived answers 10 and 12):

```cnx
struct Slot { clamp(1, 8) u8 width; u8 tag; }
void keep(Slot s) { }
void use() {
    Slot slot <- {tag: 3};
    u8 t <- slot.tag;                    // OK: 3
    u8 w <- slot.width;                  // ERROR E0381: width is not written first
    keep(slot);                          // ERROR E0381: passing slot reads width
}
```

```c
const Slot slot = { .width = 1U, .tag = 3U };   /* width holds low, not C's 0 */
```

A bitmap variable is the same, field by field, and a bitmap field takes an
initializer of its own (ADR-034's proposal).

### Rule 3: values known only at run time

A value known only at run time is narrowed into `low..high` when it is stored.

- **`clamp(low, high)`** gives the bound nearest to a value outside the bounds. With
  `clamp(0, 100)`, a run-time 150 stores 100.
- **`wrap(low, high)`** wraps by the span, `high - low + 1`. With `wrap(10, 20)`,
  one past 20 is 10 and one before 10 is 20. A run-time 25 stores 14, and a run-time
  0 stores 11.

```cnx
mut wrap(10, 20) u8 circle <- 20;
void step(u8 reading) {
    circle +<- 1;           // the literal 1: 10
    circle -<- 1;           // the literal 1: 20
    circle <- reading;      // a plain u8 reading of 25 stores 14
}
```

**An operation follows its operands' modifiers, and a bounded operand's modifier is
its bounds.** An operation happens at its operands' width (above, "An operation
happens at the operands' width"), and the compound form and the expression form are
the same operation (above, "These are equivalent"). Which modifier governs it is
the existing rule, "A mix saturates", and a literal carries no modifier. Derived from
that rule, the tech lead's table (derived answer 2):

| The modifiers of the operands that carry one | The operation's result                    |
| -------------------------------------------- | ----------------------------------------- |
| All the same bounded `wrap(low, high)`       | The exact value, wrapped into `low..high` |
| All the same bounded `clamp(low, high)`      | The exact value, clamped into `low..high` |
| All a bare `wrap`                            | Wrapped at the type's limits, as today    |
| Anything else                                | Saturated at the type's limits, as today  |

"Anything else" is a bare `clamp`, a mix, operands with different bounds, and a
bounded operand beside a bare one, which a plain variable is. The store then narrows
the result into the place's own bounds. So `x +<- k` and `x <- x + k` agree, because
both follow the mix rule, and adding bounds to a place never changes a result that
lies inside them:

- `wrap(0, 9) digit` at 0, `digit -<- 1` with the literal 1: the exact -1, wrapped
  into 0..9, is 9.
- The same `digit` at 0, `digit -<- k` with a plain `u8 k` of 1: a mix, so it
  saturates at `u8` to 0, and 0 is stored. A bare `wrap` does the same today, for
  the reason #231 records.
- `wrap(10, 20) circle` at 20, `circle +<- k` with a plain `u8 k` of 250: a mix, so
  it saturates at `u8` to 255, and 255 wrapped into 10..20 is 13. A literal 250 is
  rejected by rule 2, because it is a step larger than the span.
- `clamp(0, 1000) u16 w <- a + b`, with plain `u8` operands of 250: the operands
  are `u8`, so the sum saturates at 255, and 255 is stored, the same as for a
  `clamp u16 w` without bounds.

Today the compound form follows the target's modifier instead: `wrap u8 x` at 250,
`x +<- k` with a plain `k` of 10 gives 4, where `x <- x + k` gives 255. That is a
bug against "These are equivalent", #2621, and this rule does not depend on it.

**Reducing into the bounds.** `wrap` gives `low + ((v - low) mod span)`, where `v`
is the exact value, `span` is `high - low + 1`, and the modulo is never negative.
`clamp` gives the bound nearest to `v`. The stored value is that mathematical result.
The C computes it in a type wide enough for the exact value and the span, which is
only the means:

| Operands          | `+` and `-`          | `*`                  |
| ----------------- | -------------------- | -------------------- |
| 8 bits            | `int32_t`            | `int32_t`            |
| 16 bits           | `int32_t`            | `int64_t`            |
| 32 bits, signed   | `int64_t`            | `int64_t`            |
| 32 bits, unsigned | `int64_t`            | `uint64_t`           |
| 64 bits           | the implementation's | the implementation's |

A 64-bit operand has no wider standard C type, so the implementation chooses the
method there, such as reducing modulo the span before subtracting `low`, and
fixtures at the type's limits pin the result.

Wrapping at the place's own type first is wrong at the type's limits. With
`wrap(0, 9)` at 0, `-<- 1` would wrap to 255 at `u8` and then to 5, where the exact
-1 gives 9. With `wrap(250, 255)` at 255, `+<- 1` would wrap to 0 and then to 252,
where the exact 256 gives 250. Span arithmetic in the place's own type is wrong too:
for `wrap(-128, 126) i8`, the span 255 does not fit an `i8`.

**`--debug`** panics wherever an unbounded `clamp` or `wrap` panics, on an arithmetic
overflow. It also panics at every store that a bound narrows, as in
`percentage <- reading` with a run-time 150, and at an argument narrowed on entry.
`--debug` exists to surface the clamps and wraps that a release build hides.

**Each operand is evaluated once.** A narrowing helper is a function, `static inline`,
never a macro, so that a value passed to it is read once. A compound assignment
reads its target once into a temporary and writes it once. The generated C, with
illustrative helper names:

```c
static inline uint8_t cnx_clamp_bounds_u8(uint8_t value, uint8_t low, uint8_t high) {
    uint8_t result = value;
    if (result < low) { result = low; }
    if (result > high) { result = high; }
    return result;
}
static inline int32_t cnx_clamp_bounds_i32(int32_t value, int32_t low, int32_t high) {
    int32_t result = value;
    if (result < low) { result = low; }
    if (result > high) { result = high; }
    return result;
}
static inline int32_t cnx_wrap_bounds_i32(int32_t value, int32_t low, int32_t high) {
    int32_t span = (high - low) + 1;
    int32_t offset = (value - low) % span;
    if (offset < 0) { offset += span; }
    return low + offset;
}
static inline int64_t cnx_wrap_bounds_i64(int64_t value, int64_t low, int64_t high) {
    int64_t span = (high - low) + 1;
    int64_t offset = (value - low) % span;
    if (offset < 0) { offset += span; }
    return low + offset;
}

// percentage <- reading;   (clamp(0, 100) u8, a plain u8 reading)
percentage = cnx_clamp_bounds_u8(reading, 0U, 100U);
// digit -<- 1;             (wrap(0, 9) u8, the literal 1: the exact value, wrapped)
digit = (uint8_t)cnx_wrap_bounds_i32((int32_t)digit - 1, 0, 9);
// circle +<- k;            (wrap(10, 20) u8, a plain u8 k: a mix saturates, then the store wraps)
circle = (uint8_t)cnx_wrap_bounds_i32((int32_t)cnx_clamp_add_u8(circle, k), 10, 20);
```

### Rule 4: width is still judged by type

The bounds narrow the range inside the type. They never let a value into a narrower
type. With `mut clamp(0, 100) u8 p` and a `u32 big`, `p <- big` is still E0869
(ADR-024), and `p <- big[0, 8]` is the fix. With `clamp(0, 100) u16 wide`,
`u8 small <- wide` is E0869 too, although every value `wide` can hold fits a `u8`.
`wide[0, 8]` is still required. ADR-072 ruling 17 ("a typed value is judged by its
type") is unchanged. The owner's reason for keeping this rule: relaxing it _"would
not pass the cnx way, misra compliance, or memory safety"_.

### Rule 5: declaration errors

A bounded modifier is checked where it is written:

1. `low` is not above `high`. `clamp(10, 5) u8` is an error.
2. Each bound fits the type. `clamp(0, 300) u8` is an error, and so is
   `clamp(0, 20) MODE[4]` on a 4-bit bitmap field.
3. The bounds are not the type's own limits. `clamp(0, 255) u8` is `clamp u8` written
   a second way, and cnx has one way to write each thing.
4. The bounds are integers, and only on an integer type. A bool, an enum, a struct
   and a string take no bounds. Floating-point bounds are out of scope, and are
   #2603.
5. Each bound is a value fixed at compile time, as this ADR defines one: a literal, a
   name without `mut`, or arithmetic over them. `clamp(0, COUNT - 1)` is accepted, and
   a bound that reads a `mut` name is an error.

### Prior art

- **Ada:** `subtype Percent is Integer range 0 .. 100;` rejects an out-of-range
  constant at compile time. It raises `Constraint_Error` at run time and does not
  clamp. A modular type (`type Digit is mod 10;`) wraps, but always from 0.
- **Rust:** `Ord::clamp(lo, hi)` and the `Saturating`/`Wrapping` wrappers act at a
  type's own limits. No type carries a narrower range. svd2rust checks a register
  field's `writeConstraint` with a run-time `assert!` (ADR-034's proposal).
- **Zig:** saturating operators (`+|`, `-|`) at the type's limits, and
  `std.math.clamp` for arbitrary bounds as a function call. Ranged integers are an
  open proposal (ziglang/zig#3806).
- **MATLAB fixed-point:** saturation is a property of the numeric type, the model
  this ADR's "Why Clamp is the Default" already cites.

### Diagnostics this would add

The codes are assigned when the owner accepts the proposal, in `docs/error-codes.md`
and this ADR's table, in the same change.

| Code                   | Reported when                                                                                                                                                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E0xxx (to be assigned) | A bounded modifier's bounds are invalid: `low` above `high`, a bound that does not fit the type or field, or bounds equal to its own limits. The message names the cause, as E0946's does                                                                                 |
| E0xxx (to be assigned) | A bounded modifier stands where bounds cannot apply: a type that is not an integer (floating point is #2603), a bitmap field ADR-034's proposal excludes, or a bound not fixed at compile time. It also reports an initializer on a `Reserved` field (ADR-034's proposal) |
| E0xxx (to be assigned) | A place and the `mut` parameter or non-`const` C pointer it is passed to do not have the same bounds, in either direction, an aggregate's bounded parts included (rule 1)                                                                                                 |

A constant outside the bounds gets no new code. A literal is E0868, a folded value
E0910, and a value on a bitmap field E0881. Each code reports a constant against its
target's range today, and the bounds become that range. A bounded place read before
it is written is E0381, extended from a local to a global and a scope variable.

**Matrix.** The declaration codes fire where a bounded modifier is written. As
contexts, those are a global variable, a scope member, a function, a scope method and
a `for` header, same file and imported, the cells E0910 declares. A struct field, a
parameter, a register member and a cast are reached from those contexts. The
by-address code fires at a call, a statement or an initializer. E0381's matrix gains
the global variable and scope member reads. The write-side codes keep their own
matrices.

### Fixtures the implementation will need

Each error fixture fails when its check is reverted, and each has a neighbor that must
stay silent:

| Fixture                          | Shows                                                                                                                                                                                                 |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The reproduction, constant       | `percentage <- 150` is a compile error                                                                                                                                                                |
| The reproduction, run time       | An execution test stores 100 for 150, and 100 for 100 (the negative control)                                                                                                                          |
| `wrap(10, 20)` steps             | An execution test: 20 + the literal 1 is 10, 10 - the literal 1 is 20, a plain run-time 25 stored is 14, and 20 plus a plain run-time 250 is 13                                                       |
| A mix                            | Execution tests: `wrap(0, 9)` at 0 `-<- k` with a plain `k` of 1 stores 0, and `x +<- k` and `x <- x + k` on a bare `wrap u8` at 250 with a plain `k` of 10 both give 255 (#2621)                     |
| Operands narrower than the place | An execution test: `clamp(0, 1000) u16 w <- a + b` with plain `u8` operands of 250 is 255, beside a `clamp u16` place, also 255                                                                       |
| `wrap` at the type's limits      | Execution tests: `wrap(0, 9)` at 0 `-<- 1` is 9, `wrap(250, 255)` at 255 `+<- 1` is 250, `wrap(0, 254) u8` and `wrap(1, 255) u8` at each end                                                          |
| A product                        | Execution tests: `wrap(0, 999) u16` at 301 `*<- 300` is 300, a `u16` product past `INT32_MAX` reduces correctly, and `wrap(1, 4000000000) u32` at 3000000000 `*<- 2` is 2000000000 through `uint64_t` |
| 64-bit operands                  | Execution tests: `wrap(-10, 10) i64` at 10 `+<- 1` is -10, `wrap(0, 999) u64` at 999 `+<- 1` is 0, and `wrap(0, 10000000000000000000) u64` at its high `*<- 2` is 9999999999999999999                 |
| Signed span                      | An execution test: `wrap(-128, 126) i8` at 126 `+<- 1` is -128, and at -128 `-<- 1` is 126                                                                                                            |
| Literal operands                 | `p +<- 200` and `p -<- -200` rejected, `p +<- 100` accepted, on `clamp(0, 100)`. `kelvin - 273` into `clamp(-40, 125) i16` and `reading + 150` into `clamp(100, 200) u8` accepted                     |
| Each declaration error           | `clamp(10, 5)`, `clamp(0, 300) u8`, `clamp(0, 255) u8`, and `clamp(0.0, 1.0) f32`                                                                                                                     |
| Defined before read              | A global `wrap(10, 20) u8 circle;` read before a write rejected with the initializer hint, and `<- 12` accepted. The C output stores 10                                                               |
| A struct left partly out         | Reading an omitted bounded field is E0381, and an omitted unbounded field reads 0. The C initializer holds `low`. Passing or copying the struct is E0381                                              |
| Each place of rule 1             | A variable, a struct field, an array element, a parameter, a function's result and a cast, in C and in C++ output                                                                                     |
| A register member                | `wrap` and `clamp(…)` on a register member, with #2608, and a read of one narrowed once                                                                                                               |
| A `volatile` place               | A read of a `volatile` bounded variable narrowed, and the same variable without `volatile` read with no narrowing                                                                                     |
| A parameter                      | `setDuty(150)` rejected at the call, and an execution test gives `percent` 100 for a run-time 150                                                                                                     |
| A return                         | `return 150;` rejected, and an execution test returns 100 for a run-time 150                                                                                                                          |
| By address                       | `bump(level)` rejected for a `mut u8` parameter, accepted for a `mut clamp(0, 100) u8` one, `step(raw)` with an unbounded `raw` rejected, and a struct with a bounded field rejected likewise         |
| Evaluate once                    | A call counter shows each operand evaluated once, for a compound assignment and for a narrowed read                                                                                                   |
| A named bound                    | `clamp(0, COUNT - 1)` accepted, and a bound reading a `mut` name rejected                                                                                                                             |
| Width                            | `p <- big` with a `u32 big` and `u8 small <- wide` with a bounded `u16 wide` stay E0869, and `p <- big[0, 8]` clamps                                                                                  |
| `--debug`                        | A bounded store, a narrowed argument, a narrowed register read and a bounded wrap each panic                                                                                                          |
| Contexts                         | The declaration codes from a scope member and through one and two includes                                                                                                                            |

### Owner's rulings (#2602)

The owner gave each ruling on 2026-12-04, and asked that each carry an example
([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7425677852)):

1. **A read outside the bounds is clamped or wrapped by the place's own modifier**
   (rule 1,
   [comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7425677852)).
   This replaces the earlier rule, which gave a field's default or 0.

   ```cnx
   bitmap8 Timing { clamp(1, 15) SETUP[4], wrap(1, 15) HOLD[4] }
   register Bus { 0x00 rw Timing T, }
   Bus BUS(0x40000000);
   void main() {
       u8 setup <- BUS.T.SETUP;   // hardware left 0: reads as 1
       u8 hold <- BUS.T.HOLD;     // hardware left 0: reads as 15
   }
   ```

2. **A bound is any compile-time constant** (rule 5,
   [comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7413681425)).

   ```cnx
   u8 COUNT <- 20;
   mut clamp(0, COUNT - 1) u8 channel <- 0;   // OK
   mut u8 limit <- 9;
   mut clamp(0, limit) u8 index <- 0;         // ERROR: limit is mut
   ```

3. **A bare `clamp` or `wrap` on a bitmap field uses its own limits, and a field with
   no modifier is `clamp`**, as a variable is (ADR-034's proposal,
   [answer 3](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7413681425),
   [comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7416693250)).

   ```cnx
   bitmap8 Counters { wrap SEQ[4], LEVEL[4] }
   mut Counters c <- 0xFF;
   void main() {
       c.SEQ +<- 1;     // wraps: 15 to 0
       c.LEVEL +<- 1;   // clamps: 15 stays 15
   }
   ```

4. **Parameters take bounded `clamp` and `wrap`** (rule 1,
   [comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7413681425)).

   ```cnx
   void setDuty(clamp(0, 100) u8 percent) { }
   void control(u8 reading) {
       setDuty(150);       // ERROR: 150 is outside 0 to 100
       setDuty(reading);   // a run-time 150 arrives as 100
   }
   ```

5. **Floating-point bounds are out of scope**: #2603, which joins epic #2585 only if
   svd2cnx (#2582) needs it
   ([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7413681425)).

   ```cnx
   clamp(0.0, 1.0) f32 gain <- 0.5;   // ERROR: bounds on a type that is not an integer
   ```

6. **Everything takes `clamp` and `wrap`**, register members included (the form,
   #2608, [comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7416693250)).

   ```cnx
   register Tim { 0x24 rw wrap u32 CNT, }
   Tim TIM2(0x40000000);
   void main() {
       TIM2.CNT +<- 1;   // wraps at 2^32, as declared; with no modifier it would clamp
   }
   ```

7. **Width is judged by type**, and ADR-072 ruling 17 is unchanged (rule 4,
   [comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7416766586)).

   ```cnx
   clamp(0, 100) u16 wide <- 50;
   u8 small <- wide;          // ERROR E0869: a u16 into a u8, bounds or not
   u8 fits <- wide[0, 8];     // OK
   ```

8. **The storage of a place whose bounds exclude 0 starts at `low`** (rule 2,
   [comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7425677852)).
   This replaces the earlier answer that such a place must be given an initial value.

   ```cnx
   mut wrap(10, 20) u8 circle;   // a global: its storage starts at 10
   ```

   ```c
   uint8_t circle = 10U;
   ```

9. **A bounded place with no initializer must be written before it is read**,
   wherever it is declared, and an initializer defines it (rule 2,
   [comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7425846266),
   [comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7431458245)).
   The owner chose this knowing it needs analysis across functions that ADR-015 does
   not do today.

   ```cnx
   mut wrap(10, 20) u8 circle;
   void tick() {
       u8 now <- circle;   // ERROR E0381: not written before it is read
   }
   ```

### Derived answers

These answers are not owner rulings, and are accepted when this ADR is approved.
Answers 1 to 5 are derived from the cnx way and this ADR's existing rules, and are
recorded with their basis on #2602
([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7417802614)).
The owner raised no objection to them. Answers 6 to 12 are the tech lead's, from the
reviews of this proposal at `6020aa1b9` and `1154f2ef2` and the owner's rulings. The
tech lead revised answers 1, 2 and 4 in those reviews, and each says how.

1. **A literal step must be below the bounds' span** (rule 2), where the other
   operand of `+` or `-` is the place itself, judged on the literal's size. The
   tech lead narrowed the recorded answer in the review at `1154f2ef2`, because it
   rejected `kelvin - 273` into `clamp(-40, 125)`, where 273 is not a step of the
   place.

   ```cnx
   mut clamp(0, 100) u8 p <- 50;
   void main(i16 kelvin, u8 reading) {
       p +<- 200;                               // ERROR: 200 is more than p can hold
       p +<- 10;                                // OK: clamps at run time
       clamp(-40, 125) i16 c <- kelvin - 273;   // OK: 273 is not a step of c
       clamp(100, 200) u8 q <- reading + 150;   // OK
   }
   ```

2. **A bounded operand's modifier is its bounds, and the mix rule decides the
   rest** (rule 3). The table in rule 3 is the tech lead's, derived from "A mix
   saturates", and literals carry no modifier. `x +<- k` and `x <- x + k` agree
   because both follow that rule (above, "These are equivalent"). The recorded answer
   narrowed the value the operation produced at the operands' width. The review at
   `6020aa1b9` replaced it with the exact result of the outermost operation, and the
   review at `1154f2ef2` replaced that, because adding bounds then changed a result
   inside them. The tech lead's earlier answer, that the two forms agree by the
   target's modifier, is withdrawn: today's compound handler does that, and it is
   #2621.

   ```cnx
   mut wrap(0, 9) u8 digit <- 0;
   mut wrap(10, 20) u8 circle <- 20;
   void add(u8 k, u8 a, u8 b) {
       digit -<- 1;                          // the literal 1: the exact -1 gives 9
       circle +<- k;                         // a plain k of 250: saturates to 255, stores 13
       clamp(0, 1000) u16 w <- a + b;        // plain a and b of 250: 255, as without bounds
   }
   ```

3. **A bounded result is narrowed at `return`** (rule 1).

   ```cnx
   clamp(0, 100) u8 percentOf(u8 raw) {
       return raw;      // a run-time 150 returns 100
   }
   clamp(0, 100) u8 tooMuch() { return 150; }   // ERROR: 150 is outside 0 to 100
   ```

4. **A `mut` parameter or non-`const` C pointer and its argument must have the same
   bounds, or both have none, in both directions** (rule 1). The tech lead closed the
   unbounded-to-bounded direction in the review at `1154f2ef2`.

   ```cnx
   void bump(mut u8 x) { x <- 200; }
   void step(mut clamp(0, 100) u8 x) { u8 seen <- x; x +<- 1; }
   mut clamp(0, 100) u8 level <- 0;
   mut u8 raw <- 200;
   void main() {
       bump(level);    // ERROR: bump could write 200 into level
       step(level);    // OK: the same bounds
       step(raw);      // ERROR: step could read 200 in a clamp(0, 100) place
   }
   ```

5. **`--debug` panics at a store a bound narrows** (rule 3).

   ```cnx
   void set(u8 reading) {
       percentage <- reading;   // a run-time 150: stores 100, and panics under --debug
   }
   ```

6. **Which reads narrow** (rule 1). A read of a bounded place is always inside its
   bounds. The narrowing code is emitted where something outside cnx can write the
   place, a register member or a `volatile` place, and may be left out where every
   write goes through cnx. `--debug` panics on a read that had to be narrowed, for
   any register member or `volatile` place. The
   basis is the owner's ruling that _"a read outside the bounds should either wrap or
   clamp just like it would on a bare variable"_.

   ```cnx
   register Adc { 0x40 ro clamp(0, 4095) u16 DR, }
   Adc ADC1(0x40022000);
   volatile mut clamp(0, 100) u8 duty <- 0;   // also written by an interrupt
   void main() {
       u16 sample <- ADC1.DR;   // narrowed once: a stray 4100 reads 4095
       u8 now <- duty;          // narrowed: a volatile place is read like a register
   }
   ```

7. **The defined-before-read check is conservative** (rule 2). A read is accepted
   only where cnx can show a write comes first on every path, so a global read across
   functions needs an initializer, and the error's help suggests one. The basis is
   the cnx way: _"a rule with a hole is more dangerous than no rule"_.

   ```cnx
   mut clamp(1, 8) u8 width;
   void init() { width <- 4; }
   void draw() {
       u8 w <- width;   // ERROR E0381: init() may not have run; give width an initializer
   }
   ```

8. **Each operand is evaluated once, and the helpers are functions** (rule 3). A
   compound assignment reads its target once and writes it once, and a helper is
   `static inline`, never a macro, so an operand with a side effect runs once.

   ```cnx
   register Tim { 0x24 rw wrap(0, 999) u32 CNT, }
   Tim TIM2(0x40000000);
   void main() {
       TIM2.CNT +<- 1;   // one read of CNT, one write
   }
   ```

   ```c
   {
       uint32_t cnx_count = TIM2__CNT;
       TIM2__CNT = (uint32_t)cnx_wrap_bounds_i64((int64_t)cnx_wrap_bounds_i64((int64_t)cnx_count, 0, 999) + 1, 0, 999);
   }
   ```

9. **The by-address rule covers aggregates** (rule 1): a struct, a bitmap or an array
   with a bounded part, passed where the parameter's type does not carry the same
   bounds.

   ```cnx
   void fill(mut u8[4] raw) { raw[0] <- 10; }
   mut wrap(0, 9) u8[4] digits <- [0*];
   void main() {
       fill(digits);   // ERROR: fill could write 10 into a digit
   }
   ```

10. **A struct initializer that leaves out a bounded field leaves it undefined**
    (rule 2), so reading it is E0381, while a left-out field without bounds reads 0.
    The difference is intended, and holds for any bounds, `clamp(0, 8)` included
    (answer 11). Its storage holds `low`, by ruling 8, so the C initializer writes
    `low`, not C's implicit 0.

    ```cnx
    struct Slot { clamp(1, 8) u8 width; u8 tag; }
    void use() {
        Slot slot <- {tag: 3};
        u8 w <- slot.width;   // ERROR E0381
    }
    ```

    ```c
    const Slot slot = { .width = 1U, .tag = 3U };
    ```

11. **Must-set covers every bounded place with no initializer, bounds that include 0
    included** (rule 2). This follows the owner's words for a field without an
    initializer, that it _"MUST be set explicitly before it can be read"_
    ([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7425846266)),
    which name no exception. The basis is rule 2: if bounds that include 0 were
    exempt, whether a read is legal would turn on whether 0 happens to lie inside the
    bounds. It is open to the owner's correction.

    ```cnx
    mut clamp(0, 19) u8 channel;
    void report() {
        u8 c <- channel;   // ERROR E0381: not written before it is read, though 0 is in bounds
    }
    ```

12. **Reading a whole aggregate reads every part** (rule 2), so copying a struct or a
    bitmap, or passing it by value, while one of its bounded parts is undefined is
    E0381.

    ```cnx
    struct Slot { clamp(1, 8) u8 width; u8 tag; }
    void keep(Slot s) { }
    void use() {
        Slot slot <- {tag: 3};
        keep(slot);           // ERROR E0381: width is not written first
        Slot copy <- slot;    // ERROR E0381
    }
    ```

---

## Diagnostics

| Code  | Reported when                                                                                                                                                                                                                                                                                                                     | Asserted by                                                                                                                                                                                                                 |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E0909 | A file-scope or scope variable's initializer has no value at compile time, such as a read of a `mut` variable or a function call, or is arithmetic over a header macro cnx cannot read, so it cannot check that the arithmetic does not clamp or wrap. This applies in C++ output as in C (#1735, "Values fixed at compile time") | `tests/bugs/issue-1735-static-initializer-arithmetic/static-not-constant.test.cnx`                                                                                                                                          |
| E0910 | A value known at compile time -- an array's size, an enum member's value, a file-scope or scope variable's initializer (#1735), or a value at any position a value lands (#1618) -- is arithmetic that would clamp or wrap at its operands' width, or a cast of a value its type does not hold ("Values fixed at compile time")   | `tests/bugs/issue-1175-constant-dimensions/overflow-dimension.test.cnx`, `tests/bugs/issue-1669-enum-member-values/value-overflow.test.cnx`, `tests/bugs/issue-1735-static-initializer-arithmetic/static-overflow.test.cnx` |
| E0912 | A decimal integer literal has a leading zero: there is no octal literal ("Integer Literals")                                                                                                                                                                                                                                      | `tests/bugs/issue-1728-leading-zero/leading-zero.test.cnx`                                                                                                                                                                  |

## Scope-Context Matrix

<!-- MATRIX-SEVERITY -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | warn     |
| top-level function | same file               | error    |
| scope member       | same file               | warn     |
| scope method       | same file               | error    |
| global variable    | imported direct         | warn     |
| top-level function | imported direct         | error    |
| scope member       | imported direct         | warn     |
| scope method       | imported direct         | warn     |
| global variable    | imported transitive     | warn     |
| top-level function | imported transitive     | warn     |
| scope member       | imported transitive     | warn     |
| scope method       | imported transitive     | warn     |
| global variable    | exercised from one away | warn     |
| top-level function | exercised from one away | warn     |
| scope member       | exercised from one away | warn     |
| scope method       | exercised from one away | warn     |
| global variable    | exercised through chain | warn     |
| top-level function | exercised through chain | warn     |
| scope member       | exercised through chain | warn     |
| scope method       | exercised through chain | warn     |

<!-- MATRIX-SEVERITY code: E0909 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | error    |
| top-level function | same file               | off      |
| scope member       | same file               | error    |
| scope method       | same file               | off      |
| for header         | same file               | off      |
| global variable    | imported direct         | error    |
| top-level function | imported direct         | off      |
| scope member       | imported direct         | error    |
| scope method       | imported direct         | off      |
| for header         | imported direct         | off      |
| global variable    | imported transitive     | error    |
| top-level function | imported transitive     | off      |
| scope member       | imported transitive     | error    |
| scope method       | imported transitive     | off      |
| for header         | imported transitive     | off      |
| global variable    | exercised from one away | warn     |
| top-level function | exercised from one away | off      |
| scope member       | exercised from one away | warn     |
| scope method       | exercised from one away | off      |
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | warn     |
| top-level function | exercised through chain | off      |
| scope member       | exercised through chain | warn     |
| scope method       | exercised through chain | off      |
| for header         | exercised through chain | off      |

off: E0909 fires only on a file-scope or scope variable's initializer; a function or method body, and a `for` header, declare variables that have no static storage, so reading a `mut` variable or calling a function there is accepted.

<!-- MATRIX-SEVERITY code: E0910 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | error    |
| top-level function | same file               | error    |
| scope member       | same file               | error    |
| scope method       | same file               | error    |
| for header         | same file               | error    |
| global variable    | imported direct         | error    |
| top-level function | imported direct         | error    |
| scope member       | imported direct         | error    |
| scope method       | imported direct         | error    |
| for header         | imported direct         | error    |
| global variable    | imported transitive     | error    |
| top-level function | imported transitive     | error    |
| scope member       | imported transitive     | error    |
| scope method       | imported transitive     | error    |
| for header         | imported transitive     | error    |
| global variable    | exercised from one away | warn     |
| top-level function | exercised from one away | warn     |
| scope member       | exercised from one away | warn     |
| scope method       | exercised from one away | warn     |
| for header         | exercised from one away | warn     |
| global variable    | exercised through chain | warn     |
| top-level function | exercised through chain | warn     |
| scope member       | exercised through chain | warn     |
| scope method       | exercised through chain | warn     |
| for header         | exercised through chain | warn     |

A `for` header is a value position like any other (#1618): `for (mut u16 i <- BASE + BASE; ...)` overflows at compile time, so it is E0910, not a clamp. An array declared there is still E0917 (ADR-036).

<!-- MATRIX-SEVERITY code: E0912 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | error    |
| top-level function | same file               | error    |
| scope member       | same file               | error    |
| scope method       | same file               | error    |
| for header         | same file               | error    |
| global variable    | imported direct         | off      |
| top-level function | imported direct         | off      |
| scope member       | imported direct         | off      |
| scope method       | imported direct         | off      |
| for header         | imported direct         | off      |
| global variable    | imported transitive     | off      |
| top-level function | imported transitive     | off      |
| scope member       | imported transitive     | off      |
| scope method       | imported transitive     | off      |
| for header         | imported transitive     | off      |
| global variable    | exercised from one away | warn     |
| top-level function | exercised from one away | warn     |
| scope member       | exercised from one away | warn     |
| scope method       | exercised from one away | warn     |
| for header         | exercised from one away | warn     |
| global variable    | exercised through chain | warn     |
| top-level function | exercised through chain | warn     |
| scope member       | exercised through chain | warn     |
| scope method       | exercised through chain | warn     |
| for header         | exercised through chain | warn     |

#1402: the imported columns measure the include hops to the declaration a diagnostic or provenance site is about. E0912 rejects a leading-zero literal as written, so it cannot occupy one; its cross-file case is the provider side.

E0912 is about how a literal is spelled, so it fires wherever a literal can be written, a `for` header included; that row is declared here although the ADR-wide table has none.

Until #1303 this ADR declared no matrix at all, which per
[`README.md`](README.md) reads as a claim that clamp and wrap cannot occur
anywhere — and the defect #1303 fixed was precisely a cell nothing was watching:
the declared behavior was dropped the moment a symbol crossed a file boundary.

**No cell is `off`.** All four contexts are reachable: the rule fires in a
file-scope initializer as readily as in a function body, so `global variable`
is uncovered rather than impossible. There it fires as a rejection, not a
helper call (#1735): a file-scope or scope variable's initializer is a value
fixed at compile time, so `u8 sum <- base + 10` with `base` at 250 is E0910,
and one that fits is written as its folded value. It used to emit
`cnx_clamp_add_u8`, a call C does not take in a static initializer (C11
6.7.9p4). Declaring `off` anywhere here would be the quiet-report claim this
project treats as dishonest.

Three cells are occupied and `error`. The other nine are **untested**, not
unreachable, and #1410 tracks closing them. Two things are worth recording for
whoever picks that up:

- Occupancy needs the rule to _fire_, not merely to be declared. A fixture full
  of `clamp u8` declarations with no arithmetic occupies nothing, which is why
  `primitives/clamp-declaration.test.cnx` is deliberately not tagged.
- The two forms reach different decisions and both record: `a <- a + b` through
  `tryClampOperands`, `a +<- b` through the compound handler. A fixture written
  in one form does not cover the other, and the axes cannot see the difference —
  they derive the same cell.

## References

### Type Systems

- [C99 stdint.h specification](https://en.cppreference.com/w/c/types/integer)
- [Rust primitive types](https://doc.rust-lang.org/book/ch03-02-data-types.html)
- [Zig primitive types](https://ziglang.org/documentation/master/#Primitive-Types)
- [MISRA C: Type rules](https://www.misra.org.uk/)

### Integer Overflow

- [Wikipedia: Integer Overflow](https://en.wikipedia.org/wiki/Integer_overflow) - Ariane 5, Therac-25, Boeing 787 cases
- [CWE-190: Integer Overflow or Wraparound](https://cwe.mitre.org/data/definitions/190.html)
- [A Guide to Undefined Behavior in C](https://blog.regehr.org/archives/213)
- [Compilers Exploiting Signed Overflow](https://gist.github.com/rygorous/e0f055bfb74e3d5f0af20690759de5a7)

### Language Approaches

- [Rust: Overflow Behavior](https://www.slingacademy.com/article/exploring-rusts-overflow-behavior-wrapping-saturating-and-panicking/)
- [Zig: Integer Rules](https://zig.guide/language-basics/integer-rules/)
- [Swift: Integer Overflow](https://developer.apple.com/documentation/xcode/integer-overflow)
- [Ada/SPARK: Proof of Program Integrity](https://learn.adacore.com/courses/intro-to-spark/chapters/03_Proof_Of_Program_Integrity.html)
- [SPARK for the MISRA C Developer](https://learn.adacore.com/courses/SPARK_for_the_MISRA_C_Developer/chapters/07_undefined_behavior.html)

### Related ADRs

- ADR-007: Type-Aware Bit Indexing
- ADR-024: Type Casting
