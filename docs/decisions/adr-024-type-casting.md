# ADR-024: Type Casting

## Status

**Implemented**

## Context

Type casting in C is a major source of bugs and security vulnerabilities. CNX takes a strict approach: **widening is safe, narrowing is dangerous**.

### The Problem with C Casts

```c
uint32_t large = 1000;
uint8_t byte = (uint8_t)large;  // Silently truncates to 232!

int32_t signed_val = -5;
uint32_t unsigned_val = (uint32_t)signed_val;  // Becomes 4294967291!
```

These silent data losses cause real security vulnerabilities.

---

## Research: Casting Bugs and Vulnerabilities

### CWE Classifications

| CWE                                                        | Name                                       | Description                                           |
| ---------------------------------------------------------- | ------------------------------------------ | ----------------------------------------------------- |
| [CWE-681](https://cwe.mitre.org/data/definitions/681.html) | Incorrect Conversion between Numeric Types | Converting a value to a type that cannot represent it |
| [CWE-195](https://cwe.mitre.org/data/definitions/195.html) | Signed to Unsigned Conversion Error        | Negative values become large positive values          |
| [CWE-196](https://cwe.mitre.org/data/definitions/196.html) | Unsigned to Signed Conversion Error        | Large values become negative                          |

### Real-World Vulnerabilities

**CVE-2025-30646 (Juniper Networks):** A signed-to-unsigned conversion error in the Layer 2 Control Protocol daemon allowed unauthenticated attackers to crash and restart the l2cpd process via malformed LLDP packets.

**SSHD Casting Vulnerability:** Port was defined as signed int but `sin_port` was unsigned short. Negative values subverted error checks while still assigning privileged ports below 1024.

**Dell BIOS (DSA-2023-176):** Signed-to-unsigned conversion error could be exploited to compromise the system.

> "It is dangerous to rely on implicit casts between signed and unsigned numbers because the result can take on an unexpected value and violate assumptions made by the program."
> — [CWE-195](https://cwe.mitre.org/data/definitions/195.html)

### Buffer Overflow via Truncation

> "If a variable like `numHeaders` is defined as a signed int, it could be negative. If the incoming packet specifies a value such as -3, then the malloc calculation will generate a negative number. When converted to `size_t`, this produces a large value like 4294966996, potentially leading to a buffer overflow."
> — [InformIT: Type Conversion Vulnerabilities](https://www.informit.com/articles/article.aspx?p=686170&seqNum=6)

### MISRA C Guidelines

MISRA C has extensive rules about type conversions:

- **Rule 10.3**: "The value of an expression shall not be assigned to an object with a narrower essential type or of a different essential type category"
- **Rule 10.4**: "Both operands of an operator shall have the same essential type category"
- **Rule 10.5**: Avoid casting non-Boolean values to Boolean

> "ISO C may be considered to exhibit poor type safety as it permits a wide range of implicit type conversions to take place. These type conversions can compromise safety."
> — [SPARK for the MISRA C Developer](https://learn.adacore.com/courses/SPARK_for_the_MISRA_C_Developer/chapters/04_strong_typing.html)

---

## Decision

CNX eliminates dangerous casts by design:

1. **Widening conversions**: Implicit, and applied to each operand before any
   operator runs: an expression is evaluated at its destination's type (see
   _Order of operations_ below)
2. **Narrowing conversions**: **Compiler error** - use bit indexing instead
3. **Signed/unsigned conversions**: **Compiler error** - be explicit about intent

### Order of operations: the destination's type comes first

An expression is evaluated at the type of its **destination**, the typed place
its value lands in. The destination's type is fixed first. Each operand is then
checked against that type and converted to it, and only then do the operators
run, at that type.

```cnx
u16 sum(u8 a, u8 b) {
    return a + b; // (u16)a + (u16)b: sum(250, 250) is 500
}
```

Widening a value never loses data. Widening the result of an operation can: an
operation run at its operands' width has already lost whatever overflowed before
a wider type could hold it. Widening the operands instead of the result keeps
the claim true of every expression. It is also what MISRA C:2012 Rules 10.6 and
10.8 ask: no composite expression is assigned to a wider object or cast to a
wider type (_Generated C_, below).

#### Destinations

| Value                                                  | Destination                                                                                                                                   |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| a declaration's initializer, a `for` header's included | the declared type                                                                                                                             |
| an assignment, to a variable, an element or a field    | the type of what it writes                                                                                                                    |
| a compound assignment (`+<-` and the others)           | the target's type: `t +<- e` is `t <- t + e`                                                                                                  |
| a call argument                                        | the parameter's type                                                                                                                          |
| `return`                                               | the function's return type                                                                                                                    |
| an array element or struct field initializer           | the element's or the field's type                                                                                                             |
| either value arm of a ternary                          | the ternary's own destination                                                                                                                 |
| a register member write                                | the member's type ([ADR-072](adr-072-safe-hardware-abstraction.md))                                                                           |
| a bitmap field write, a register field's included      | an unsigned integer of the field's width, or a `bool` for one bit; a field typed by an enum takes its enum ([ADR-034](adr-034-bit-fields.md)) |
| a whole bitmap                                         | an unsigned integer of the bitmap's width, by [ADR-034's rule for a whole-bitmap operation](adr-034-bit-fields.md#usage)                      |
| a bit-range write, `x[start, n] <-`                    | an unsigned integer of `n` bits, or a `bool` for one bit ([ADR-007](adr-007-type-aware-bit-indexing.md))                                      |
| an array slice write, `buf[start, n] <-`               | exactly the slice's type, with no widening ([ADR-007](adr-007-type-aware-bit-indexing.md))                                                    |
| a cast, `(T)e`                                         | `T` (_Nesting_, below)                                                                                                                        |

A C type whose width the target sets, such as a header's `int`, `long`,
`size_t`, `int_fast16_t` or `intmax_t` parameter, has that width on the
program's target (_Where a conversion is checked_, below).

A whole bitmap's operand that is wider than the bitmap or signed follows
[ADR-034](adr-034-bit-fields.md#usage), not the operand rules below.

#### Each operand is checked at the type it is evaluated at

An operand, for this rule, is a leaf of the expression: a variable, a field, an
element, a call's result, a literal, a bit range or a cast. Each is converted to
the type its expression is evaluated at, and is checked at that conversion. The
code it gets depends on whether an operator stands over it.

**Under an operator**, which is a unary or binary operator, a compound
assignment, or a conditional with its value arms:

- An operand of the type's category and signedness, and no wider, is widened to
  it.
- A wider operand is narrowing, a compile error: E0869 for an integer, written
  with a bit range (_Narrowing Conversions_, below), and E0959 for a floating
  operand, written with a cast (_Floating Narrowing_, below).
- An operand of another category or signedness is E0810. With an `i8 s`,
  `u16 r <- s + s` is E0810: both operands are `i8`, and the addition runs at
  `u16`.
- A floating operand in an integer type is E0891, as a floating value alone is
  (_Float to Integer Casts_, below), unless an integer cast converts it
  (_Nesting_, below). Mixed by one operator with an integer operand, it is
  E0810.
- MISRA's exception for `+` with a character operand, and the exempt character
  and integer pair, keep their rules (_Operand Type Categories_, below).

**A lone value**, an operand with no operator over it, parenthesized or not, is
converted as _Where a conversion is checked_, below, says. With an `i8 s`,
`u16 r <- s` is E0869, and with a `u32 i`, `f32 r <- i` is E0945.

```cnx
void operands(u8 a, u8 b, u32 w, i8 s, u32 i, u32 j, f32 k, f64 d) {
    u16 wide <- a + b; // (u16)a + (u16)b
    u8 low <- a + w; // ERROR E0869: w is wider than u8
    f32 product <- k * d; // ERROR E0959: d is wider than f32
    u16 sum <- s + s; // ERROR E0810: s is signed, and the addition runs at u16
    u16 alone <- s; // ERROR E0869: a lone value of the other signedness
    f32 total <- i + j; // ERROR E0810: i and j are integers, and the addition runs at f32
    f32 converted <- (f32)i + (f32)j; // OK: each operand converted by a cast
    f32 single <- i; // ERROR E0945: a lone integer into a floating type
    u32 truncated <- k + 1.0; // ERROR E0891: a floating value into an integer
}
```

**An unsuffixed integer literal takes the type its expression is evaluated
at**, and its value must fit that type (E0868) beside the operators
[ADR-044's _Compile time first_](adr-044-primitive-types.md#compile-time-first-clamp-and-wrap-are-for-runtime-values-only)
lists. A suffixed literal is an operand of its suffix's type.

```cnx
u16 plusWide(u8 a) {
    return 300 + a; // plusWide(1) is 301
}

u8 plusNarrow(u8 a) {
    return 300 + a; // ERROR E0868: 300 does not fit u8
}
```

**An unsuffixed floating literal takes the floating type its expression is
evaluated at**, so `k * 0.1` with an `f32 k` multiplies at `f32`, and
`f32 t <- 22.3` holds the same `f32` that `t != 22.3` compares it with. In an
integer type it is a floating operand, as above. With no typed operand at all,
it is an `f64`, as C has it. A suffixed literal, `0.1f64`, is an operand of its
suffix's type.

```cnx
f32 tenth(f32 k) {
    return k * 0.1; // multiplied at f32: tenth(9.0) is 0.900000036
}
```

**A unary operator and a shift run at the type they are evaluated at too.**
`~a` in a `u16` complements 16 bits, and `-s` in an `i16` negates at `i16`. The
value a shift moves is an operand, so it is widened before it moves, and its
count is checked against that type's width (E0873). The count is not an operand
(_What is an operand of the operator_, below) and has no destination.

```cnx
void unary(u8 a, i8 s) {
    u16 inverted <- ~a; // ~(u16)a: a = 0xC8 gives 0xFF37
    i16 negated <- -s; // -(i16)s: s = -128 gives 128
    u16 high <- a << 8; // (u16)a << 8: a = 0xC8 gives 0xC800
    u8 lost <- a << 8; // ERROR E0873: 8 is not below u8's width
}
```

#### Bit ranges take the type they are evaluated at

A bit range read as an operand has no type of its own. It takes the type its
expression is evaluated at, and it may hold no more bits than that type (E0869,
which names the range's width). A range narrower than the type fills the type's
low bits, and every bit above it is zero:

- In an unsigned type, `b[0, 8]` in a `u8` is that byte, and `b[0, 1]` is bit 0
  with seven zero bits above it.
- In a signed type, the range's bits are the value's bits. A range as wide as
  the type includes its sign bit, so `i8 r <- b[0, 8]` is -1 when the byte is
  0xFF. A narrower range has a zero sign bit and is never negative.
- In a floating type, the range's bits are the value's IEEE-754 encoding, as a
  float bit write's are ([ADR-007](adr-007-type-aware-bit-indexing.md)). A
  narrower range fills the encoding's low bits.
- In a `bool`, a one-bit range is the bit, and a wider one is E0869.

A range is of the category it is evaluated at, so it never makes an operator's
operands two categories. A range whose width is a run-time value, bounded as
[ADR-007](adr-007-type-aware-bit-indexing.md#why-not-variable-indices-initially)
requires, is read at the widest width its bounds allow: with a
`clamp(1, 16) u8 n`, `u8 r <- b[0, n]` is E0869.

```cnx
void ranges(u32 b, u8 a, i8 s, i32 t, f32 k) {
    u16 wide <- b[0, 16] + a; // b[0, 16] + (u16)a
    u8 bytes <- b[0, 8] + b[8, 8]; // added at u8, clamped
    u8 bit <- b[0, 1] + a; // bit 0, seven zero bits above it
    i8 small <- b[0, 8] + s; // b's low byte read as an i8: 0xFF is -1
    i32 full <- t + b[0, 32]; // b's 32 bits read as an i32
    f32 scaled <- b[0, 32] * k; // b's bits as an f32: 0x40200000 is 2.5
    u8 tooWide <- b[0, 16]; // ERROR E0869: 16 bits into u8
    u8 tooWideSum <- b[0, 16] + a; // ERROR E0869: 16 bits into u8
    u32 mixed <- b[0, 8] + t; // ERROR E0810: t is signed, and the addition runs at u32
}
```

#### Bit-range writes

A bit-range write, `x[start, n] <-`, is a destination of `n` unsigned bits
([ADR-007](adr-007-type-aware-bit-indexing.md)). Its operators run at `n` bits,
so `clamp` saturates at the largest value `n` bits hold. A lone signed value is
a sign change, E0869, and a program that means a signed value's bits writes
them out. A signed operand under an operator is E0810, as at any unsigned
destination. This holds for a register member's bit range, whatever its access
mode ([ADR-072](adr-072-safe-hardware-abstraction.md)).

A write over a run-time width, bounded as ADR-007 requires, must be valid at
every width its bounds allow: what it writes is checked at the narrowest, and
`clamp` saturates at the largest value the width holds when the write runs.
With a `clamp(4, 12) u8 n`, `reg[0, n] <- a` with a `u8 a` is E0869, because
`n` can be 4.

```cnx
mut u32 reg <- 0;

void store(u8 a, i8 s, i8 t) {
    reg[0, 12] <- a << 2; // a = 0xFF stores 0x3FC
    reg[0, 12] <- a * a; // a = 200 stores 4095, the most 12 bits hold
    reg[0, 4] <- a; // ERROR E0869: a has 8 bits, the range 4
    reg[0, 12] <- s; // ERROR E0869: s is signed, the range unsigned
    reg[0, 12] <- ((i16)s)[0, 12]; // OK: s = -3 stores 0xFFD
    reg[0, 12] <- s ^ t; // ERROR E0810: s and t are signed, and ^ runs at 12 unsigned bits
}
```

#### Positions without a destination

Some expressions land in no typed place. Their operands meet at the widest of
their own types, by the rules above: an operand of another category or
signedness is E0810, and an unsuffixed literal takes that type and must fit it
(E0868), beside the operators ADR-044's _Compile time first_ lists and in a
comparison.

- **A comparison** (`=`, `!=`, `<`, `>`, `<=`, `>=`): its two sides meet at the
  wider of their types. With a `u8 a` and a `u16 w`, `a + a > w` adds at `u16`,
  and `a > 300` is E0868, because 300 does not fit `u8`. A bit range on one
  side has no type of its own, so it takes the other side's: with an `i8 s`,
  `b[0, 8] > s` reads the byte as an `i8`, and `b[0, 16] > a` is E0869.
- **A condition** is a comparison or a Boolean, and has nothing else to widen.
- **A subscript's index, a shift's count, a bit range's base, an array's
  dimension, an enum member's value, a `switch` subject, and an argument with
  no parameter type to take** are each evaluated on their own. The argument is
  a variadic one, a function-like macro's, or one whose parameter C++ picks
  from the argument: of an overload set, or of a template's type parameter. In
  `u16 r <- (x32 * x64)[0, 16]`, the base `x32 * x64` meets at `u64`, the
  multiply runs there, and the range takes 16 of its bits as a `u16`.
- **A plain number in a function-like macro's argument**, beside no typed
  operand there, has the sign of the place the macro stands in: of the operands
  the macro is combined with, or else of the destination its value lands in. C
  puts the number in that place, so an unsigned one takes a `U` (MISRA C:2012
  Rule 10.4), and a negative number there is E0868, because C would convert it
  before the macro reads it. The number keeps 32 bits or the place's width,
  whichever is more, since the macro may narrow what it is passed. A place with
  no integer type gives it none: beside a float, under a cast to one, or in a
  macro whose result a member reads, `STATUS(-3).code`. A bit range of the
  macro's result is an unsigned place, `STATUS(3)[0, 8]`. A macro alone behind
  `...` gives `i32`. A number that names its type, `-3i32`, keeps it. One the
  macro quotes (`#`) or joins to a name (`##`), itself or through another macro,
  is text: it is written as it stands and takes no type.
- **With no typed operand at all**, literals are folded at compile time
  ([ADR-044](adr-044-primitive-types.md#values-fixed-at-compile-time)), and a bit
  range has the type ADR-007 gives it alone.

```cnx
void noDestination(u8 a, u16 w, u32 x32, u64 x64, i8 s) {
    bool more <- a + a > w; // added at u16: a = 200, w = 300 is true
    bool never <- a > 300; // ERROR E0868: 300 does not fit u8
    u16 low <- (x32 * x64)[0, 16]; // multiplied at u64, then 16 bits as a u16
    bool above <- x32[0, 8] > s; // the byte as an i8: 0xFF is -1, not above 5
    bool wide <- x32[0, 16] > a; // ERROR E0869: 16 bits into u8

    // From a header: #define MAGNITUDE(x) (((x) < 0) ? (-(x)) : (x))
    u32 five <- x32 + MAGNITUDE(5); // written MAGNITUDE(5U)
    u32 three <- x32 + MAGNITUDE(-3); // ERROR E0868: -3 stands beside a u32
    u32 named <- MAGNITUDE(-3i32); // the number's own type: 3
}
```

#### Nesting

- **Parentheses group operands and start no destination.** `(a + a) + w` in a
  `u16` evaluates every operand at `u16`.
- **A cast is the destination of what it encloses.** `(T)e` evaluates `e` at
  `T` by every rule above, so `(u16)(a + a)` is `(u16)a + (u16)a`. An operand
  the cast's type cannot take is an error inside a cast as anywhere else:
  `(u8)(w + w)` with a `u32 w` is E0869, written `(w + w)[0, 8]`, and
  `(f32)(i + j)` with `u32` operands is E0810, written `(f32)i + (f32)j`. A cast
  of a lone value converts that value, so `(f32)i` and `(u8)'A'` are written
  conversions. An integer cast of an expression whose typed operands are all
  floating converts that expression too: it is floating arithmetic, its
  operands meeting at the widest of their own types as at a position without a
  destination, and the cast truncates and clamps its result as it does a
  floating value (_Float to Integer Casts_, below). With an `f32 duty`,
  `(u8)(duty * 255.0)` multiplies in floating point and converts the product.
  A bit range takes the cast's type as it takes any other:
  `(f32)b[0, 8]` is the byte as a float's low 8 bits, and `(f32)(u8)b[0, 8]`
  converts the byte's value. The cast is then an operand of type `T` in the
  expression around it.
- **A call starts a destination for each argument**, its parameter, and its
  result is an operand of the expression around it.
- **A ternary's value arms share the ternary's destination.** Its condition has
  none.
- **A comparison or a `!` inside arithmetic is one Boolean operand** (_What is
  an operand of the operator_, below).

```cnx
u8 identity(u8 v) {
    return v;
}

void nesting(u8 a, u16 w, u32 big, u32 i, u32 j) {
    u16 grouped <- (a + a) + w; // every operand at u16
    u16 cast <- (u16)(a + a); // (u16)a + (u16)a: a = 200 is 400
    u8 narrowCast <- (u8)(big + big); // ERROR E0869: big is wider than u8
    f32 floatCast <- (f32)(i + j); // ERROR E0810: write (f32)i + (f32)j
    u32 call <- identity(a + a) + big; // the argument at u8, clamped to 255; the result at u32
}
```

#### Overflow

The operators run at the type they are evaluated at, so `clamp` saturates at
that type's bounds and `wrap` wraps at its width
([ADR-044](adr-044-primitive-types.md)). A destination of `n` bits saturates at
`n` bits. Which of the two applies is decided by the operands, as ADR-044 says:
a widened operand keeps its own modifier, and a cast that names one, as
`(clamp u16)(c - d)` does, gives it to every operand it encloses, whether or
not the cast widens it. The exempt character and integer pair keeps its own
rule (_Operand Type Categories_, below).

A value known at compile time is checked at the type it is evaluated at. With a
read-only `u8 A <- 200`, `u16 w <- A + A` is 400, and `u8 n <- A + A` is E0910.

A C type whose width the C library chooses, `int_fastN_t`, `uint_fastN_t`,
`intmax_t` or `uintmax_t`, has the width the program's target gives it
([ADR-049](adr-049-atomic-types.md)), as `size_t` does, and every rule above
applies at that width. A C parameter `int_fast16_t v` takes `x * y` with `i16`
operands at its width on the target, so `x = y = 200` passes 40000 where that
width is 32 or 64 bits and 32767 where it is 16. A `uint_fast16_t` operand of
64 bits is wider than a `u32` destination, E0869.

```cnx
mut wrap u8 c <- 200;
mut wrap u8 d <- 201;

void overflow(u8 a) {
    u16 sum <- a + a; // a = 200 is 400
    u16 wrapped <- c - d; // wraps at u16: 65535
    u8 wrappedNarrow <- c - d; // wraps at u8: 255
    u16 clamped <- (clamp u16)(c - d); // saturates at u16: 0
    u8 clampedNarrow <- (clamp u8)(c - d); // saturates at u8: 0
}
```

#### Generated C

Each operand is converted where it is read, so none of the expression's
composites is cast or assigned to a wider type (MISRA C:2012 Rules 10.6 and
10.8):

```c
uint16_t sum(const uint8_t a, const uint8_t b) {
    return cnx_clamp_add_u16((uint16_t)a, (uint16_t)b);
}
```

A bit-range write converts its operands to the C type its store is computed in:
in a `u32`, `reg[0, 12] <- a << 2` shifts `((uint32_t)a << 2U)`.

#### Rejected: an explicit cast to widen a composite

Requiring `(u16)a + (u16)b` whenever a composite reaches a wider destination
would also keep Rule 10.8, but it makes the obvious spelling,
`u16 sum <- a + b`, an error, and it leaves `(u16)(a + b)` meaning "add at
`u8`, then widen". Both spellings would differ from what a reader expects.
Evaluating at the destination gives `a + b` the value a reader expects, and
gives the cast the same meaning as any other destination.

#### What changes from cnx@0.4.1

cnx@0.4.1 runs an operation at its operands' type, with the category of the
first integer operand and the width of the widest, not at its destination's.
With a `u8 a` holding 200 unless stated:

| cnx                                                                    | cnx@0.4.1                           | this decision                                         |
| ---------------------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------- |
| `u16 r <- a + a`, at every position with a destination                 | `cnx_clamp_add_u8(a, a)`: 255       | 400                                                   |
| `i16 r <- s * s` (`i8 s` = -100)                                       | 127                                 | 10000                                                 |
| `u64 r <- x * x` (`u32 x` = 0x10000)                                   | 4294967295                          | 4294967296                                            |
| `u16 r <- 300 + a` (`a` = 1)                                           | E0868                               | 301                                                   |
| `u16 r <- (u16)(a + a)`                                                | 255                                 | 400                                                   |
| `u8 r <- (u8)(w + w)` (`u32 w` = 3)                                    | 6                                   | E0869                                                 |
| `u16 r <- s + s`, `-s` or `(c = true) ? s : s` (`i8 s`)                | E0869                               | E0810                                                 |
| `u8 r <- (c = true) ? 'a' : 'b'`                                       | E0945 at each arm                   | E0810                                                 |
| `f32 r <- i + j`, `f32 r <- (f32)(i + j)` (`u32`)                      | the `u32` sum, converted            | E0810                                                 |
| `f32 r <- i` (`u32 i`)                                                 | `(float)i`                          | E0945                                                 |
| `f32 r <- d`, `k * d` or `(f32)(d + d)` (`f64 d`, `f32 k`)             | accepted                            | E0959                                                 |
| `f32 v <- VREF` (`#define VREF 3.3`)                                   | accepted                            | E0959                                                 |
| `f32 r <- k * 0.1` (`f32 k` = 9)                                       | multiplied in `double`: 0.899999976 | 0.900000036                                           |
| `u8 r <- (u8)(k * 0.7)` (`f32 k` = 90)                                 | multiplied in `double`: 62          | 63                                                    |
| `bool r <- t != 22.3` (`f32 t <- 22.3`)                                | true                                | false                                                 |
| `u16 r <- ~a` (`a` = 0xC8)                                             | `(uint8_t)~a`: 0x37                 | 0xFF37                                                |
| `i16 r <- -s` (`i8 s` = -128)                                          | 127                                 | 128                                                   |
| `u16 r <- a << 8`                                                      | E0873                               | 0xC800 (`a` = 0xC8)                                   |
| `i8 r <- b[0, 8] + s`                                                  | E0869                               | the byte as an `i8`                                   |
| `u32 r <- w[0, 8] + t` (`i32 t` = -2, `w` = 3)                         | 4294967295                          | E0810                                                 |
| `i32 r <- t + w[0, 32]` (`t` = -2, `w` = 0xFFFFFFFF)                   | 2147483647                          | -3                                                    |
| `f32 r <- b[0, 32] * k` (`b` = 0x40200000, `k` = 2.5)                  | 2689597440.0                        | 6.25                                                  |
| `f32 r <- (f32)b[0, 8] * k` (`b` = 0x40, `k` = 2.5)                    | the byte's value, times `k`: 160.0  | the byte as a float's low 8 bits, times `k`           |
| `bool r <- a + a > w` (`u16 w` = 300)                                  | false                               | true                                                  |
| `bool r <- a > 300`                                                    | accepted, always false              | E0868                                                 |
| `bool r <- b[0, 16] > a`                                               | accepted                            | E0869                                                 |
| `bool r <- b[0, 8] > s` (`b` = 0xFF, `i8 s` = 5)                       | true                                | false                                                 |
| `bool r <- b[0, 8] > s` (`b` = 0x7F, `s` = -1)                         | false                               | true                                                  |
| `u16 r <- A + A` (read-only `u8 A` = 200)                              | E0910                               | 400                                                   |
| `u16 r <- (clamp u16)(c - d)` (`wrap u8` 200 and 201)                  | 65535                               | 0                                                     |
| `u8 r <- (clamp u8)(c - d)`                                            | 255                                 | 0                                                     |
| `takeSize(a + a)` (`size_t` parameter)                                 | 255                                 | 400                                                   |
| `takeFastS(x * y)` (`int_fast16_t` parameter, `i16` 200 and 200)       | 32767                               | 40000 where the type is 32 or 64 bits, 32767 where 16 |
| `u32 r <- f + a` (`uint_fast16_t f` of 64 bits = 0x100000005, `a` = 1) | 6                                   | E0869                                                 |
| `reg[0, 12] <- a * a` (`mut u32 reg`)                                  | 255                                 | 4095                                                  |
| `reg[0, 4] <- a`                                                       | the low 4 bits: 8                   | E0869                                                 |
| `reg[0, 12] <- s` (`i8 s` = -3)                                        | 0xFFD                               | E0869                                                 |
| `reg[0, 12] <- s ^ t` (`i8` -3 and 1)                                  | 0xFFC                               | E0810                                                 |
| `u8 r <- b[0, n]` (`u32 n` = 16, `b` = 0x1234)                         | 0x34                                | E0920                                                 |
| `reg[0, n] <- a` (`u8 n`)                                              | accepted                            | E0920                                                 |

### Widening Conversions (Implicit, Safe)

Widening a value never loses data, so it is implicit. An expression is widened
operand by operand (_Order of operations_, above):

```cnx
u8 byte <- 42;
u32 wide <- byte;      // OK: u8 → u32 is safe (implicit)
i16 small <- 100;
i32 large <- small;    // OK: i16 → i32 is safe (implicit)
```

**Generated C:**

```c
uint8_t byte = 42;
uint32_t wide = byte;      // Implicit widening
int16_t small = 100;
int32_t large = small;     // Implicit widening
```

### Narrowing Conversions (Error - Use Bit Indexing)

Narrowing can lose data, so CNX **forbids casts** and requires **bit indexing** instead:

```cnx
u32 large <- 1000;
u8 byte <- (u8)large;      // ERROR: Narrowing cast forbidden

// Instead, use bit indexing to be explicit about which bits you want:
u8 lowByte <- large[0, 8];    // Take bits 0-7 (least significant byte)
u8 highByte <- large[24, 8];  // Take bits 24-31 (most significant byte)
```

**Why bit indexing?**

- **Explicit**: Developer states exactly which bits are kept
- **Intentional**: No accidental truncation
- **Self-documenting**: `large[0, 8]` clearly means "low 8 bits"

**Generated C:**

```c
uint32_t large = 1000;
uint8_t lowByte = (large >> 0) & 0xFF;   // Bits 0-7
uint8_t highByte = (large >> 24) & 0xFF; // Bits 24-31
```

### Floating Narrowing (Error - Use a Cast)

An `f64` value into an `f32` place is narrowing too, E0959: alone at every
position _Where a conversion is checked_ names, a compound assignment included,
and as an operand under an operator that runs at `f32` (_Order of operations_,
above). It is written as a cast, which rounds to the nearest `f32`. A bit range
does not narrow a float: `d[0, 32]` is the low half of the double's encoding.

```cnx
f32 narrow(f64 d, f32 k) {
    f32 alone <- d; // ERROR E0959: d is wider than f32
    f32 product <- k * d; // ERROR E0959: d is wider than f32
    f32 sum <- (f32)(d + d); // ERROR E0959: the cast evaluates d + d at f32
    f32 rounded <- (f32)d; // OK: d rounded to the nearest f32
    return k * (f32)d; // OK
}
```

A header's floating source is the same. A floating macro has the type C gives
it (_Operand Type Categories_, below), so with `#define VREF 3.3`,
`f32 v <- VREF` is E0959, written `(f32)VREF`, and so is a header `double`
variable. A suffixed literal is a source of its suffix's type, so
`f32 x <- 2.5f64` is E0959, while an unsuffixed `2.5` takes `f32`.

### Signed/Unsigned Conversions (Error)

Converting between signed and unsigned is dangerous:

```cnx
i32 signed_val <- -5;
u32 unsigned_val <- (u32)signed_val;  // ERROR: Sign conversion forbidden

u32 large_unsigned <- 4000000000;
i32 as_signed <- (i32)large_unsigned; // ERROR: Sign conversion forbidden
```

If you truly need this conversion, use bit indexing to acknowledge the risk:

```cnx
i32 signed_val <- -5;
u32 as_bits <- signed_val[0, 32];  // Explicit: treat as 32 bits
```

### Operand Type Categories (Rule 10.4)

The same essential-type-category discipline applies to the **operands of a binary operator**, not only to casts and assignments. Per MISRA C:2012 **Rule 10.4** ("Both operands of an operator shall have the same essential type category"), combining a signed and an unsigned value with a single operator is a **compile error** (Issue #1091):

```cnx
u32 a <- 1;
i32 b <- 2;
u32 c <- a + b;       // ERROR: mixed essential type category (u32 + i32)
bool ok <- (a = b);   // ERROR: mixed essential type category in a comparison
```

To combine values of different categories, reinterpret one operand's bits to the other's category with **bit indexing** (ADR-007) — the same mechanism used for the sign conversions above — so the reinterpretation is explicit:

```cnx
u32 c <- a + b[0, 32];   // OK: b reinterpreted as 32 unsigned bits, then added
```

**Unsuffixed integer literals are exempt.** A bare integer literal has no essential category of its own: it takes the type its expression is evaluated at (_Order of operations_, above), so `a + 5` never trips Rule 10.4. The rule fires for a typed operand, such as a variable, a struct field, an array element or a function-call result, whose category or signedness differs from another operand's. One that differs from the type its operator runs at is E0810 too, by the order of operations rather than by this rule, which compares operands only: in `u16 r <- s + s` with an `i8 s`, both operands are signed. A floating operand in an integer type is E0891 (_Order of operations_, above).

**Same-category widening stays implicit** — `u8 + u32` combines two unsigned values and needs no cast (only the width widens, the category is unchanged).

**Integer and floating are different categories** (owner ruling, 2026-09-26, #1668). Rule 10.4's categories are signed, unsigned and floating, so combining an integer with a floating value is the same compile error as a signed/unsigned mix, in arithmetic and in a comparison alike:

```cnx
u32 i <- 3;
f32 k <- 2.5;
f32 x <- i * k;       // ERROR: mixed essential type category (u32 * f32)
f32 y <- i * 2.5;     // ERROR: i is an integer, and the product runs at f32
bool b <- (i < 2.5);  // ERROR: in a comparison too
```

To combine them, convert the integer with an explicit cast. The conversion is then written where it happens, and the arithmetic is floating:

```cnx
f32 x <- (f32)i * k;     // OK
f32 y <- (f32)i * 2.5;   // OK: 7.5
```

**A float literal is floating wherever it stands.** It takes the floating type its expression is evaluated at and never an integer one, so beside an integer operand it is the mix: `u32 r <- i * 2.5` and `i < 2.5` are E0810. An integer literal beside a floating operand takes the floating type: `k * 3` is floating arithmetic.

Until this ruling the mix was accepted, and it computed the wrong value. The integer operand selected integer saturating arithmetic (ADR-044), which converted the float operand to the integer type before multiplying, so `u32` 3 × 2.5 evaluated to 6.0.

**The categories are MISRA C:2012 Rule 10.4's essential type categories** (owner ruling, 2026-09-26, #1668: "follow misra 10.4"): signed, unsigned, floating, Boolean, character, and **each named enum type as a category of its own**. They apply to cnx types and to C and C++ header types alike. MISRA's exception is kept: `+` and `+<-` may combine a character operand with a signed or unsigned one.

```cnx
u32 a <- 1;
EColor c <- EColor.RED;
u32 x <- a + c;        // ERROR: unsigned and enum EColor
```

**A character literal is essentially character** (owner ruling, 2026-09-26, #1668: strict MISRA). Unlike an unsuffixed integer literal it is not contextually typed, so comparing it with an integer, or combining the two with any operator but `+`, is the mix. Cast the literal to say which is meant:

```cnx
// with u8 ch, u8 digit, u32 a
bool x <- ch = 'A';        // ERROR: unsigned and character
bool y <- ch = (u8)'A';    // OK: both unsigned
u8 d <- (u8)'0' + digit;   // OK
u32 e <- a + 'A';          // OK: MISRA's + exception
```

**An exempt character and integer pair is essentially character** (owner ruling, 2026-09-28, in the #1760 review; MISRA C:2012 Appendix D.7). The pair's result carries the character category into the rest of the expression. A later operand of either signedness is therefore exempt beside it, so `u32 a + 'A' + i32 s` is legal under Rule 10.4. Its value is the exact sum, converted into the destination once, under the destination's ADR-044 overflow behavior (owner ruling, 2026-09-28). With `a = 3` and `s = -100`, a `u32` destination under clamp holds 0. cnx does not compute that yet: it saturates in the first operand's type. This is tracked as #1809.

A comparison with an enum operand is ADR-017's question, and is reported once, as ADR-017's diagnostic.

**A suffixed integer literal takes its suffix's category and width** (owner ruling, 2026-09-26, #1668). A suffix fixes the literal's type, so it is not contextually typed:

```cnx
u32 a <- 1;
i32 s <- 1;
u32 x <- a + 5i32;     // ERROR: unsigned and signed, in either operand order
i32 y <- s + 5i32;     // OK: both signed
```

**A conditional's two value operands are compared with each other** (owner ruling, 2026-09-26, #1668). Rule 10.4 covers the second and third operands of `?:`. The condition is not an operand, so a signed value in the condition alone does not trip the rule:

```cnx
// with u32 i, u32 j, f32 k, i32 s
f32 z <- (s > 0) ? i : k;   // ERROR: u32 and f32 arms
u32 w <- (s > 0) ? i : j;   // OK: both arms unsigned; s appears only in the condition
```

**An operand's category is its declared type, however the operand is reached** (owner ruling, 2026-09-26, #1668, which folds in #1092's first item). That covers:

- a variable and a scope member;
- a struct field and an array element;
- a function result, including a member of that result (`get().v`) and the result of an ADR-029 callback (`s.fn()`);
- a cast, whose category is the type it names;
- the value arms of a ternary, but never its condition;
- a variable, struct field or function declared in a C or C++ header. Its category comes from its C type, following typedefs such as `float32_t`: signed and unsigned integers, `float` and `double`, `_Bool`, plain `char`, and a named C enum. Its width comes from a fixed-width name (`uint16_t`, `int32_t`, …), or, for `short`, `int`, `long`, `long long`, `size_t`, `ptrdiff_t` and `intptr_t`, from the program's target description (ADR-049). A bit-field's width is the number after its `:`, the bits it holds, as a bitmap field's is: `unsigned int mode : 3` is 3 bits on every target, and its C type gives only its signedness (ADR-072 ruling 19 on #2449; ADR-034). A bit-field whose C type, typedefs followed, says neither `signed` nor `unsigned` has no signedness cnx can know, since the compiler and `-funsigned-bitfields` choose it, so reading or writing it is E0944 (ADR-072 ruling 20). A width written as an expression or a header macro, `1 + 2` or `MODE_BITS`, is read as C reads it; one cnx cannot read, such as `sizeof(uint8_t)`, gives the field no range, so reading or writing it is E0946 (#2494). `int_fastN_t` and `intmax_t` are integers of unknown width. A pointer is not an integer operand. Three such operands are not typed yet; see below. _(Widened 2026-09-26, #1668, by owner ruling, from "when its type is floating".)_

A subscript into a scalar is a bit range, which has no type of its own: it takes the type its expression is evaluated at (_Order of operations_, above), so a range such as `b[0, 32]` never makes this rule's operands two categories. Its width is still the bits it takes, so `u8 x <- b[0, 16]` is E0869. A Boolean holds one bit, so `bool on <- b[0, 3]` and a one-bit field's `f.Enable <- b[0, 3]` are E0869 too, while `b[3, 1]` compiles. That includes a subscript of a C header scalar integer. An array or pointer keeps element access.

**What is an operand of the operator, for this rule** (consequences of the rulings above, #1668; none is a new decision):

- A comparison or a `!` is one Boolean operand, whatever it compares. Its own operands are not operands of the enclosing operator, so with `u32 a, b` and `i32 c, d`, `(a < b) = (c < d)` compares two Booleans and is not a signed/unsigned mix.
- A chain of comparisons is that, left to right, whether or not it is parenthesized (#1373): `a = b = c` is `(a = b) = c`, so with `u32 a, b` and `i32 c` it compares a Boolean with a signed value and is E0810. Under `<`, `>`, `<=` or `>=` the Boolean is Rule 10.1's, so `a < b < c` is E0807 as `(a < b) < c` is. A chain of Booleans, `p = q = r`, is legal.
- A shift's count is not an operand of the shift. `a << s` has `a`'s category whatever `s`'s is, because Rule 10.4 does not govern a shift (the count is promoted on its own).
- A register member has its declared category, as a variable does. A bitmap field wider than one bit is unsigned, and a one-bit field is Boolean.
- A call to a C++ overload set whose candidates return different categories is not classified, because which candidate C++ chooses is not decided here. It is never taken into integer saturating arithmetic either, so `u * choose(y)` is computed in the category of the candidate C++ picks.

**A header macro is typed from its replacement tokens** _(owner ruling 2026-10-04, #1688)_. An object-like macro named as an operand is read as the preprocessor will expand it, following the macros it names: The macros a file sees are the ones C sees for it: the preprocessor's macro dump (`-dM`) of that file's C includes, system headers and compiler builtins included _(owner ruling 2026-10-05)_, so `M_PI` and `FLT_EPSILON` are read as a local header's macro is, and another file's includes do not reach it.

- **Floating:** a floating literal anywhere in an expansion that holds no cast, call or other unreadable part, such as `2.5f`, `(2.5)`, `1e3` or `(VREF / 4096.0)`. Combined with an integer it is E0810, as any integer and floating mix is, so `u32 i * SCALE_F` with `#define SCALE_F 2.5f` is rejected. Its type is C's: `float` when every floating literal in it is `f`-suffixed, `long double` (which cnx does not name) when any is `L`-suffixed, `double` otherwise.
- **Integer:** only integer literals, arithmetic and bitwise operators, parentheses and other integer macros, such as `#define LIMIT 10`. It keeps the handling it had, an unsuffixed literal's, ADR-044 clamping included. So its value is known as the literal's is: a macro that does not fit its target is E0868 at every position the literal is, `i8 n <- BIG` with `#define BIG 300` as `i8 n <- 300` (#2424). `safe_div`'s and `safe_mod`'s numerator and default land in the output's type, as a call argument lands in its parameter's, so `safe_div(q, a, 1, 300)` on an `i8` output is E0868 too; their divisor is a `/` divisor, exempt as ADR-044 has it, and taken in the overflow helper's wider type (ADR-051, #2415).
- **Character:** a character constant alone, parenthesized or not, such as `#define DELIM ','`, is typed as the same constant written inline, category character _(owner ruling 2026-10-05)_. Mixed with anything else it is unreadable.
- **Unreadable:** anything else, such as a call, a cast, a pointer dereference like avr-libc's `PINB`, or a name no header defines. A cast or call decides the type whatever it holds _(owner ruling 2026-10-05)_, so `((uint16_t)(F_CPU / 1000.0))` is unreadable, not floating. Combined with an integer it asks for a cast, `(u32)M` or `(f32)M` _(owner ruling 2026-10-05)_: E0811 for `+ - *` and their compound assignments, which would hand it to an integer clamp helper untyped, and E0812 for every other operator E0810 covers, `/` and `%` included, and a conditional's value arms, where C's usual arithmetic conversions decide the result from a type cnx cannot see (an unsigned `3 < -1` is true, and `3U / -1` is 0) _(owner ruling 2026-10-05)_. Beside any other operand it is left to C, as before.

Including a header is not an error by itself. A name the preprocessor does not define for the file is not a macro here and stays untyped. When a file's C includes were not all read -- the preprocessor cannot read them together -- a name nothing declares may be a macro of any type, so it is unreadable _(owner ruling 2026-10-05)_; a name a header declares keeps its declaration's type. Whether a macro that dereferences a pointer should be rejected outright is a separate question, not decided here.

**Three header operands are not typed yet.** Each has a declared C type, so each is an operand with a category under the ruling above. cnx does not read that type yet, so an integer combined with one that is floating is not rejected:

- an element of a C pointer: `u32 i * fp[0]`, with `extern float *fp;`;
- a variable whose type is a typedef declared in a C++ header: `i * r`, with `typedef float real_t; extern real_t r;` in a `.hpp`. The same typedef in a C header is typed;
- a static data member of a C++ class: `i * K.sf`. An instance member is typed.

This narrows the header bullet above to what is enforced today. The three shapes are tracked as #1788, which the owner deferred in #1760's review.

#### Compound assignment is the same operator

Owner ruling, 2026-09-26 (#1668). The section above spoke of binary operators and was silent on compound assignment, which compiled a signed/unsigned mix too. A compound assignment (`+<-`, `-<-`, `*<-`, `/<-`, `%<-`, `&<-`, `|<-`, `^<-`) combines its target and its value with the operator it names, so Rule 10.4 compares the target's category with the value's. `y *<- 2.5` is `y <- y * 2.5`, and `y +<- b` is `y <- y + b`:

```cnx
u32 y <- 3;
i32 b <- 2;
y *<- 2.5;   // ERROR: unsigned target, floating value
y +<- b;     // ERROR: unsigned target, signed value
y +<- 1;     // OK: an integer literal is exempt
```

The shift compounds (`<<<-`, `>><-`) are not covered, because Rule 10.4 does not govern a shift: its count is promoted independently of the value shifted. A plain assignment (`<-`) combines nothing. What it may convert is Rule 10.3's question, under _Where a conversion is checked_ below.

### Boolean Extraction (Use Bit Indexing)

In C, you might write:

```c
bool bit = (bool)((flags >> 3) & 1);
```

In CNX, use the bit indexing syntax (ADR-007):

```cnx
bool bit <- flags[3];  // Much cleaner!
```

---

## What CNX Does NOT Support

### No Pointer/Address Casts

CNX does not support casting integers to pointers or vice versa:

```cnx
u32 rawAddr <- 0x40000000;
volatile u32 reg <- (volatile u32)rawAddr;  // NOT SUPPORTED
```

**Why?** For hardware register access, use the `register` keyword (ADR-072):

```cnx
register GpioPort {
    0x00 rw u32 DR,
}

GpioPort GPIO(0x40000000);

GPIO.DR <- 0xFF;  // Safe, typed register access
```

A number and a C pointer do not convert into each other anywhere, with or
without a cast (E0969). cnx holds a C pointer only as a handle a C function
returned (ADR-030), and passes an object to a C function's pointer parameter
by its address. A number written where a handle goes, passed for a pointer
parameter or compared with a C pointer, is an error, and so is a handle or a
header's pointer variable written where a number goes. A number is a literal, a
value of an integer, floating, Boolean, character or enum type, a bitmap, or a
constant, a header's integer macro included. `0` is C's null pointer, which cnx
does not create (ADR-046): take the handle from the C function that returns
one, inside a function, and where a C function takes a null pointer, call it
from a C wrapper. A handle cnx holds is never null; one a C library function
may return null is held in a `c_` variable and compared with `C_NULL`.

```cnx
Dev none <- 0;              // ERROR E0969: C's null pointer
dev_close(5);               // ERROR E0969: a number for a pointer parameter
show(0);                    // ERROR E0969: C's null pointer for a char*
Dev opened <- dev_open();   // OK: a handle from C
u32 address <- (u32)opened; // ERROR E0969: no number from a pointer
bool none <- opened = 0;    // ERROR E0969: a pointer compared with a number
```

### No Struct Conversions

A struct and a value of any other type do not convert into each other, with
or without a cast (E0971). A struct holds only a struct of its own type, and
converts to no number, bool, enum, bitmap or handle. No cast makes a struct.
Two structs are not compared with `=` or `!=` until what that comparison
means is decided (_Open Questions_); compare the fields. A header's
typedef of a struct and its tag are one struct. An array of structs takes an
array of the same struct (E0866). A C++ class is not judged, since its own
constructors and conversion operators may convert it.

```cnx
Point p <- 5;               // ERROR E0971: a number where a struct goes
u32 n <- p;                 // ERROR E0971: a struct where a number goes
Other o <- p;               // ERROR E0971: a struct of another type
Point q <- (Point)5;        // ERROR E0971: no cast makes a struct
bool same <- p = q;         // ERROR E0971: compare the fields
Point[2] ps <- others;      // ERROR E0866: an array of another struct
bool x <- p.x = q.x;        // OK: fields compared
```

### Float to Integer Casts (Truncation)

Casting a float to an integer **truncates** the value (discards the fractional part):

```cnx
f32 floatVal <- 3.14;
u32 truncated <- (u32)floatVal;  // OK: truncated = 3 (fractional part discarded)

// Combine with bit indexing to extract bits from the integer value:
f32 temp <- 25.7;
u8 lowByte <- ((u32)temp)[0, 8];  // Truncates to 25, extracts low 8 bits → 25
```

**A float reaches an integer only through that cast.** Without it the
conversion is E0891, at every position a value lands in an integer (owner
ruling, 2026-09-28, #1760 review: _"all positions now"_):

- a declaration's initializer, a `for` header's included;
- an assignment;
- an argument to an integer parameter;
- a return value from a function returning an integer;
- a struct field's initializer;
- an array element, in a list or a fill.

`u32 b <- k;`, `u32 c <- k + 1.0;`, `d <- k;`, `take(k)` and `return k;` are all
errors, and so is a floating ternary or a call returning a float. The value is
asked of every leaf, so a composite that is floating counts.
Owner ruling, 2026-09-28 (#1800): _"this should be a compiler error with an
explicit cast"_. Until then the implicit form was accepted, and it was emitted
as C's own conversion, which is undefined for NaN and for a value past the
target's range. The cast truncates and then clamps to the range (ADR-056).

**A string lands in no scalar, at the same positions.** A string literal or
a `string<N>` value (ADR-045) has no conversion to an integer, a float, a bool,
an enum or a bitmap, cast or not, so `u32 g <- "hello";`, `x <- s;`,
`take("arg")`, `return "r";` from a `u32` function, `bool b <- "flag";`,
`EColor c <- "RED";`, `Flags f <- "x";` and `a[0] <- s;` into a `u8[4]` are
E0914 (#1739). What lands is the value, the value it parenthesizes and each arm
of a ternary, so `u32 x <- (a = 1) ? "x" : "y";` is E0914 too. Until then each was accepted at exit 0 and emitted as C's
pointer-to-integer conversion. A whole `u8` array is no such position, so
ADR-035's `u8[] buf <- "abc";` stands.

**Note:** This is truncation, NOT bit reinterpretation. For raw IEEE-754 byte access, use float bit indexing (ADR-007):

```cnx
f32 floatVal <- 3.14;
u8 rawByte <- floatVal[0, 8];  // Raw IEEE-754 byte (NOT truncation)
```

### No Pointer/Reinterpret Casts

CNX does not support:

- Casting integers to pointers (use `register` keyword instead - ADR-004)
- Reinterpreting memory as a different type (for raw float bytes, use float bit indexing - ADR-007)

---

## Summary of Cast Rules

| Conversion              | CNX Behavior                             | Rationale                     |
| ----------------------- | ---------------------------------------- | ----------------------------- |
| u8 → u32 (widen)        | Implicit                                 | No data loss possible         |
| i8 → i32 (widen)        | Implicit                                 | No data loss possible         |
| u32 → u8 (narrow)       | **Error** - use `val[0, 8]`              | Potential data loss           |
| f64 → f32 (narrow)      | **Error** (E0959) - `(f32)val`           | Potential precision loss      |
| i32 → u32 (sign change) | **Error** - use `val[0, 32]`             | Sign semantics change         |
| u32 → i32 (sign change) | **Error** - use `val[0, 32]`             | Sign semantics change         |
| f32 → u32 (truncate)    | Supported - `(u32)floatVal`              | Truncates fractional part     |
| f32 → u32 (no cast)     | **Error** (E0891) - `(u32)floatVal`      | Only the cast is defined      |
| u32 × f32 (mixed)       | **Error** - use `(f32)intVal * floatVal` | Rule 10.4 category mix        |
| u32 → f32 (no cast)     | **Error** (E0945) - `(f32)intVal`        | Rule 10.3 category change     |
| u8 + u8 → u16           | Operands widened, added at u16           | Destination's type first      |
| f32 → u32 (reinterpret) | Use float bit indexing `floatVal[0, 32]` | Raw IEEE-754 access (ADR-007) |
| int → pointer           | **Not supported**                        | Use `register` (ADR-004)      |
| struct ↔ any other type | **Error** (E0971)                        | C converts no struct          |

### Where a conversion is checked

**Wherever a value meets a typed target**, and the target is the one the value
actually lands in — not the variable its name starts with. Every position
in E0868's and E0869's position tables below -- a declaration's initializer, an
assignment (to a variable, an element or a field), a compound assignment, a
return value, a call argument, an array element initializer, a struct field
initializer, either arm of a ternary, the operand of a cast and the value of a
bit-range write -- is a conversion, and each is checked the same way. A cast
also converts the category of a lone value (_Nesting_, above). A field of a C or C++ header struct written by
`{ field: value }` is a struct field initializer like a cnx struct's, typed by
its C type: with `uint8_t small;`, `{ small: big }` (a `u32`) is E0869, which C
would store as `big & 0xFF` _(owner ruling 2026-11-25, #2484: a plain
field is checked, not only a bit-field)_. A bit-field is typed at its width (ADR-034), and
an array field keeps its C size and element type. A header `char` array is a C
string, so a string literal written to it must leave room for its terminator:
with `char tag[4];`, `{ tag: "ABCD" }` is E0864, though C takes it unterminated.
cnx compares such a field with `strcmp` (`r.tag = "AB"`), which would read past
the end of an unterminated one; a `u8` array is not a string and takes
`"ABCD"` into `u8[4]`.

**A conversion keeps the value's essential type category** (MISRA C:2012 Rule
10.3). At every position above, an integer target takes no bool, character or
enum value, a floating target takes no integer but an unsuffixed literal, and a
bool takes no number, a literal included. A
bitmap field wider than one bit is an unsigned integer and a one-bit field is a
bool (see the register-member rule above), so `f.Mode <- 'a'`, `f.Mode <- b`
and `f.Enable <- 1` are rejected like `u8 d <- 'a'` and `b <- n`. Each is E0945
as a lone value; under an operator it is E0810 (_Order of operations_, above).
The conversion is written instead: `(u8)'a'` or `(u8)color` for a character or
an enum, `(f32)i` for an integer into a float, `(flag = true) ? 1 : 0` for a
bool, and `n != 0` for a number into a bool. A bit extraction (`w[0, 3]`)
carries no category: it takes the type it is evaluated at, so it is judged by
its width alone. MISRA's exception for `+` holds for `+<-`: `a +<- 'x'` adds a
character to an integer. A cast of a character literal is a C constant
expression, so `u8 CH <- (u8)'A';` stays a const C can fold into a static
initializer as `(uint8_t)'A'`; cnx does not fold the character itself, whose
value is the execution character set's. E0428 still reports a bare enum member
where it applies.

**Every program names a target (ADR-049)**, and every platform-dependent width in this ADR is read from it. A suffixed literal is typed by its suffix, so `u8 x <- 300u16` is a narrowing.

**A composite source (`a + b`) is checked operand by operand**, at every
position above and in a cast (_Order of operations_, above).

**A call's result, a callback's result and a length read at run time are
operands of their own type.** With a `u32 get()`, `u8 n <- get();` narrows, as
an ADR-029 callback's result does. A `.value_char_count` or
`.memory_byte_length` read at run time is a `u32` operand (ADR-058), so
`u8 n <- s.value_char_count;` narrows, and with a `u8 a`,
`a + buf.memory_byte_length` has a `u32` operand. `-x` and `~x` are operators
over `x` (_Order of operations_, above). The other lengths read at run time
have no type yet.

**A composite with a floating operand is not an integer composite** (#1668). It
is floating arithmetic, so integer saturation (ADR-044) never applies to it, and
it has no integer width to check. Rule 10.4 above rejects the mix wherever the
float's type is known, so what this sentence still decides is an operand the
program states no type for, such as a header's float macro (#1688).

---

## Implementation Notes

### Grammar Changes

Casts are primarily removed from the language. Bit indexing (ADR-007) handles narrowing:

```antlr
// No cast expression needed - widening is implicit
// Narrowing uses existing bit indexing: expr '[' start ',' width ']'
```

### Conversion Handling

1. Detect widening conversions → generate implicit C conversion
2. Detect narrowing conversions → emit compiler error with suggestion
3. Detect sign conversions → emit compiler error with suggestion

---

## Trade-offs

### Advantages

1. **No silent truncation** - Data loss is impossible without explicit bit indexing
2. **No sign conversion bugs** - Signed/unsigned confusion eliminated
3. **Self-documenting** - `large[0, 8]` is clearer than `(u8)large`
4. **MISRA compliant** - Satisfies Rules 10.3, 10.4, 10.5
5. **Security** - Eliminates entire classes of vulnerabilities (CWE-195, CWE-196, CWE-681)

### Disadvantages

1. **More verbose** - `large[0, 8]` vs `(u8)large`
2. **Learning curve** - C programmers expect casts to work
3. **Migration effort** - Existing C patterns need rewriting

---

## Success Criteria

1. Widening conversions (u8 → u32, etc.) work implicitly
2. Narrowing conversions produce compiler error with helpful message
3. Sign conversions produce compiler error with helpful message
4. Bit indexing provides explicit alternative for all narrowing needs
5. No pointer/address casts supported (use ADR-004 registers)

---

## Open Questions

### Comparing two structs of one type

Two structs of the same type compared with `=` or `!=` are meant to compare
field by field. What that means for a nested struct, an array or string field,
a floating field and a union is not decided yet, so `cnx@0.4.2` rejects every
struct comparison (E0971, _No Struct Conversions_) and a program compares the
fields it means.

## Scope-context matrix

Declared for the integer-conversion rules #1322 moved out of codegen: a literal
must fit its target's range, and a non-literal integer source must be neither
wider than its target nor of the other signedness -- whether it reaches the
target through a declaration, an assignment, or a cast.

<!-- MATRIX-SEVERITY code: E0810 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | error    |
| scope member       | same file               | error    |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | error    |
| global variable    | imported direct         | error    |
| scope member       | imported direct         | error    |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | error    |
| global variable    | imported transitive     | error    |
| scope member       | imported transitive     | error    |
| for header         | same file               | error    |
| for header         | imported direct         | error    |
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

<!-- MATRIX-SEVERITY code: E0811 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | error    |
| scope member       | same file               | error    |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | error    |
| global variable    | imported direct         | error    |
| scope member       | imported direct         | error    |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | error    |
| global variable    | imported transitive     | error    |
| scope member       | imported transitive     | error    |
| for header         | same file               | error    |
| for header         | imported direct         | error    |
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

<!-- MATRIX-SEVERITY code: E0812 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | error    |
| scope member       | same file               | error    |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | error    |
| global variable    | imported direct         | error    |
| scope member       | imported direct         | error    |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | error    |
| global variable    | imported transitive     | error    |
| scope member       | imported transitive     | error    |
| for header         | same file               | error    |
| for header         | imported direct         | error    |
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

<!-- MATRIX-SEVERITY code: E0868 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | error    |
| scope member       | same file               | error    |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | error    |
| global variable    | imported direct         | error    |
| scope member       | imported direct         | error    |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | error    |
| global variable    | imported transitive     | error    |
| scope member       | imported transitive     | error    |
| for header         | same file               | error    |
| for header         | imported direct         | off      |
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

#1402: the imported columns measure the include hops to the declaration a diagnostic is about. E0868 is about the declaration the literal is written into. In a for header that is always the declaration being initialized, in the file being transpiled, so those cells cannot be occupied; a global variable or a scope member reaches an imported one through a struct literal's field (`range-field-imported-*-error`, #1402 review).

<!-- MATRIX-SEVERITY code: E0869 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | error    |
| scope member       | same file               | error    |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | error    |
| global variable    | imported direct         | error    |
| scope member       | imported direct         | error    |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | error    |
| global variable    | imported transitive     | error    |
| scope member       | imported transitive     | error    |
| for header         | same file               | error    |
| for header         | imported direct         | error    |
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

<!-- MATRIX-SEVERITY code: E0891 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | error    |
| scope member       | same file               | error    |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | error    |
| global variable    | imported direct         | error    |
| scope member       | imported direct         | error    |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | error    |
| global variable    | imported transitive     | error    |
| scope member       | imported transitive     | error    |
| for header         | same file               | error    |
| for header         | imported direct         | error    |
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

E0914 is stated in [Float to Integer Casts](#float-to-integer-casts-truncation): a string lands in no scalar.

<!-- MATRIX-SEVERITY code: E0914 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | warn     |
| top-level function | same file               | warn     |
| scope member       | same file               | warn     |
| scope method       | same file               | warn     |
| for header         | same file               | warn     |
| global variable    | imported direct         | warn     |
| top-level function | imported direct         | warn     |
| scope member       | imported direct         | warn     |
| scope method       | imported direct         | warn     |
| for header         | imported direct         | warn     |
| global variable    | imported transitive     | warn     |
| top-level function | imported transitive     | warn     |
| scope member       | imported transitive     | warn     |
| scope method       | imported transitive     | warn     |
| for header         | imported transitive     | warn     |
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

No cell is `off`: this ADR claims none impossible, so each `warn` cell is an obligation. The `imported direct` and `imported transitive` cells are unmeasured: cnx@0.4.1 records no declaration for an E0914, so the matrix places no fixture in them, although such a program exists, for example a string written into a `u32` that an included file declares.

<!-- MATRIX-SEVERITY code: E0945 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | warn     |
| global variable    | same file               | warn     |
| scope member       | same file               | warn     |
| top-level function | imported direct         | warn     |
| scope method       | imported direct         | warn     |
| global variable    | imported direct         | warn     |
| scope member       | imported direct         | warn     |
| top-level function | imported transitive     | warn     |
| scope method       | imported transitive     | warn     |
| global variable    | imported transitive     | warn     |
| scope member       | imported transitive     | warn     |
| for header         | same file               | warn     |
| for header         | imported direct         | warn     |
| for header         | imported transitive     | warn     |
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

warn: the fixture assigns across categories in a same-file top-level function; every other context reaches the same category check at the same conversion positions, so it is the same decision.

<!-- MATRIX-SEVERITY code: E0959 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | warn     |
| top-level function | same file               | error    |
| scope member       | same file               | warn     |
| scope method       | same file               | warn     |
| for header         | same file               | warn     |
| global variable    | imported direct         | warn     |
| top-level function | imported direct         | error    |
| scope member       | imported direct         | warn     |
| scope method       | imported direct         | warn     |
| for header         | imported direct         | warn     |
| global variable    | imported transitive     | warn     |
| top-level function | imported transitive     | warn     |
| scope member       | imported transitive     | warn     |
| scope method       | imported transitive     | warn     |
| for header         | imported transitive     | warn     |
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

error: a top-level function converts an `f64` value to `f32` in its own file and one an included file declares.

warn: an `f64` value can reach an `f32` place in every other context, a `for` header's initializer included, and the same check judges it there.

<!-- MATRIX-SEVERITY code: E0969 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | off      |
| top-level function | same file               | off      |
| scope member       | same file               | off      |
| scope method       | same file               | off      |
| for header         | same file               | off      |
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

E0969 is about a C pointer, and only a header declares one: a handle's type, a
pointer variable, or a function with a pointer parameter. A cnx file declares neither, so no `same
file` cell can exist. A handle or a number meets the other wherever a value
lands -- a global's or a scope member's initializer, a function or a method,
and a `for` header's initializer -- and each of those cells is `error`,
occupied one include and two includes away, beside a handle from C that stays
silent.

<!-- MATRIX-SEVERITY code: E0971 -->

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

E0971 is about the declaration of the struct: the one a value lands in, or
the one a value is. A cnx file declares a struct as readily as a header does,
so each context is `error` in the same file and one and two includes away. A
value meets a struct wherever it lands -- a global's or a scope member's
initializer, a function or a method, and a `for` header's initializer.

A conversion happens wherever a value meets a typed target, so it reaches an
initializer as well as a function body -- all four same-file contexts. The two
scope contexts are where the rule had been SILENT: `u8 narrow <- this.wide;`
inside a scope was accepted while the identical line at top level was not, and
no fixture depended on that, so it is closed rather than reproduced.

A `for` header's declaration is a declaration too, so its initializer is a
typed target like any other: a literal past the loop variable's range, a
wider or other-signedness integer, a float without a cast, and an operator
mixing categories or naming an unreadable header macro are each rejected
there, whether the source is declared in the same file or one or two
includes away. Every `for header` cell is `error`, and each is occupied by a
fixture that asserts it beside a silent control.

The scope contexts reach an included file too (#1668). A scope member or
method narrowing a value declared in another file is the same conversion as
at file scope, whichever way the scope names the value: a file-scope source, a
member of another scope written `Other.wide`, or `this.x` in a scope reopened
in another file. All four cells are `error`, and each is occupied by a fixture
that asserts it and keeps a wide-enough target beside it as a control.

The imported columns matter because the rule asks the SOURCE's type, and the
source may be declared in another file. A check reading only the file in front
of it finds no type for it, and untyped never rejects -- the rule would go
quiet across an include rather than fail.

**Two divergences this section once recorded are closed.** A composite source
is checked on an assignment statement as it is on a declaration's initializer,
and an assignment is checked against the declared type of the variable or
field it writes, not its root's: with `u32 a, b`, `u8 g` and a `u8` field `f`,
both `g <- a + b` and `p.f <- a` are E0869 (narrowing). A bitmap field's width is its
own, not the `u8` holding it: `flags.Mode <- a` with a `u8 a` and a 3-bit `Mode` is E0869,
and its help names the field's width, `value[0, 3]` (ADR-072 ruling 17 on #2449).
The value is judged by the bits it carries the same way: a 4-bit field copied into
`Mode`, or `a[0, 4]`, is E0869 too. A field read into a variable is an unsigned value of the
field's own width: with a 12-bit `Field12`, `u8 y <- b.Field12` is E0869 (narrowing), and
`i8 x <- f.Mode` is E0869 (sign change).

### Positions

A context cell says which declaration encloses a diagnostic, not which part of
the statement it reports: `u32 a <- wide;` and `return wide;` in one function
share the cell `top-level function | same file`. E0810, E0868, E0869 and
E0959 therefore also declare a position table: each position a value
lands in must be reached by a fixture asserting that code, whatever context
the fixture is in.

<!-- MATRIX-POSITION code: E0868 -->

| Position                  | Severity |
| ------------------------- | -------- |
| declaration initializer   | error    |
| assignment                | error    |
| array element assignment  | error    |
| struct field assignment   | error    |
| compound assignment       | error    |
| return statement          | error    |
| call argument             | error    |
| array element initializer | error    |
| struct field initializer  | error    |
| ternary branch            | error    |
| cast operand              | warn     |
| range write               | warn     |

<!-- MATRIX-POSITION code: E0869 -->

| Position                  | Severity |
| ------------------------- | -------- |
| declaration initializer   | error    |
| assignment                | error    |
| array element assignment  | error    |
| struct field assignment   | error    |
| compound assignment       | error    |
| return statement          | error    |
| call argument             | error    |
| array element initializer | error    |
| struct field initializer  | error    |
| ternary branch            | error    |
| cast operand              | warn     |
| range write               | warn     |

<!-- MATRIX-POSITION code: E0810 -->

| Position                  | Severity |
| ------------------------- | -------- |
| declaration initializer   | warn     |
| assignment                | warn     |
| array element assignment  | warn     |
| struct field assignment   | warn     |
| compound assignment       | warn     |
| return statement          | warn     |
| call argument             | warn     |
| array element initializer | warn     |
| struct field initializer  | warn     |
| ternary branch            | warn     |
| cast operand              | warn     |
| range write               | warn     |

<!-- MATRIX-POSITION code: E0959 -->

| Position                  | Severity |
| ------------------------- | -------- |
| declaration initializer   | warn     |
| assignment                | warn     |
| array element assignment  | warn     |
| struct field assignment   | warn     |
| compound assignment       | warn     |
| return statement          | warn     |
| call argument             | warn     |
| array element initializer | warn     |
| struct field initializer  | warn     |
| ternary branch            | warn     |
| cast operand              | warn     |
| range write               | warn     |

<!-- MATRIX-SEVERITY code: E0978 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- | ----------------------------------------------------------------------------------------------------- |
| top-level function | same file               | error    |
| scope method       | same file               | warn     |
| global variable    | same file               | warn     |
| scope member       | same file               | warn     |
| for header         | same file               | warn     |
| top-level function | imported direct         | warn     |
| scope method       | imported direct         | warn     |
| global variable    | imported direct         | warn     |
| scope member       | imported direct         | warn     |
| for header         | imported direct         | warn     |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | warn     |
| global variable    | imported transitive     | warn     |
| scope member       | imported transitive     | warn     |
| for header         | imported transitive     | warn     |
| top-level function | exercised from one away | warn     |
| scope method       | exercised from one away | warn     |
| global variable    | exercised from one away | warn     |
| scope member       | exercised from one away | warn     |
| for header         | exercised from one away | warn     |
| top-level function | exercised through chain | warn     |
| scope method       | exercised through chain | warn     |
| global variable    | exercised through chain | warn     |
| scope member       | exercised through chain | warn     |
| for header         | exercised through chain | warn     | Each `error` cell has a fixture; each `warn` cell is reachable and is an obligation not yet asserted. |

E0978 is about the declaration of the array a whole value names, or of the
value a cast converts: an array or a string has no conversion to one value,
and a cast makes no string. A value lands wherever a declaration, an
assignment, a return or an argument writes one, so every context is in reach,
and an array is declared in an included file as readily as in this one.

`passed-type` is an argument whose operands name a type, where C or C++ takes
the parameter's type from the argument itself: behind `...`, in a call of a C
function declared without parameters, or where C++ picks the parameter from
the argument, which is where the functions of an overload set declare
different parameters for it, and a template's type parameter
([Positions without a destination](#positions-without-a-destination)). The
function is passed a value of the type the argument is evaluated at. With a
`wrap u8 a` holding 255, `f(a + 1)` passes a `u8` 0, a `u8` constant reaches
the overload that takes a `u8`, and `5u32` is passed as 32 bits where the
target's `unsigned int` has 16. An argument that every function of the set
declares the same parameter for has that parameter's type to take, as one
function's argument does: C++ picks between `at(uint16_t)` and
`at(uint16_t) const` by the object, so `store.at(a + 1)` passes 256.

<!-- MATRIX-SEVERITY rule: passed-type -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | off      |
| top-level function | same file               | off      |
| scope member       | same file               | off      |
| scope method       | same file               | off      |
| for header         | same file               | off      |
| global variable    | imported direct         | off      |
| top-level function | imported direct         | error    |
| scope member       | imported direct         | off      |
| scope method       | imported direct         | error    |
| for header         | imported direct         | error    |
| global variable    | imported transitive     | off      |
| top-level function | imported transitive     | error    |
| scope member       | imported transitive     | off      |
| scope method       | imported transitive     | error    |
| for header         | imported transitive     | error    |
| global variable    | exercised from one away | off      |
| top-level function | exercised from one away | warn     |
| scope member       | exercised from one away | off      |
| scope method       | exercised from one away | warn     |
| for header         | exercised from one away | warn     |
| global variable    | exercised through chain | off      |
| top-level function | exercised through chain | warn     |
| scope member       | exercised through chain | off      |
| scope method       | exercised through chain | warn     |
| for header         | exercised through chain | warn     |

error: the rule is about the declaration of the function called, which a C or
C++ header makes. The call can stand in a function, in a scope's method and in
a `for` header's declaration, and the header can be the file's own or one that
header includes. A call reaches the declarations the headers of its own file
make: a header that only another file of the program includes adds no overload.

off: the function is never declared in the file that calls it, so no call is
in the same file as its declaration, and a file-scope or scope member's
initializer holds no call (E0909).

warn: the rule can fire inside an included file that another file includes; no
fixture occupies those cells.

## References

### Vulnerability Research

- [CWE-681: Incorrect Conversion between Numeric Types](https://cwe.mitre.org/data/definitions/681.html)
- [CWE-195: Signed to Unsigned Conversion Error](https://cwe.mitre.org/data/definitions/195.html)
- [CWE-196: Unsigned to Signed Conversion Error](https://cwe.mitre.org/data/definitions/196.html)
- [InformIT: Type Conversion Vulnerabilities](https://www.informit.com/articles/article.aspx?p=686170&seqNum=6)
- [Feabhas: When Integers Go Bad](https://blog.feabhas.com/2014/10/vulnerabilities-in-c-when-integers-go-bad/)

### MISRA C Guidelines

- [SPARK for the MISRA C Developer: Enforcing Strong Typing](https://learn.adacore.com/courses/SPARK_for_the_MISRA_C_Developer/chapters/04_strong_typing.html)
- [PVS-Studio: V2572 - Narrowing Essential Type](https://pvs-studio.com/en/docs/warnings/v2572/)
- [MISRA C 2012 Rules Explained](https://www.codeant.ai/blogs/misra-c-2012-rules-examples-pdf)

### Related ADRs

- ADR-004: Register Bindings (for hardware access instead of pointer casts)
- ADR-007: Type-Aware Bit Indexing (for explicit bit extraction)
- ADR-044: Primitive Types (for overflow handling with clamp/wrap)
