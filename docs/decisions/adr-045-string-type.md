# ADR-045: Bounded String Type

**Status:** Implemented
**Date:** 2025-12-30
**Decision Makers:** cnx Language Design Team

## Context

Strings in embedded C are problematic:

1. **Dynamic allocation danger** - `malloc`-based strings cause fragmentation and OOM crashes
2. **Buffer overflows** - `strcpy` and `sprintf` are notorious security vulnerabilities
3. **No length tracking** - C strings require `strlen()` which traverses the entire string
4. **Null terminator confusion** - Developers constantly forget the +1 for null byte
5. **Inconsistent patterns** - Every embedded project reinvents string handling

CNX needs a string type that is:

- **Statically allocated** - No heap, no fragmentation (aligned with ADR-003)
- **Bounded** - Maximum capacity known at compile time
- **Safe** - No buffer overflows possible
- **Ergonomic** - Better developer experience than raw `char[]`
- **Optional** - Developers can still use `u8[]` if they prefer

---

## Research: How Other Languages Handle This

### Ada: Bounded_String

Ada's standard library provides `Bounded_String` for embedded use:

```ada
-- Ada bounded string: max 80 characters, always uses 80+ bytes
declare
   Name : Bounded_String(Max_Length => 80);
begin
   Name := To_Bounded_String("Hello");  -- Stores "Hello" in 80-byte container
   Put_Line(Length(Name));              -- 5 (current length)
end;
```

