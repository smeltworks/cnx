# ADR-046: Nullable C Interop with c\_ Prefix

**Status:** Accepted (was Implemented; it declares no test matrix yet, which #1406 tracks. Owner ruling on #1933, 2026-10-17)
**Date:** 2026-01-19
**Implemented:** 2026-01-19 (v0.1.12)
**Supersedes:** ADR-047 (NULL Keyword for C Library Interop)

## Context

cnx eliminates null bugs by design for native types through:

- ADR-003: No dynamic allocation (no malloc/free)
- ADR-006: No pointer arithmetic or reassignment
- ADR-015: Zero initialization + init-before-use checks
- ADR-039: Null safety is emergent from these constraints

However, ADR-047's approach to C library interop was too restrictive:

- Could not store nullable returns in variables (E0904)
- Functions like `fopen`, `getenv` were forbidden (E0902)
- Required awkward inline-only patterns: `if (fgets(...) != C_NULL)`
- Created conflicts with MISRA Rule 13.5 (E0702) requiring special exemptions

## Decision

**Allow nullable C pointer types with a mandatory `c_` prefix.**

The `c_` prefix signals to both compiler and reader: "this variable holds a C pointer that may be NULL."

### Core Rules

1. Variables storing nullable C pointer returns must use the `c_` prefix
2. NULL comparisons are allowed only for `c_` prefixed variables and C function
   pointers (#2559)
3. cnx native types (`string`, `u32`, arrays, structs) remain non-nullable
4. Compiler enforces correct prefix usage and NULL checks before use

### Valid Code

```cnx
#include <stdio.h>

// Nullable C return - requires c_ prefix
FILE c_file <- fopen("data.txt", "r");
if (c_file != C_NULL) {
    string<256> line;
    while (fgets(line, line.size, c_file) != C_NULL) {
        printf("%s", line);
    }
    fclose(c_file);
}

// Non-nullable cnx variable - no prefix, never null
string<64> buffer <- "";  // Never null, and defined before any read (ADR-015)
```

### When c\_ Prefix is Required

| Scenario                         | Prefix Required? |
| -------------------------------- | ---------------- |
| C function returning pointer     | Yes              |
| C function returning int/value   | No               |
| C struct with pointer members    | Yes              |
| C struct with only value members | No               |
| cnx native types                 | No (forbidden)   |

### Struct Member Access

The `c_` prefix goes on the variable, not member access:

```cnx
// C header: typedef struct { char* name; int id; } Customer;
Customer c_customer <- get_customer(42);

if (c_customer != C_NULL) {
    if (c_customer.name != C_NULL) {  // Member access is normal
        printf("Name: %s", c_customer.name);
    }
}
```

### Where a NULL Check Holds

A NULL check holds where its condition decided control reached (#2348
review). Two shapes still hold it further, and are open: a check made before
a loop, in a later pass after the body reassigns the variable (#2524), and a
guard clause on an inner `c_` local, for an outer one of the same name
(#2525). `c_x != C_NULL` holds in the body of an `if` or `while` it
is the condition of, on the right of an `&&` it is the left of, and in the
first branch of a ternary. `c_x = C_NULL` holds the other way round: on the
right of an `||`, in an `else`, in a ternary's second branch, and, as a guard
clause, after an `if` with no `else` whose body returns on every path: a
`return` inside a loop may never run, so it makes no guard clause. A guard
clause inside a branch, a `for`, `while` or `forever` loop, or a switch holds
only inside it, since a path may skip it; a do-while body runs at least once,
so a guard at its top level holds after the loop. A true `&&` holds
each of its operands' checks and a false `||` each of its operands', so one
condition checks several variables; a `!` turns its operand's around, and so
do `x = false` and `x != true`, E0701's spelling of `!x`, while `x = true` and
`x != false` are `x`.

```cnx
cstring c_a <- strstr(haystack, "lo");
cstring c_b <- strstr(haystack, "he");
bool hasText <- c_a != C_NULL && strlen(c_a) > 0;        // OK
u64 length <- (c_a = C_NULL) ? 0 : strlen(c_a);         // OK
if (c_a != C_NULL && c_b != C_NULL) {
    n <- strlen(c_a) + strlen(c_b);                    // OK: both checked
} else {
    n <- strlen(c_a);                                  // ERROR E0908
}
n <- strlen(c_a);                                      // ERROR E0908
if (c_a = C_NULL || c_b = C_NULL) {
    return;
}
n <- strlen(c_a) + strlen(c_b);                        // OK: guard clause
```

Until then only a whole `if` or `while` condition of exactly `c_x != NULL`
or `c_x = NULL` checked anything, `c_a != NULL && strlen(c_a) > 0` was E0908,
and an `if (c_a != NULL)` left `c_a` checked in its `else` and after it.

### Calling Through a C Function Pointer

A value of a C function-pointer type can be NULL, so a call through one needs
a `C_NULL` check first, under the rules above for where a check holds. That is
a header variable, whether a typedef spells its type (`getter_t h_getter`) or
it is written inline (`float (*h_inline)(void)`), an element of an array of
them (`h_ops[1]`), a C struct field (`h_ops.get`), and a cnx variable or
parameter of a C function-pointer typedef. It is compared with `C_NULL` as it
is written, with no `c_` prefix, since C named it; a call before the check is
E0908. A check holds for the place as written: `h_ops[1] != C_NULL` checks
`h_ops[1]()`, not `h_ops[i]()`, and an assignment to any name the place reads
(`h_ops`, `i`) ends it. A pointer a header initializes (`= half`) still needs
the check, because C can set it back to `NULL`. A cnx callback is never null
(ADR-029), so calling one needs no check. Owner ruling on #2559, 2026-11-30.

```cnx
// C header: typedef float (*getter_t)(void); extern getter_t h_getter;
f32 a <- h_getter();               // ERROR E0908: no C_NULL check
if (h_getter != C_NULL) {
    f32 b <- h_getter();           // OK
}
```

Three more rules decide where such a check holds (#2559 review):

1. **A cnx function assigned is a check.** A place assigned a cnx function
   counts as checked until it is assigned again, since a cnx function is never
   null (ADR-029). After an `if` or a `switch`, it is checked only if every
   path that reaches past it assigned it or checked it. An `if` with no `else`
   and a `switch` with no `default` have a path that runs no branch (ADR-067),
   so the state before them is one of those paths.
2. **A call that may write an argument ends the check on what it writes.**
   Passing a name to a cnx `mut` parameter, which takes it by reference
   (ADR-071), ends every check on a place that reads that name: `bump(i)` ends
   the check on `h_ops[i]`. A C callee ends a check on a place it is passed the
   address of and can store through: `unset(fp)` for a `getter_t *` parameter
   is `unset(&fp)` in C, and `close(c_f)` for a `FILE **` is `close(&c_f)`. A
   C pointer passed to C as written is a copy, and so is a `cstring` passed to
   a cnx `mut` parameter, so the callee cannot set the pointer itself and the
   check holds. A call's arguments are read before it writes any, so
   `record(h_ops[i](), i)` checks `h_ops[i]` before `i` changes.
3. **A call's result never holds a check.** A place that holds a call is a new
   value each time it is evaluated: a call's result's field
   (`make_ops().get()`) and an element a call indexes (`h_ops[idx()]()`) are
   E0908 even after a check written the same way; the help says to store the
   value first. A field of a call's result therefore cannot reach the argument
   checks E0896, E0899 and E0900 (`tests/bugs/issue-2473-*`).

```cnx
mut getter_t fp <- quarter;       // a cnx function: checked
use(fp);                          // C takes a copy: still checked
unset(fp);                        // C stores through &fp: unchecked
f32 v <- fp();                    // ERROR E0908
```

A `c_` variable declared at file scope follows the same rules (#2569),
whether a cnx file declares it or a C header does (a header's only when its C
type is a pointer: `extern uint32_t c_u;` is never `NULL`). Each function
checks it before its first use there, under `c_x` or `global.c_x`, which name
the one pointer, and a check in one function does not hold in another. A global can still be set back to `NULL` after the
check, by an ISR or by C code the check's body calls; what ends a check on a
global is #2568. Asserted by `tests/bugs/issue-2559-c-fp-null-check/`.

### Spelling C's Null Pointer: `C_NULL`

C's null pointer is written `C_NULL`, so a reader sees that it is for C
interop only: a cnx value is never null (ADR-039), and only a C pointer, a
`c_` variable or a C library return compared in place, can be. `C_NULL` is a
reserved word. C's own spelling `NULL` is E0949, wherever a `C_NULL` could be
written, and the help names `C_NULL`. The generated C still writes `NULL`, the
one null pointer constant MISRA C:2012 Rule 11.9 allows, and C++ writes
`nullptr`. Owner ruling on #2559, 2026-11-30.

```cnx
cstring c_pos <- strstr(haystack, "l");
if (c_pos != C_NULL) {      // OK: if (c_pos != NULL) in C
    n <- strlen(c_pos);
}
if (c_pos != NULL) {        // ERROR E0949: write C_NULL
}
```

Until #2559 cnx spelled it `NULL` (ADR-047), the same as C. Asserted by
`tests/bugs/issue-2559-c-null/`.

`C_NULL` is only compared with. cnx does not create a null pointer, so `0`,
or a constant that folds to it such as a header's `#define NONE 0`, written
where a C handle goes or passed for a C function's pointer parameter, is E0969
(ADR-024). A handle comes from the C function that returns one, inside a
function; where a C function takes a null pointer, call it from a C wrapper.

```cnx
Dev none <- 0;            // ERROR E0969: C's null pointer
dev_close(0);             // ERROR E0969: C's null pointer
Dev opened <- dev_open(); // OK: a handle from C
```

### Operators on a C String

A `cstring` is a C pointer, and cnx has no pointer arithmetic (ADR-006), so
no arithmetic, bitwise or shift operator takes one, nor a prefix `-` or `~`,
nor a compound assignment (owner ruling, #2348). Each is E0925. Until then
`c_pos + 1` was accepted at exit 0 and emitted as C pointer arithmetic.

Bracket indexing is not one of them either (#1609): `c_pos[0]` was read as
ADR-007's bit index of a scalar, so it was lowered to a bit extraction of the
pointer -- accepted at exit 0, and C's `&` on a `const char*` did not compile.
A `cstring` is the pointer, not its characters, and ADR-006 forbids the
arithmetic that would reach one, so a subscript on one is E0925 as well.
Indexing an array of C strings down to an element is still ADR-036's, and
indexing a `string<N>`'s characters is still ADR-045's.

A C string is compared with `NULL`, compared and ordered by content (ADR-045),
passed whole to a C function, and reassigned from a call:

```cnx
mut cstring c_pos <- strstr(haystack, "lo");
if (c_pos != C_NULL) {
    i32 order <- strcmp(c_pos, "lo");   // OK: passed whole
    u32 next <- (u32)(c_pos + 1);       // ERROR E0925: '+' is not valid on a C string
    c_pos +<- 1;                        // ERROR E0925
    mut u8 lead <- (u8)c_pos[0];        // ERROR E0925: no subscript on a C string either
}
c_pos <- strstr(haystack, "he");        // OK: reassigned from a call
```

To reach a part of it, copy it into a `string<N>` and take a substring.

### A C String's C Type

A `cstring` is emitted as `const char*`, `mut` or not (#2311). Its characters
are C's: a string literal, or what `strstr` returns for a read-only string.
`mut` lets the pointer be reassigned; it never lets cnx write the characters,
because no cnx form writes through a `cstring`. A read-only `cstring` adds no
second `const`. At a parameter position it is the same shape passed by value,
`mut` or not: the pointer is the value (#1609), so `mut` there lets the callee
rebind its own copy and changes nothing at the call site. Emitting a pointer
to it (`const char**`) made every call pass the string's address instead --
gcc took that with a compatibility warning, and the program read the string's
bytes as a pointer. Nor
can a `cstring` land where C may write its characters.
Where it lands is decided once, from the C type of the place, not from how
the write is spelled (#2348 review): a declaration, an element of an
initializer, a field, an element, a parameter, an assignment's target of any
shape, or a return. A place whose type is a `char*` that is not const -- or a
typedef of one, `typedef char* text_ptr` -- is E0900, and so is a C argument
the callee may write through otherwise (`void*`, `...`). A function returning
`cstring` given where C calls one returning `char*` -- through a
function-pointer typedef or one written inline, as a field, a parameter or a
variable -- is E0879. The same holds in the parameter direction (#1609): a
cnx function with a `cstring` parameter given where a C function pointer
calls that parameter as anything but `const char*` -- a writable `char *`,
a `char**`, another pointee, or a non-pointer -- is E0879, whether the
function is named as an argument to a C function taking that pointer type
or assigned to a variable of it. A typedef of `const char*` is accepted,
spelled directly or through a typedef of one: the C type is followed, not
the spelling. Each is read through the headers of the file that puts the
value there.

```cnx
mut cstring label <- "a";                   // const char* label = "a";
label <- "b";                               // OK: the pointer is reassigned
string<16> haystack <- "hello world";
mut cstring c_at <- strstr(haystack, "lo"); // const char* c_at = strstr(...)
cstring c_he <- strstr(haystack, "he");     // const char* c_he = strstr(...)
texts_upper(c_at);                          // ERROR E0900: texts_upper takes char*
```

Until then a `mut cstring` was `char*`. ISO C++ rejects a string literal
there, and `strstr` on a `const char[]` returns `const char*` in C++, so both
failed to compile under `-Werror` while the transpiler exited 0.

## Error Codes

| Code  | Message                                           |
| ----- | ------------------------------------------------- |
| E0925 | An operator other than a comparison on a C string |
| E0905 | Missing `c_` prefix for nullable C type           |
| E0906 | Invalid `c_` prefix on non-nullable type          |
| E0907 | NULL comparison on non-nullable variable          |
| E0908 | Missing NULL check before use                     |
| E0949 | `NULL` written where cnx spells it `C_NULL`       |
| E0969 | `0` where a C pointer goes (ADR-024)              |

### Retired Error Codes

- E0901 → Replaced by E0908 (more general)
- E0902 → Retained, and re-scoped: the stream and lookup functions this ADR
  allows no longer trigger it, but importing a dynamic memory function still
  does (see _Functions Still Forbidden_ below). It reads "importing X from
  C/C++ is forbidden" rather than naming X as a cnx function
- E0904 → Removed (storage allowed with `c_` prefix)
- E0903 → Retained (NULL invalid for cnx types)

## Functions Now Usable

Previously forbidden by ADR-047, now allowed:

- `fopen`, `fclose`, `freopen`, `tmpfile`
- `getenv`
- `strstr`, `strchr`, `strrchr`
- Any user-defined C function returning pointers

## Functions Still Forbidden

Dynamic memory imported from C or C++, reported as **E0902**.

**Which names, and the match rule, are stated once — in
[ADR-003 § What a `.cnx` File May Not Call](adr-003-static-allocation.md#decision-what-a-cnx-file-may-not-call).**
That is the ADR that owns static allocation, so that is where the language-level
statement of what compiles belongs. This section deliberately does not repeat the
list: when it did, the two homes disagreed — ADR-003 named five functions and
this file named fourteen plus a suffix rule, so a transpiler rebuilt from one
rejected `heap_caps_malloc` and one rebuilt from the other did not.

What belongs here is the interop consequence: a header that declares these
functions can still be included, and every other function it declares remains
usable under this ADR's `c_` rules. Only a call to a forbidden name from a `.cnx`
file is rejected, and the diagnostic names the **import** as what is forbidden
rather than describing the function as a cnx one.

## Compiler Enforcement

The compiler determines nullability via:

1. **Built-in knowledge** of standard library functions (stdio.h, stdlib.h, string.h)
2. **Header parsing** of user `.h` files to detect pointer return types and pointer-containing structs

## Benefits

1. **Self-documenting** — `c_` prefix tells readers "nullable C territory"
2. **Maintains null safety** — cnx native types remain non-nullable
3. **Unlocks practical I/O** — File handling, environment variables now usable
4. **Simpler rules** — No special exemptions needed (removes E0702 workaround)
5. **Clear errors** — Compiler guides correct usage

<!-- MATRIX-NONE -->

## Consequences

- ADR-047 is superseded
- E0702's exemption for stream functions is no longer needed and goes away: the
  rule becomes one that applies everywhere rather than one with a carve-out, which
  is the point of the change
- Existing code using `if (fgets(...) != NULL)` still worked; since #2559 it is written `C_NULL`
- New code can store results: `cstring c_result <- fgets(...)`

## Related ADRs

- **ADR-003**: Static Allocation - malloc/free remain forbidden
- **ADR-006**: Simplified References - No raw pointers in cnx
- **ADR-039**: Null Safety - Native types remain non-nullable
- **ADR-047**: Superseded by this ADR
- **ADR-103**: Stream Handling - FILE\* now usable with c\_ prefix