> "A Bounded-Length String type always allocates memory for the maximum permitted string length for the type."
> — [AdaCore: Standard Library Strings](https://learn.adacore.com/courses/intro-to-ada/chapters/standard_library_strings.html)

### Rust: heapless::String<N>

Rust's embedded ecosystem uses the `heapless` crate:

```rust
use heapless::String;

let mut s: String<64> = String::new();  // 64-byte capacity
s.push_str("Hello").unwrap();           // Returns Result (can fail if full)
println!("{}", s.len());                // 5 (current length)
println!("{}", s.capacity());           // 64 (max capacity)
```

> "All heapless data structures store their memory allocation inline and specify their capacity via their type parameter N."
> — [heapless crate documentation](https://docs.rs/heapless/latest/heapless/)

### Arduino: char[] Best Practice

Arduino documentation advises against `String` class for embedded:

```cpp
// BAD: Dynamic allocation
String name = "Hello";  // Heap allocates, causes fragmentation

// GOOD: Static char array
char name[64] = "Hello";  // Fixed memory, predictable
```

> "For these reasons you should always use character arrays (c strings) when you're using Arduino."
> — Arduino community best practices

---

## Decision

### Syntax: `string<N>`

CNX introduces a bounded string type where **N is the character capacity** (null terminator handled automatically):

```cnx
string<5> name <- "Hello";     // Holds 5 chars, transpiles to char[6]
string<256> buffer;            // Empty string, 256-char capacity
string<32> greeting <- "Hi!";  // Holds up to 32 chars
```

**Key insight:** The developer specifies character count, not byte count. CNX handles the null terminator automatically.

### Properties

| Property    | Returns               | Description          |
| ----------- | --------------------- | -------------------- |
| `.capacity` | Compile-time constant | Maximum capacity (N) |

A string's character count and storage size are length properties, defined in
[ADR-058](adr-058-explicit-length-properties.md).

```cnx
string<64> name <- "Hello";

u32 cap <- name.capacity;     // 64 (compile-time constant)
```

### Generated C

```cnx
string<5> name <- "Hello";
```

Transpiles to:

```c
char name[6] = "Hello";  // 5 + 1 for null terminator
```

Property access:

```cnx
u32 cap <- name.capacity;
```

Transpiles to:

```c
uint32_t cap = 5;             // Compile-time constant (character capacity)
```

---

## Detailed Design

### Capacity Rules Summary

All string operations are checked at **compile time** against capacity:

| Operation             | Rule                                          | Example                     |
| --------------------- | --------------------------------------------- | --------------------------- |
| Literal assignment    | literal's character count ≤ dest.capacity     | `string<5> s <- "Hello"` ✓  |
| Variable assignment   | src.capacity ≤ dest.capacity                  | `string<64> big <- small` ✓ |
| Concatenation         | src1.capacity + src2.capacity ≤ dest.capacity | `string<64> r <- a + b`     |
| Substring             | start + length ≤ src.capacity                 | `string<10> s <- src[0,10]` |
| Literal in expression | Tight capacity (its character count)          | `"Hello"` is `string<5>`    |

### Declaration and Initialization

```cnx
// With initializer - capacity must fit the literal
string<13> greeting <- "Hello, World!"; // 13 chars, transpiles to char[14]

// Without initializer (empty string)
string<256> buffer; // Initialized to "" (first byte = '\0')

// Read-only string with automatic sizing (no capacity needed!)
string VERSION <- "1.0.0"; // Automatically string<5>, transpiles to char[6]
```

**Generated C:**

```c
char greeting[14] = "Hello, World!";
char buffer[257] = "";
const char VERSION[6] = "1.0.0";
```

### Read-only String Type Inference

For a read-only `string` declaration (no `mut`, ADR-071) with a literal initializer, the capacity is **automatically calculated**:

```cnx
string VERSION <- "1.0.0"; // Inferred as string<5>
string APP_NAME <- "MyApp"; // Inferred as string<5>
string LONG_MSG <- "Hello!"; // Inferred as string<6>
```

This eliminates redundancy - you don't need to count characters for constants.

### String Literals Must Fit

String literals assigned to `string<N>` must fit within the capacity:

```cnx
string<5> ok <- "Hello";      // OK: "Hello" is exactly 5 chars
string<5> also_ok <- "Hi";    // OK: "Hi" is 2 chars, fits in 5
string<4> error <- "Hello";   // ERROR: "Hello" is 5 chars, exceeds capacity 4
```

**This is a compile-time error, not a warning.**

---

## Concatenation

CNX supports string concatenation with **compile-time capacity checking**:

```cnx
string<32> first <- "Hello";
string<32> second <- " World";
string<64> result <- first + second;  // OK: 64 >= 32 + 32
```

### String Literal Capacity

String literals have **tight capacity** - their capacity equals their character length:

```cnx
// "Hello" is string<5>, " World" is string<6>
string<11> result <- "Hello" + " World";  // OK: 11 >= 5 + 6

// Mixed literals and variables
string<32> greeting <- "Hello";
string<38> message <- greeting + " World";  // OK: 38 >= 32 + 6
```

This allows efficient concatenation with literals without over-allocating the destination.

`+` joins two strings, so a string beside a number is no concatenation:
`haystack + 1`, `2 + haystack` and `"hello" + n` are E0925, reported at the
string (#2348). Until then each was accepted at exit 0, and C read it as
arithmetic on the string's address.

### Capacity-Based Safety

The destination must have capacity >= sum of source capacities:

```cnx
string<32> a <- "Hi";
string<32> b <- "There";
string<50> too_small <- a + b;  // ERROR: 50 < 32 + 32 (64 required)
string<64> just_right <- a + b; // OK: 64 >= 32 + 32
```

**Why capacity-based, not content-based?**

Even though "Hi" + "There" = 7 characters, we check against the maximum possible (32 + 32 = 64). This is **memory safe** - the destination can never overflow regardless of what's actually stored in `a` and `b` at runtime.

### Generated C

```cnx
string<64> result <- a + b;
```

Transpiles to:

```c
char result[65] = "";  // 64 + 1 for null
cnx_string_copy(result, a, 64U);
{
    const uint32_t cnx_used = (uint32_t) strlen(result);
    cnx_string_copy(&result[cnx_used], b, 64U - cnx_used);
}
```

---

## Substring Extraction

CNX uses the same `[start, length]` syntax as bit indexing (ADR-007) for substrings:

```cnx
string<64> source <- "Hello, World!";
string<5> hello <- source[0, 5];     // "Hello" - 5 chars starting at index 0
string<6> world <- source[7, 6];     // "World!" - 6 chars starting at index 7
```

### Single Character Access

Single-index access is syntactic sugar for a 1-character substring:

```cnx
string<64> source <- "Hello";
string<1> ch <- source[0];    // Sugar for source[0, 1] -> "H"
```

**`s[0]` is equivalent to `s[0, 1]`** - both return a `string<1>` containing the character at that position.

Writing one character is a `string<1>` write (owner ruling, 2026-10-30, #1748):
`s[i] <-` is read as `s[i, 1] <-`, so every rule for a range write below holds for
it unchanged (owner ruling, 2026-11-05, #2385). It takes a character -- a char
literal or another string's character -- a string that fits one character, or an
integer split into a byte:

```cnx
mut string<8> s <- "hello";
s[0] <- 'j';      // OK: s is "jello"
s[0] <- "j";      // OK: the same write
s[0] <- "";       // OK: an empty string writes no character; s is unchanged
s[0] <- "jy";     // E0864: "jy" does not fit a string<1>
s[0] <- 106;      // OK: the byte 106, 'j', as s[0, 1] <- 106 writes it
s[0] <- true;     // E0928: a bool is none of these (MISRA C:2012 Rule 10.3)
```

A range write `s[i, n] <- value` takes a character, a string or an integer (owner
ruling, 2026-10-30, #2373). A character is written into the range's first
character. A string must fit `n` characters (E0864) and is copied in
character by character: `s[0, 2] <- "AB"` writes `'A'` and `'B'`. An integer is
split into bytes, least significant first: `s[0, 2] <- 0x4241` writes the
same two characters. Any other value is E0928.
Its start may be a runtime value, as one character's always could (owner ruling,
2026-11-05), and is read once; its length must fold. A start that folds is
bounds-checked against the string's `char[N + 1]` (E0860), one character's too.
A string shorter than the range writes only its own characters, and the rest of
the range is left as it was (owner ruling, 2026-11-04): in `"hello"`, `s[0, 4] <- t`
with `t` holding `"je"` gives `"jello"`. A concatenation is copied the same way:
`s[0, 4] <- "j" + "e"` also gives `"jello"`.
A string source other than a literal is evaluated once and built whole before
any character is written (MISRA C:2012 Rule 19.1), so a source that overlaps the range copies
correctly: in `"abcdefgh"`, `s[1, 3] <- s[0, 3]` writes `'a'`, `'b'`, `'c'`
into positions 1 to 3, though each write overwrites a character a later one reads.

### Character Operands (MISRA C:2012 Rule 10.1)

A character -- a string element, a char literal, a C `char` -- takes only binary `+` and `-` and the comparisons. Under `*`, `/`, `%`, `&`, `|`, `^`, `<<`, `>>`, a prefix `-` or `~`, or the compound form of one of these, it is E0925; a cast to an integer type is the fix (#2347 review, owner ruling 2026-10-25: "MISRA always wins, so cast required as per 10.1").

```cnx
string<8> s <- "A1";
u8 hi <- s[0] >> 4;        // E0925
u8 ok <- (u8)s[0] >> 4;    // OK
u8 d <- s[0] - '0';        // OK: binary - takes a char
```

### Bounds Checking (Capacity-Based)

Substring bounds are checked against the **source capacity**, not the current content length. This ensures:

- Compile-time verification (capacity is always known)
- Zero runtime overhead
- Memory safety (never reads past allocated memory)

```cnx
string<64> source <- "Hello";  // Capacity: 64, content: 5 chars

string<10> sub1 <- source[0, 10];   // OK: 0 + 10 ≤ 64 (capacity)
string<10> sub2 <- source[60, 10];  // ERROR: 60 + 10 > 64 (exceeds capacity)
string<5> sub3 <- source[64, 5];    // ERROR: 64 + 5 > 64 (start beyond capacity)
```

**Note:** Reading within capacity but beyond actual content may return null bytes (ASCII zero from initialization). This is memory-safe but semantically the developer's responsibility.

### Substring Concatenation

```cnx
string<32> a <- "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";  // 32 A's
string<32> b <- "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";  // 32 B's

// Take first half of a, second half of b
string<32> result <- a[0, 16] + b[16, 16];  // OK: 16 + 16 = 32
```

### Generated C

```cnx
string<5> hello <- source[0, 5];
```

Transpiles to:

```c
char hello[6] = "";
cnx_string_copy(hello, source + 0, 5U);
```

---

## Safety Features

### Compile-Time Errors (Not Warnings)

CNX enforces strict compile-time safety. These are **errors**, not warnings:

| Situation               | Error                                                                             |
| ----------------------- | --------------------------------------------------------------------------------- |
| Literal too long        | `ERROR: String literal "Hello" (5 chars) exceeds string<4> capacity`              |
| Concatenation overflow  | `ERROR: Concatenation requires capacity 64, but string<50> only has 50`           |
| Assignment from larger  | `ERROR: Cannot assign string<64> to string<32> (potential truncation)`            |
| Substring out of bounds | `ERROR: Substring [60,10] exceeds source capacity 64`                             |
| In-place concatenation  | `ERROR: Self-referential concat: 64 < 64 + 6`                                     |
| Not a string            | `error[E0923]: A value that is not a string cannot be assigned to string<8>: 'n'` |

```cnx
string<4> s <- "Hello";           // ERROR: 5 > 4
string<32> a;
string<64> b;
a <- b;                           // ERROR: potential truncation (64 > 32)
string<50> c <- a + b;            // ERROR: 32 + 64 = 96 > 50
string<10> d <- b[60, 10];        // ERROR: 60 + 10 > 64
b <- b + "!";                     // ERROR: 64 < 64 + 1
```

Only a string lands in a `string<N>`: a literal, another string, a
concatenation, a substring, or a C string (a `char*` or a `char[]`). Anything
else -- an integer, a float or its bits, a bool, a char, an enum, a struct or
an array -- is E0923, as a declaration's initializer, an assignment's value or
an argument (#1634). Until then each was accepted at exit 0 and emitted as the
string copy, which C reads as an address. A string array's list element is
ADR-035's E0866, which takes only a string literal there (#2195). E0914
(ADR-024) is the other direction. A declaration's copy is decided by the
`string<N>` it declares, as
an assignment's is by its target: every initializer but a literal, a
concatenation and a substring is copied in.

A value written whole into a `string<N>` has one of four forms, decided once
for a declaration and an assignment alike (#1257), parentheses looked through
(#2232): a literal, one string copied in, a substring, or a concatenation of
two or more parts (#1954), each part a whole string or a substring. A
substring's source may be any string -- a field, an element or a `this.`
member (#2223, #2237). The capacity rules above hold for an assignment as for
a declaration (#2191): its value is E0864 when it may not fit. An assignment
builds a concatenation or a substring in a temporary and then copies it in,
so a part may read the string written (`message <- message[0, 58] + " World"`).
A substring contributes at most its length, and never more than the space left in
the string it is written into.
A substring's length is a compile-time constant -- a literal or a constant --
wherever the substring is read (#2240): a run-time length is E0922, because
what it copies could not be checked to fit. Its start may be computed at run
time.
An argument is written into its `string<N>` parameter, so the same rules hold
there (#2239): a value that may not fit the parameter is E0864, and a
concatenation or a substring is built into a `string<N>` before the call.
A struct initializer's `string<N>` field is written the same way (#2236): its
value is E0864 when it may not fit, and inside a function it is copied into
the field like any string. At file scope only a literal can initialize one
(E0863), for the reason a file-scope string takes only a literal.

| Code  | Reported when                                                                     | Asserted by                                                                                                                                                                                                  |
| ----- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| E0862 | A string's capacity cannot be determined: none written, and none inferable        | `tests/adr-045/string-error-const-no-init.test.cnx`, `tests/adr-045/string-error-uncovered-forms.test.cnx`, `tests/adr-045/string-syntax-rules-*.test.cnx`                                                   |
| E0863 | A string, or a string field, at file scope is initialized by other than a literal | `tests/adr-045/string-error-init-global.test.cnx`, `tests/adr-045/string-imported-global-error.test.cnx`, `tests/adr-045/string-syntax-rules-*.test.cnx`                                                     |
| E0864 | A value written into a `string<N>` may not fit its capacity                       | `tests/adr-045/string-error-overflow.test.cnx`, `tests/adr-045/string-error-in-scope.test.cnx`, `tests/adr-045/string-fit-rules-imported-*.test.cnx`, `tests/adr-045/string-fit-rules-for-header-*.test.cnx` |
| E0947 | A string built for a C `char*` parameter has a part of unknown length             | `tests/bugs/issue-2348-cstring-operand/c-pointer-unknown-length.test.cnx`                                                                                                                                    |
| E0948 | A string built for a C `char*` parameter of a function that returns a pointer     | `tests/bugs/issue-2348-cstring-operand/c-pointer-result.test.cnx`                                                                                                                                            |
| E0865 | A substring's bounds exceed its source's capacity                                 | `tests/adr-045/string-error-substring-bounds.test.cnx`, `tests/adr-045/string-fit-rules-*.test.cnx`                                                                                                          |

### No Silent Truncation

Unlike C's `strncpy`, CNX **never silently truncates**. If data might not fit, it's a compile error.

To explicitly truncate, use substring:

```cnx
string<64> long_string <- "This is a very long string";
string<8> short <- long_string[0, 8];  // Explicit: take first 8 chars
```

### Small-to-Large Assignment

Assigning a smaller-capacity string to a larger-capacity destination is allowed:

```cnx
string<32> small <- "Hello";
string<64> big <- small;  // OK: 64 >= 32, copies content, null-fills remaining bytes
```

The destination's remaining bytes are initialized to ASCII zero (null bytes) for safety. This ensures `strlen()` returns the correct content length.

### In-Place Concatenation

Self-referential concatenation is a **compile error** because capacity math fails:

```cnx
mut string<64> message <- "Hello";
message <- message + " World"; // ERROR: 64 < 64 + 6 (capacity check fails)
```

To append to a string, use explicit substring to manage bounds:

```cnx
mut string<64> message <- "Hello";
message <- message[0, 58] + " World"; // OK: 64 >= 58 + 6
```

This forces the developer to consciously manage string bounds rather than risk silent overflow.

A declaration's own initializer is different: it cannot name the string at all.
The string is defined once its declaration closes (ADR-030), so both
`string<32> s <- s + "x";` and `string<32> s <- s[0, 2];` are E0427, `'s' is
not defined`, before any capacity is compared (#1643). They had emitted a read
of the uninitialized buffer, and an overlapping `strncpy(s, s + 0, 2)`.

---

## Comparison

String comparison uses standard `strcmp`:

```cnx
string<32> a <- "Hello";
string<64> b <- "Hello";

if (a = b) {       // strcmp(a, b) == 0
    // Equal content
}

if (a != b) {      // strcmp(a, b) != 0
    // Different content
}

if (a < b) {       // strcmp(a, b) < 0
    // a sorts before b
}
```

**`<`, `>`, `<=` and `>=` order strings by content** (#1956, owner ruling 2026-11-19: "if misra 10.1 forbids them, then yes A, otherwise B", B being ordering by content). `a < b` is `strcmp(a, b) < 0`, and `>`, `<=` and `>=` compare `strcmp`'s result with 0 the same way. Before #1191 added E0925, `"a" < "b"` had compared two addresses in C. MISRA C:2012 Rule 10.1 does not forbid this: it governs operands of an essential type (Boolean, character, signed, unsigned, enum, floating), and a string, a `char` array or pointer, has none. Ordering pointers is Rule 18.3's, and `strcmp(a, b) < 0` orders two `int`s, not pointers. The operands are those of `=`: two C strings are ordered by content too, and anything else beside a string is E0929 (`'n' is a u32, not a string`). An ordering is not chained (`a < b < c` is E0807, as for numbers). Every other operator except `+` is still E0925 on a string, citing this ADR rather than Rule 10.1.

**A string is compared only with a string** (#2017). Either side of `=` or `!=` may be a string: a `string<N>`, a string literal, or a C string (a `char*` or a `char[]`), which cnx treats as a string. Two C strings compare by content too: `name != other` is `strcmp(name, other) != 0`, not an address comparison; a C string beside `NULL` stays a null check (ADR-046). Anything else beside a string is E0929, which names its type -- `'x' is a u32, not a string` -- because it would be handed to `strcmp`: with `u32 x`, `x = "abc"` had emitted `strcmp(x, "abc") == 0`, which the C compiler rejects. A value whose type cnx cannot read, such as an unreadable header macro, is left to the C compiler. No MISRA C:2012 rule governs comparing a string, so E0929 cites this ADR (CLAUDE.md: a standard is cited only where one of its rules directly applies).

**A string comparison has exactly two operands** (#1373, owner-approved approach: reject the chain rather than generate it). `a = b = c` is `(a = b) = c` (ADR-001), so anything past a string pair would be compared with that pair's bool. It is E0929 whatever it is; `a = b = c` had emitted `strcmp(a, b) == 0` and dropped `c`. E0929 names the chain and the bool -- `'a = b = c' compares the bool 'a = b' with the string 'c'` -- and, where every operand is a string, suggests each adjacent pair as written, joined with `&&`: `(a = b) && (b = c)`, and `(a = b) && (b != c)` for `a = b != c`. E0810 and E0807 suggest the same pairs for an integer chain. A bool literal past a string pair suggests the pair it likely meant: `a = b = true` and `a != b = false` mean `a = b`. If the bool comparison is meant, write it out with parentheses:

```cnx
if ((a = b) && (b = c)) { }   // strcmp(a, b) == 0 && strcmp(b, c) == 0
bool same <- (a = b) = p;     // (strcmp(a, b) == 0) == p
if (a = b = c) { }            // E0929: did you mean '(a = b) && (b = c)'?
if (a = b = true) { }         // E0929: did you mean 'a = b'?
```

The diagnostic is reported at the comparison before the extra operand, `a = b`, which is where `(a = b) = c` reports a string beside its bool.

---

## Optional Feature

**Important:** The `string` type is completely optional in CNX. Developers are free to continue using `u8[]` for string handling if they prefer:

```cnx
// Using string type (recommended)
string<64> message <- "Hello";

// Using u8 array (also valid)
u8[65] message <- "Hello";  // Must manually account for null terminator
```

The `string` type provides safety and ergonomics, but `u8[]` remains available for:

- Legacy code compatibility
- Manual memory layout control
- Interop with specific C APIs

---

## Interaction with Other Features

### Null State (ADR-015)

Strings are never null in CNX - they're always valid arrays:

```cnx
string<64> name;    // Empty string "", not null
```

### C Interoperability (ADR-010)

Strings can be passed to C functions expecting `char*` or `const char*`:

```cnx
string<64> message <- "Hello";
printf("%s\n", message);        // Works: string<N> is a char[]
```

A concatenation or a substring passed to a C parameter that points to `char`
-- `const char*`, a typedef of one such as `text_t`, or a `const char[]`
parameter, which C passes as a pointer -- is built into a temporary string
before the call, as one passed to a `string<N>` parameter is (#2239), at the
sum of its parts' capacities: a literal's length, a `string<N>`'s `N`, a
substring's length (#2348 review). Every overload the call reaches is judged.
A parameter that is not const, such as `char*`, would write the temporary
and lose the write, so it is E0915, as for a `mut` cnx parameter (ADR-071
Decision 2).
Until then `strcmp(s + "!", "hello!")` reached C as pointer addition, and
`strlen(s + s[0])` compiled as pointer arithmetic. A part whose length cnx
cannot see, such as main's unsized `string args[]` element, is E0947; copy it
into a `string<N>` first.

The temporary lives as long as its block, so a C function that returns a
pointer that can point at characters -- to `char` of any sign or to `void`,
or a typedef of one -- such as `strstr` or `strchr`, may return one into it:
passing it a built string is E0948. A `FILE*` from `fopen` cannot, so
`fopen(stem + ".txt", "r")` is built. A `for` update runs on every pass with
nothing written before it, so a string built there would be built once,
before the loop, and is E0715 (#2402); a `for` init runs once, and builds it
there. In the right operand of an `&&` or `||`, or in one arm
of a ternary, the string is built only when that operand or arm runs. A
substring's bounds stay within its source here as in a `string<N>` write
(E0865), and so do a compared substring's.

```cnx
string<8> s <- "hello";
i32 same <- strcmp(s + "!", "hello!");  // built into a char[10] first
u64 n <- strlen(args[0] + "!");         // ERROR E0947: length of args[0] not known
cstring c_at <- strstr(s + "!", "o");   // ERROR E0948: c_at may point into the temporary
chars_upper(s + "!");                   // ERROR E0915: chars_upper takes char*
i32 far <- strcmp(s[6, 4], "x");        // ERROR E0865: bounds exceed string<8>
```

### Read-only by Default (ADR-071, which supersedes ADR-013)

```cnx
string VERSION <- "1.0.0"; // Immutable, auto-sized
```

Transpiles to:

```c
const char VERSION[6] = "1.0.0";
```

### Arrays of Strings

```cnx
string<32>[10] names;    // Array of 10 strings, each up to 32 chars
```

Transpiles to:

```c
char names[10][33];  // 32 + 1 for null terminator each
```

### Returning a String (owner ruling, 2026-11-13, #1209)

C cannot return an array, and a pointer to a local outlives nothing, so a
function that returns `string<N>` takes its caller's buffer instead. The
buffer outlives the call, so a local, a module variable and a scope member are
all safe to return, and the copy is bounded:

```cnx
string<16> greet() {
    string<16> s <- "hi";
    return s;
}
u32 main() {
    string<16> a <- greet();
    string<32> b <- greet() + "!";
}
```

```c
void greet(char cnx_return[17]) {
    const char s[17] = "hi";
    cnx_string_copy(cnx_return, s, 16U);
    return;
}
int main(void) {
    char a[17] = "";
    greet(a);
    char cnx_tmp0[17] = {0};
    greet(cnx_tmp0);
    /* ...b is built from cnx_tmp0 and "!"... */
}
```

A declaration of exactly the return type is filled in place: nothing the call
reads can be the variable, which is defined once its declaration closes. Every
other use fills a temporary of the return type, which is then copied into a
wider declaration or an assignment, concatenated, or passed as an argument. An
assignment is never filled in place, so `c <- twice(c)` cannot build into `c`
while still reading it. The header declares `void greet(char cnx_return[17]);`, so a C
caller passes the buffer. This had emitted `char[17] greet(void);`, which is
not C. ADR-035 gives an array return the same lowering. Fixtures:
`tests/bugs/issue-1209-string-array-return/`.

A `volatile` or `atomic` declaration is not filled in place either: the
buffer parameter is not volatile, so the call fills a temporary that is copied
in. A ternary whose arm is such a call fills one buffer declared before its
`if`, wide enough for either arm: the chosen arm's call fills it in place, and
an arm that is not a call is copied in, so the value outlives the branch that
set it and only the chosen arm's function runs. An arm that is a
concatenation or a substring is built the same way (#2263): a ternary written
whole into a `string<N>` with such an arm fills one buffer of the write's
capacity (not yet for an argument in a `for` update: #2529), the built arm built into it from its parts and the other copied in,
since as one C expression neither arm is a string (`a + b` is pointer
arithmetic). Each arm is checked against that capacity, so either may be
E0864. Fixtures: `tests/bugs/issue-2263-ternary-built-arm/`. A return type states its
capacity, since a return has no literal to infer one from: `string greet()` is
E0862.

### A `for` Header (ADR-036)

A `for` header declares one scalar loop variable, and a string is a `char`
array in C, so a string declared there, sized or unsized, is E0917. Declare it
before the loop (owner ruling on #1823, 2026-10-18):

```cnx
for (string<8> s <- "ab"; n < 1; n <- n + 1) { }  // E0917
```

---

## Trade-offs

### Advantages

1. **No heap allocation** - Memory usage known at compile time
2. **Safe by default** - No buffer overflows, no silent truncation
3. **Null terminator handled** - Developer specifies chars, not bytes
4. **Familiar syntax** - Generic-style `string<N>` is intuitive
5. **C compatible** - Just a `char[]` underneath
6. **Ergonomic** - `.capacity`, and ADR-058's length properties
7. **Read-only inference** - No need to count chars for constants
8. **Optional** - Can still use `u8[]` if preferred

### Disadvantages

1. **Memory overhead** - Always allocates max capacity + 1
2. **Fixed size** - Cannot grow beyond capacity
3. **Runtime length** - the character count requires a `strlen()` call
4. **Strict errors** - May require explicit substring for truncation

### Why Not Track Length at Runtime?

Some languages store length alongside the string:

```c
struct String {
    char data[N];
    size_t length;
};
```

We chose not to for:

1. **C compatibility** - `char[]` works with all C functions
2. **Simplicity** - No struct overhead
3. **Memory** - Saves a `size_t` per string
4. **Predictability** - Matches what embedded developers expect

The trade-off is that the character count requires calling `strlen()`.

---

## Implementation Notes

### Grammar Changes

Add `string` as a type with optional generic capacity:

```antlr
type
    : primitiveType
    | 'string' '<' INTEGER '>'    // Sized string
    | 'string'                    // Read-only, capacity inferred
    | customType
    ;
```

### Code Generator Changes

1. Detect `string<N>` type declarations
2. Generate `char name[N+1]` for declarations (add 1 for null)
3. For a read-only `string` with a literal, infer N from literal length
4. Generate `cnx_string_copy()`, which stops at the capacity and terminates there, for every copy, substring and concatenation part (#2207, #1902)
5. Generate `strlen()` for the character count (ADR-058)
6. Generate compile-time constant N for `.capacity`
7. Validate concatenation: dest.capacity >= src1.capacity + src2.capacity
8. Validate assignment: dest.capacity >= src.capacity
9. Generate substring extraction with bounds checking

### Required C Headers

```c
#include <string.h>   // For strlen, strcmp
```

---

## Success Criteria

1. `string<5> s <- "Hello"` transpiles to `char s[6] = "Hello"`
2. `.capacity` returns compile-time constant N (character count)
3. Literal overflow is a **compile error**
4. Truncation on assignment is a **compile error**
5. Concatenation capacity mismatch is a **compile error**
6. A read-only `string X <- "lit"` auto-sizes to literal length
7. Substring `s[start, len]` extracts substring safely
8. Strings work with C standard library functions
9. No heap allocation ever
10. `u8[]` remains available as alternative

---

## Future Work

- **String formatting** - `string.format()` or similar
- **Unicode considerations** - Currently assumes ASCII/single-byte
- **String methods** - `.trim()`, `.upper()`, `.lower()`, etc.

---

## Diagnostics: the storage properties

| Code  | Reported when                                               | Asserted by                                                                                          |
| ----- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| E0887 | `.capacity` or `.size` is asked of something with no buffer | `tests/adr-045/string-storage-properties-error.test.cnx`, `tests/adr-045/string-property-*.test.cnx` |

`.capacity` is the declared `N` and `.size` is that plus the null terminator.
Both describe the BUFFER a string is, so neither has an answer for a scalar or
an array -- an array's length is `.type_element_count`, and a value's size in bytes
is `.type_byte_length` (ADR-058).

As with those, the name is only a property when it names nothing else: a scope
variable may be called `capacity`.

## Scope-context matrix

Declared for the string DECLARATION rules #1322 moved out of codegen: the
declaration must state a capacity that can be determined, a string at file scope
may only be initialized by a literal, the initializer must fit, a substring's
bounds must stay within its source, and a string array's initializer must match
its declaration.

<!-- MATRIX-SEVERITY code: E0862 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | error    |
| scope member       | same file               | error    |
| top-level function | imported direct         | off      |
| scope method       | imported direct         | off      |
| global variable    | imported direct         | off      |
| scope member       | imported direct         | off      |
| top-level function | imported transitive     | off      |
| scope method       | imported transitive     | off      |
| global variable    | imported transitive     | off      |
| scope member       | imported transitive     | off      |
| for header         | same file               | off      |
| for header         | imported direct         | off      |
| for header         | imported transitive     | off      |
| global variable    | exercised from one away | warn     |
| top-level function | exercised from one away | warn     |
| scope member       | exercised from one away | warn     |
| scope method       | exercised from one away | warn     |
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | warn     |
| top-level function | exercised through chain | warn     |
| scope member       | exercised through chain | warn     |
| scope method       | exercised through chain | warn     |
| for header         | exercised through chain | off      |

#1402: the imported columns measure the include hops to the declaration a diagnostic or provenance site is about. E0862 is decided as the declaration is parsed, from its missing capacity, so it cannot occupy one; its cross-file case is the provider side.

off: E0862 judges a string declaration, and a `for` header cannot declare a string: one there is E0917 (ADR-036).

<!-- MATRIX-SEVERITY code: E0863 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | off      |
| scope method       | same file               | off      |
| global variable    | same file               | error    |
| scope member       | same file               | error    |
| top-level function | imported direct         | off      |
| scope method       | imported direct         | off      |
| global variable    | imported direct         | off      |
| scope member       | imported direct         | off      |
| top-level function | imported transitive     | off      |
| scope method       | imported transitive     | off      |
| global variable    | imported transitive     | off      |
| scope member       | imported transitive     | off      |
| for header         | same file               | off      |
| for header         | imported direct         | off      |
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

#1402: the imported columns measure the include hops to the declaration a diagnostic or provenance site is about. E0863 is decided as the declaration is parsed, from its non-literal file-scope initializer, so it cannot occupy one; its cross-file case is the provider side.

off: E0863 is a file-scope rule; inside a function or method a string may be copied, concatenated or sliced, and a string declared in a `for` header is E0917 (ADR-036).

<!-- MATRIX-SEVERITY code: E0864 -->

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

#1402: the imported columns measure the include hops to the declaration a diagnostic is about. E0864 is about the `string<N>` the value is written into. In a for header that is always the declaration being initialized, in the file being transpiled, so those cells cannot be occupied; a global variable or a scope member reaches an imported one through a struct literal's field (`string-field-imported-*-error`, #1402 review).

<!-- MATRIX-SEVERITY code: E0865 -->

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

<!-- MATRIX-SEVERITY code: E0887 -->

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

A string declaration is a DECLARATION, so unlike a statement rule it reaches all
four same-file contexts.
A `for` header cannot declare a string (E0917), but its loop variable's
initializer can pass one to a `string<N>` parameter or ask a storage property,
so E0864, E0865 and E0887 reach it too.

The imported columns matter because the rules compare a destination's capacity
against a SOURCE's, and the source may be declared in another file. A check
reading only the file in front of it finds no capacity there, and an unknown
capacity correctly never rejects -- so the rule would go quiet across an
include rather than fail. Two of the imported cells are `error` and occupied;
the scope contexts are `off` as a stated obligation, not a claim they cannot
exist.

E0922 is stated in [Compile-Time Errors](#compile-time-errors-not-warnings): a substring's length is a compile-time constant.

<!-- MATRIX-SEVERITY code: E0922 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | warn     |
| top-level function | same file               | warn     |
| scope member       | same file               | warn     |
| scope method       | same file               | warn     |
| for header         | same file               | warn     |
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

off: `imported direct` and `imported transitive`. Those columns count the include hops to the declaration a diagnostic is about. cnx@0.4.1 reports E0922 at the substring's length and names no declaration, so no fixture can occupy them. A substring in an included file is the provider side. Each other cell is `warn`: this ADR claims none of them impossible, so each is an obligation.

E0923 is stated in [Compile-Time Errors](#compile-time-errors-not-warnings): only a string lands in a `string<N>`.

<!-- MATRIX-SEVERITY code: E0923 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | warn     |
| top-level function | same file               | warn     |
| scope member       | same file               | warn     |
| scope method       | same file               | warn     |
| for header         | same file               | warn     |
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

off: `imported direct` and `imported transitive`. Those columns count the include hops to the declaration a diagnostic is about. cnx@0.4.1 reports E0923 at the value and names no declaration, so no fixture can occupy them. A value in an included file is the provider side. Each other cell is `warn`: this ADR claims none of them impossible, so each is an obligation.

E0928 is stated in [Single Character Access](#single-character-access): a character write takes a character, a string or an integer.

<!-- MATRIX-SEVERITY code: E0928 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | warn     |
| top-level function | same file               | warn     |
| scope member       | same file               | warn     |
| scope method       | same file               | warn     |
| for header         | same file               | warn     |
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

off: `imported direct` and `imported transitive`. Those columns count the include hops to the declaration a diagnostic is about. cnx@0.4.1 reports E0928 at the value written and names no declaration, so no fixture can occupy them. A character write in an included file is the provider side. Each other cell is `warn`: this ADR claims none of them impossible, so each is an obligation.

E0929 is stated in [Comparison](#comparison): a string is compared only with a string, and only with one.

<!-- MATRIX-SEVERITY code: E0929 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | error    |
| top-level function | same file               | error    |
| scope member       | same file               | error    |
| scope method       | same file               | error    |
| for header         | same file               | error    |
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

No cell is `off`: a string comparison stands in every context, as the same-file cells show, and this ADR claims no other cell impossible.

<!-- MATRIX-SEVERITY code: E0947 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | off      |
| scope member       | same file               | off      |
| for header         | same file               | error    |
| top-level function | imported direct         | off      |
| scope method       | imported direct         | off      |
| global variable    | imported direct         | off      |
| scope member       | imported direct         | off      |
| for header         | imported direct         | off      |
| top-level function | imported transitive     | off      |
| scope method       | imported transitive     | off      |
| global variable    | imported transitive     | off      |
| scope member       | imported transitive     | off      |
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

<!-- MATRIX-SEVERITY code: E0948 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | error    |
| scope member       | same file               | error    |
| for header         | same file               | error    |
| top-level function | imported direct         | off      |
| scope method       | imported direct         | off      |
| global variable    | imported direct         | off      |
| scope member       | imported direct         | off      |
| for header         | imported direct         | off      |
| top-level function | imported transitive     | off      |
| scope method       | imported transitive     | off      |
| global variable    | imported transitive     | off      |
| scope member       | imported transitive     | off      |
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

E0947 and E0948 are about a C call's argument, and a call's argument is built
into its temporary wherever the call is: a statement, a `for` header's init,
and for E0948 a global's, a scope member's or a `for` header's declaration,
where the returned pointer would outlive the built string too. A global's or
a scope member's initializer holds no unsized string, so E0947 is `off` there.
The imported cells are `off`: E0947 is about a part whose length is not in its
type at all, which no include changes, and E0948 is about the C function,
which a C header declares rather than a cnx include (#2348 review).

### The bounded copy

A write of a whole `string<N>` -- a variable, a field, an element, through any
path -- is a bounded copy of at most `N` characters followed by the terminator,
decided from the type the target writes and not from how it is spelled (#1731).
It must not depend on which file declared the string: a function or a scope
method writing a scope member declared one or two includes away makes the same
copy as one declared beside it (#1595).

This rule has its own matrix, so only the copy's fixtures occupy it and they
cannot stand in for the declaration rules' fixtures above. A write is a
statement, so it reaches only the two contexts that hold statements: a `for`
header's update cannot hold the copy (E0715, ADR-068), and a declaration's
initializer belongs to the declaration rules.

<!-- MATRIX-SEVERITY rule: string-copy -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | error    |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | error    |
| top-level function | exercised from one away | warn     |
| scope method       | exercised from one away | warn     |
| top-level function | exercised through chain | warn     |
| scope method       | exercised through chain | warn     |

## References

- ADR-003: Static Memory Allocation - Research on bounded strings in Ada, Rust
- ADR-007: Type-Aware Bit Indexing - Substring syntax inspiration `[start, length]`
- [Ada Bounded_String](https://learn.adacore.com/courses/intro-to-ada/chapters/standard_library_strings.html)
- [Rust heapless::String](https://docs.rs/heapless/latest/heapless/struct.String.html)
- [MISRA C string handling guidelines](https://www.misra.org.uk/)
- [Arduino String class problems](https://arduino.stackexchange.com/questions/1013/how-do-i-split-an-incoming-string)
- [Feabhas: Working with Strings in Embedded C++](https://blog.feabhas.com/2022/02/working-with-strings-in-embedded-c/)
