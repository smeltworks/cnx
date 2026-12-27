# ADR-015: Null State and Variable Initialization

**Status:** Accepted (was Implemented; it declares no test matrix yet, which #1406 tracks. Owner ruling on #1933, 2026-10-17)
**Date:** 2025-12-28
**Decision Makers:** cnx Language Design Team

## Context

In cnx, the pattern for classes (ADR-005) is:

```cnx
u32 UART1_BASE <- 0x40011000;

UART uart1; // Global declaration

void init() {
    uart1 <- UART(UART1_BASE); // Initialization
}
```

This raises the question: **What is the value of `uart1` before `init()` is called?**

This applies to all variables:

- Primitives (`u32 count;`)
- Structs (`Point origin;`)
- Class instances (`UART uart1;`)
- Arrays (`u8[256] buffer;`)

## The Problem

In C, uninitialized variables have **undefined behavior**:

```c
int x;           // Could be anything: 0, garbage, nasal demons
int* ptr;        // Dangling pointer - crash waiting to happen
UART uart;       // Fields contain garbage
```

This is a source of countless bugs:

- Reading uninitialized memory
- Using garbage pointers
- Intermittent failures (works on my machine!)
- Security vulnerabilities (information leaks)

## Decision: Defined Before Use, With Zero Storage as a Defense

A variable is defined by its initializer or by a write. **A read of a variable before the
program defines it is an error (E0381)**, whatever kind of variable it is:

| Variable           | A read before it is defined | Its storage before it is defined |
| ------------------ | --------------------------- | -------------------------------- |
| **Global**         | Error (E0381)               | Its type's zero (below)          |
| **Scope variable** | Error (E0381)               | Its type's zero (below)          |
| **Local**          | Error (E0381)               | Its type's zero (below)          |

Zero storage is defensive programming, not a definition. Every declaration without an
initializer has its storage set to its type's zero, `low` for a bounded integer whose
bounds exclude 0 ([ADR-044](adr-044-primitive-types.md#bounded-clamp-and-wrap)), and a
bitmap's field initializers ([ADR-034](adr-034-bit-fields.md#field-bounds-and-initializers)),
so storage never holds an indeterminate value. A variable that nothing has written is not
defined, even though its storage holds that zero, and a program never reads it.

The rule covers every part of a variable: a field, a nested field and an array element
read before it is written are each an error (E0381), as the variable itself is. A type's
default value does not count as a write: an enum's zero enumerator (ADR-017) is what an
unwritten enum variable, field or element holds, not an assignment of it, and a callback's
ADR-029 default is the same (`mut Ticker t; t.handler();` is E0381).

The compiler accepts a read only where it can show that a definition runs first, on every
path to the read. Where it cannot, the read is E0381. A write that may not run before the
read, such as one in an `if` with no `else` or in a loop body that may not run, does not
define the variable for that read.

### Structs

A struct is defined whole. A value that gives every field one defines it, and so does a write
of each of its fields, on every path, to a `mut` struct. Until then any use of it is E0381,
a read of a field that is already written included: the struct is one value, used before it
is fully defined. The error names the struct and every field not yet written.

```cnx
struct Pair {
    u8 a;
    u8 b;
}

mut Pair p;
p.a <- 1;
p.b <- 2;
u8 pa <- p.a; // OK: every field of 'p' is written

mut Pair r;
r.a <- 1;
u8 ra <- r.a; // ERROR E0381: use of 'r.a' before 'r' is fully defined: 'r.b' is not written
```

A struct initializer gives every field of its struct a value. One that leaves a field out is
E0965 wherever it stands: a declaration, a write, an element of an array, or a field of
another initializer. A read-only struct is never written after its declaration, so one
declared with no initializer is E0966. Each error names every field it leaves out.

```cnx
mut Pair q <- { a: 1 }; // ERROR E0965: struct initializer for 'Pair' leaves out 'b'
Pair origin; // ERROR E0966: read-only 'origin' has no initializer
Pair start <- { a: 1, b: 2 }; // OK
```

A C union's members share one storage, so a union is one part: a write of any member writes
it, a read of any member reads it, and its initializer gives one member. A read-only union, like
a read-only struct, is never written after its declaration, so one declared with no initializer
is E0966. An element of an
array of structs is a struct of its own: `pairs[0]` is defined once each of its fields is,
whatever `pairs[1]` holds.

A struct a C or C++ header declares follows the same rule wherever cnx can tell what defines
it. cnx does not judge what it cannot see, and it does not fix the header:

- A C struct whose header's text shows every member, and a C++ aggregate, are defined by
  their fields.
- A C++ class with a constructor, a base, a virtual member or a field that is not public is
  defined by its construction, so none of its fields is judged.
- A C struct with a member its header's text does not show, one with no name or one a macro
  writes, has fields cnx cannot name, so it is one part: a write of any member of it writes
  it, and its initializer is not checked.
- A field the header gives a value is not one the program must write: a C++ field with a
  default member initializer (`int32_t b = 7;`).
- A bit-field cnx cannot write, one whose sign the compiler chooses (E0944) or whose width cnx
  cannot read (E0946), is still a field. No value of its struct is fully defined until the
  header is fixed, and the error says what to change there. An unnamed bit-field, such as the
  padding `unsigned : 3;`, is not a field: no program can name it.
- A call of a C++ method that is not `const` may write the object it is called on (ADR-071),
  as a C function may write what it is passed through a pointer that is not `const`, so it
  defines the object. A call of a `const` method reads it.
- A field whose struct or union type has no name is judged by its members, as a named one is.
  An error names that type by the field holding it: `the struct in field 'timing'`.

```cnx
// agg.hpp: struct Agg { int32_t a; int32_t b; int32_t size() const; void reset(); };
Agg g <- { a: 1 }; // ERROR E0965: struct initializer for 'Agg' leaves out 'b'
Agg h <- { a: 1, b: 2 }; // OK
i32 n <- h.size(); // OK: a member function is no field

mut Agg half;
half.a <- 1;
i32 m <- half.size(); // ERROR E0381: a const method reads 'half', and 'half.b' is not written

mut Agg reset;
reset.reset(); // defines 'reset': the method is not const
i32 k <- reset.a; // OK
```

```cnx
// sreg.h: typedef struct { int level : 3; unsigned mode : 2; unsigned : 3; } SReg;
SReg s <- { mode: 1 }; // ERROR E0965: 'SReg' cannot be fully defined: 'level' is a bit-field cnx cannot write (E0944); declare it signed int or unsigned int in sreg.h
```

```cnx
// panel.h: typedef struct { struct { uint16_t clock; uint16_t width; } timing; } Panel;
Panel q <- { timing: { clock: 1 } }; // ERROR E0965: struct initializer for the struct in field 'timing' leaves out 'width'

mut Panel p;
p.timing.clock <- 1;
u16 c <- p.timing.clock; // ERROR E0381: use of 'p.timing.clock' before 'p' is fully defined: 'p.timing.width' is not written
```

### Across Function Calls

A global or a scope variable is judged across calls, by what each function does to it. Every
function has two facts:

- **What it needs**: each part it reads, on some path, before that path defines it
- **What it defines**: each part that every path to its return defines

A call is checked against what the callee needs, where the call runs, and then defines what the
callee defines:

```cnx
mut u32 total;

void reset() {
    total <- 0;
}

u32 next() {
    total +<- 1; // needs 'total'
    return total;
}

void run() {
    u32 early <- next(); // ERROR E0381: next() reads 'total' before it is defined
    reset(); // defines 'total'
    u32 later <- next(); // OK
}
```

An **entry point** starts with only what initializers define: `main`, and every function that
nothing else in the program starts. A cnx call starts a function, and so do a handover (below)
and a framework's `main` that the build compiles. An interrupt handler is an entry point, and so
is a function that only hands itself over, such as a timer callback that re-arms itself, and so
are functions that only hand each other over. No function other than `main` is an entry point,
or is exempt from being one, because of its name. An interrupt handler can run before `main`
writes anything, so what it reads needs an initializer:

```cnx
mut u32 ticks;

void onTimer() {
    ticks +<- 1; // ERROR E0381: the interrupt can run before anything writes 'ticks'
}
```

A function handed over starts with what is defined where it is handed over, on every path to
that line. Naming a function as a value hands it over, as when a callback is passed to C. So
does creating a variable that holds it: a variable of a callback type, or a struct with a
callback field, holds the function from where the variable is created (ADR-029). A local is
created at its declaration, and a global before `main` runs, where only initializers have
written anything. The function may run from the handover on, and nothing the program defines
becomes undefined again:

```cnx
// timer.h: typedef void (*tick_fn)(void); void timer_start(tick_fn fn); void show(uint32_t v);
#include "timer.h"

scope Gauge {
    mut u32 label;

    private void onTick() {
        global.show(this.label);
    }

    void create() {
        this.label <- 7;
        global.timer_start(this.onTick); // OK: 'label' is defined here
    }

    void restart(bool ready) {
        if (ready = true) {
            this.label <- 7;
        }
        // ERROR E0381, unless every call of restart() writes 'label' first:
        // where 'ready' is false, 'label' is unwritten here
        global.timer_start(this.onTick);
    }
}
```

```cnx
mut u32 ticks;

void onTimer() {
    ticks +<- 1;
}

// ERROR E0381: 'early' holds 'onTimer' before main runs, and 'ticks' has no initializer
mut onTimer early;

u32 main() {
    ticks <- 0;
    onTimer handler <- onTimer; // OK: 'ticks' is defined here
    handler();
    return 0;
}
```

A call through a callback value is a call of each function the value may hold: each function
the program names as a value with the callback type's signature (ADR-029). It needs what any of
them needs, and defines what every one of them defines:

```cnx
mut u8 ticks;

void onTick() {
    ticks <- 1;
}

struct Slot {
    onTick handler;
    u8 tag;
}

u32 main() {
    mut Slot slot;
    slot.handler <- onTick;
    slot.tag <- 3;
    slot.handler(); // defines 'ticks', as onTick() does
    return ticks; // OK
}
```

Where the program names no function of that signature as a value, nothing says what the call
does: it defines nothing, and a variable passed to one of its `mut` parameters is read at the call.

A framework's `main` that the build compiles is part of the program. The Arduino framework's calls
`setup()` once and then `loop()` again and again, so neither is an entry point, and what `setup()`
defines is defined in `loop()`. Each call it makes is checked on every way through it that runs the
call, and defines what its callee defines only on the ways on from it. A call in another call's
arguments runs before that call. A call in a loop's condition runs before the loop can end. A call
on one arm of `?:`, of an `if`, or after `&&` or `||` runs on that arm only. A `goto` brings what
it defines to its label. Where the file leaves two calls unordered, as for the operands of `+` or a
call's arguments, each is checked as if the other may run first. A body with a construct whose ways
through it the compiler cannot show is not read, and each of the program's functions it names is an
entry point: a lambda, a `try` block, a computed `goto`, a statement expression, or a call of a
function that may return twice such as `setjmp`. A body nested deeper than cnx reads, or with more
ways through it than cnx follows, is checked as if nothing ran before each call it makes of the
program's functions.

A framework file's call is credited only where the file can mean nothing but the program's function
by its name. Where the file also uses the name in a way cnx does not follow, such as a value, a
declaration inside a namespace, an overload's declaration, a call inside a class's body, or a
default argument, none of the file's calls of it is credited, and the function is an entry point. A
declaration of something else by the name that no call outside its own scope can reach is no such
use: a class's member, a function's parameter, or a local. A call of the name inside that scope
means what the declaration declares, and is not credited, unless a declaration there names the
function itself again, as `using ::name;` does in a member function's body: past one, the name is
the function's, used in a way cnx does not follow.

A variable passed to a parameter that is not `mut` is read at the call, and so is one passed to a
`mut cstring` parameter, which holds a copy of the pointer
([ADR-046](adr-046-nullable-c-interop.md#a-c-strings-c-type)). One passed to any other `mut`
parameter is checked against what the callee needs of that parameter, and is defined where the
callee defines it. A C function writes what it is passed through a pointer parameter that is not
`const`, unless the argument is a handle, a pointer the function takes by value.

### Elements of an Array

A write defines only the elements the compiler can show it writes:

| Write                                                   | Defines       |
| ------------------------------------------------------- | ------------- |
| The whole array: `buf <- [1, 2, 3, 4];`, `buf <- [0*];` | Every element |
| A constant index: `buf[2] <- 7;`                        | That element  |
| A loop over every element (below)                       | Every element |
| A run-time index: `buf[i] <- 7;`                        | No element    |

A read at a constant index needs that element defined. A read at a run-time index needs every
element defined, since the compiler cannot show which one it reads.

A `for` loop defines every element of an array in one form only: its counter starts at 0, steps
by 1, and runs while it is less than the array's element count, written as a constant equal to it or
as `.type_element_count`. Its body does not write the counter, and writes the element at the counter
on every path through it. Loops of that form nest:

```cnx
mut u8[8] rxBuffer;
u8 first <- rxBuffer[0]; // ERROR E0381: no element of 'rxBuffer' is defined

mut u8[4][8] grid;
for (mut u8 row <- 0; row < 4; row +<- 1) {
    for (mut u8 column <- 0; column < 8; column +<- 1) {
        grid[row][column] <- 0;
    }
}
u8 corner <- grid[3][7]; // OK: every element is defined
```

A declaration's own initializer cannot read it at all, in any context: the
variable is defined once its declaration closes, so `u32 n <- n + 1` names
nothing yet and is ADR-030's E0427, not a read of an uninitialized value
(owner ruling on #1643, 2026-10-12). A constructor declaration's arguments are the
one place the same use has its own code: `Tally seed(seed);` with no `seed`
defined above it, or `Tally t(LATER);` above `const u8 LATER <- 3;`, is E0433
(constructor argument not declared), the constructor form of E0427.

This decision aligns with ADR-008 (Language-Level Bug Prevention), Section 6: Uninitialized Variables.

### Bits of an Integer and Characters of a String

A bit of an integer and a character of a string are defined as an array's elements are:

| Write                                                                   | Defines                       |
| ----------------------------------------------------------------------- | ----------------------------- |
| The whole place: `flags <- 0;`, `name <- "AB";`                         | Every bit, or every character |
| A constant bit or bit range: `flags[3] <- true;`, `flags[0, 4] <- 3;`   | Those bits                    |
| A constant character or range: `name[0] <- "A";`, `name[2, 2] <- "xy";` | Those characters              |
| A loop over every bit or character (below)                              | Every bit, or every character |
| A run-time start or width: `flags[i, 4] <- 3;`, `name[i] <- "A";`       | Nothing                       |

A read of a bit, a bit range or a character needs what it reads defined. One at a run-time start or width needs every bit or character defined. A read of the whole integer needs every bit defined, and a read of the whole string needs every character up to its capacity. No write reaches past a string's capacity, so a string whose every character is written is terminated.

A field of a bitmap is a bit range with a name. It is defined once every one of its bits is, and a read of it needs all of them.

A bit write to a bounded integer reduces the whole result into its bounds, so it reads the whole place: the place must be defined before the write, and stays defined after it.

The `for` loop that defines every element of an array defines every bit of an integer, and every character of a string, in the same form. Its counter runs while it is less than the integer's width, written as a constant equal to it or as `.type_bit_length`, or less than the string's capacity, written as a constant equal to it or as `.capacity`. Its body writes the bit or the character at the counter on every path through it.

```cnx
mut u8 flags;
flags[0, 4] <- 3;
flags[4, 4] <- 0;
u8 copy <- flags;            // OK: every bit is defined

mut string<8> name;
name[0] <- "A";
string<1> first <- name[0];  // OK
string<8> all <- name;       // ERROR E0381: characters 1 to 7 of 'name' are not defined

for (mut u8 index <- 0; index < name.capacity; index +<- 1) {
    name[index] <- " ";
}
string<8> blank <- name;     // OK: every character is defined
```

### Why Defined Before Use?

1. **A read of an unwritten variable is a bug**: whether its storage holds garbage or zero,
   the program uses a value it never chose. Zero hides the bug rather than removing it: a
   zero divisor, a `NULL` handle, a count that starts where nobody decided it should
2. **One rule for every variable**: a global, a scope variable and a local are judged
   alike, so no reader has to know which kind a variable is to know whether a read is legal
3. **Zero storage still pays for itself**: a read the compiler cannot see, such as C code
   reading an exported global or a debugger, finds a known value, and a global's zero
   costs nothing at run time

## Implementation

### Storage Before a Definition

Until the program writes it, a declaration without an initializer holds:

| Type                                     | Zero Value                                                                                                                              |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `u8`, `u16`, `u32`, `u64`                | `0`                                                                                                                                     |
| `i8`, `i16`, `i32`, `i64`                | `0`                                                                                                                                     |
| `f32`, `f64`                             | `0.0`                                                                                                                                   |
| `bool`                                   | `false`                                                                                                                                 |
| Arrays                                   | All elements zero, except as below                                                                                                      |
| Structs                                  | All fields zero, except as below                                                                                                        |
| Class instances                          | All fields zero                                                                                                                         |
| A bounded integer whose bounds exclude 0 | `low`, as an element or a field too: a `wrap(10, 20) u8[4]` starts at 10 ([ADR-044](adr-044-primitive-types.md#bounded-clamp-and-wrap)) |
| Bitmaps                                  | Each field at its initializer, else as above ([ADR-034](adr-034-bit-fields.md#field-bounds-and-initializers))                           |

#### cnx Code (Global Scope)

```cnx
// Storage set, and nothing defined: each is written before it is read
mut u32 count; // storage 0
mut bool flag; // storage false
mut u8[256] buffer; // every byte 0
mut Point origin; // every field 0
mut UART uart1; // every field 0
```

#### Generated C

```c
uint32_t count = 0;
bool flag = false;
uint8_t buffer[256] = {0};
Point origin = {0};
UART uart1 = {0};
```

> **C++ mode (Issue #1004):** aggregates (structs and arrays) are zero-initialized
> with C++ value-initialization `= {}` rather than `= {0}`. `{0}` is an invalid
> `int`→enum narrowing when the aggregate's first field is an enum, whereas `{}`
> is valid for every aggregate. Scalars are unaffected (`count = 0`, `flag = false`).

### A Read Before a Definition (E0381)

Every variable follows Rust-style checking:

```cnx
mut u32 count;
mut u32 seeded <- 0;

u32 total() {
    return count; // ERROR E0381: nothing has written 'count'
}

u32 next() {
    seeded +<- 1; // OK: its initializer defines it
    return seeded;
}

void example() {
    i32 value; // Declared, not defined

    Console.print(value); // ERROR E0381: use of uninitialized variable 'value'

    value <- 42; // Now defined
    Console.print(value); // OK
}
```

A `for` header's declaration is a local like any other. A read of it before it is written is
E0381, at the header's condition and update as in the loop's body. One written without an
initializer holds its type's zero, which does not define it.

```cnx
for (mut u32 i; i < 4; i +<- 1) { } // ERROR E0381: the condition reads 'i' first
mut u32 n <- 0;
for (mut u32 i; n < 4; n +<- 1) {
    i <- n; // OK: written before it is read
}
```

#### Control Flow Analysis

The compiler tracks initialization through all code paths:

```cnx
void example(bool condition) {
    i32 result;

    if (condition) {
        result <- 10;
    }
    // ERROR: result not initialized on all paths
    Console.print(result);

    // Must cover all cases:
    if (condition) {
        result <- 10;
    } else {
        result <- 0;
    }
    Console.print(result); // OK: initialized on all paths
}
```

#### Error Code

A struct given part of its value is E0965 (an initializer that leaves a field out) or E0966 (a
read-only struct with no initializer), where the value is given. A read before a definition
uses Rust's error code **E0381**:

```
error[E0381]: use of uninitialized variable 'value'
 --> src/main.cnx:5:18
  |
3 |     i32 value;
  |         ----- variable declared here
5 |     Console.print(value);
  |                   ^^^^^ use of uninitialized variable
```

## Rationale

### Why Zero Storage, When No Read Sees It?

1. **Defense in depth**: a read the compiler cannot see, such as C code reading an exported
   global, a debugger or a fault handler, finds a known value, never garbage
2. **No runtime cost** for a global: its zero is in `.bss`, with no code
3. **C-compatible**: `= {0}` is valid C and widely understood

Zero storage is not a definition, and nothing in cnx reads it as one.

### Why an Error for Every Variable?

1. **Catches bugs**: reading a variable nothing wrote is almost always a bug
2. **Explicit intent**: the program says what each variable holds before it is read
3. **One rule**: a global, a scope variable and a local are judged alike
4. **Aligns with ADR-008**: language-level bug prevention

### Go's Zero Values, as Storage Only

> "When memory is allocated to store a value, either through a declaration or make or new, and no explicit initialization is provided, the memory is given a zero value."
> — The Go Programming Language Specification

cnx keeps Go's zero storage and not Go's reading of it: the zero is what storage holds
before a definition, and a program reads a variable only after defining it.

```cnx
mut u32 pending; // storage 0: `pending +<- 1` before a write is E0381
mut u32 count <- 0; // defined: ready for counting
```

## The `global + init()` Pattern

A global written in `init()` is not defined until that write runs:

```cnx
u32 UART1_BASE <- 0x40011000;

mut UART uart1; // storage zero, not defined

void init() {
    uart1 <- UART(UART1_BASE); // defines uart1
}
```

A read of `uart1` before `init()`'s write is E0381. A program does not read a variable to
learn whether it is defined: an `isInitialized()` that tests a field against 0 reads zero
storage, which is the read this rule rejects. Keep that state in a variable the program
defines, such as `mut bool uartReady <- false;`.

## Default Parameter Values

Related: function parameters can have defaults using `<-`:

```cnx
void configure(u32 baudRate <- 115200, u8 dataBits <- 8) {
    ...
}

configure();              // Uses defaults: 115200, 8
configure(9600);          // baudRate=9600, dataBits=8
configure(9600, 7);       // baudRate=9600, dataBits=7
```

This is distinct from zero initialization:

- **Zero init**: Variable declaration without explicit value
- **Default params**: Function parameter with fallback value

## Implementation

### Grammar Changes

No grammar changes needed. This is a code generation decision.

### Zero Initialization

Every declaration without an initializer has its storage set: to zero, except a
bounded place whose bounds exclude 0, which starts at `low`
([ADR-044](adr-044-primitive-types.md#bounded-clamp-and-wrap)), and a bitmap, whose
field initializers set its starting value
([ADR-034](adr-034-bit-fields.md#field-bounds-and-initializers)). There is no form of
cnx declaration whose storage is indeterminate, so the C a reader is used to has no
counterpart here. That storage is a defense, not a definition: the variable is defined
only by its initializer or a write (Decision).

```cnx
mut u32 count;
mut u8[4] buffer;
mut Point origin; // a read-only struct with no initializer is E0966 (Decision)
```

```c
uint32_t count = 0;
uint8_t buffer[4] = {0};
Point origin = {0};
```

The rule is unconditional and applies per type category -- scalar, array, aggregate --
as the table below sets out. That it takes no exception is the point: a language with
one indeterminate case still requires every reader to know which case it is.

### Special Cases

| Type           | Generated C               |
| -------------- | ------------------------- |
| `u32 x;`       | `uint32_t x = 0;`         |
| `bool f;`      | `bool f = false;`         |
| `f32 v;`       | `float v = 0.0f;`         |
| `u8[256] buf;` | `uint8_t buf[256] = {0};` |
| `mut Point p;` | `Point p = {0};`          |
| `mut UART u;`  | `UART u = {0};`           |
| `cstring s;`   | `const char* s = NULL;`   |
| `Dev d;`       | `Dev* d = NULL;`          |
| `Handle h;`    | `Handle h = NULL;`        |

A scalar whose C type is a pointer (an ADR-046 `cstring`, an ADR-030 opaque
handle `Dev` whose type is incomplete, or a C typedef that names a pointer
type, such as `typedef struct X *Handle;`) zeroes to `NULL` in C and `nullptr` in
C++, at file scope, in a scope and in a body. MISRA C:2012 Rule 11.9 permits
only `NULL` as a null pointer constant, and MISRA rules win in generated C and
C++ (owner ruling, #1610). Rule 11.9 allows `{0}` for an aggregate, so an array
of handles keeps `{0}` (#996). Because the rule shaped it, each such C
declaration carries a `/* MISRA C:2012 Rule 11.9: ... */` annotation directly
above it (owner ruling, #1610: "if it satisfies MISRA 11.9 it should get the
comment"). C++'s `nullptr` is not an integer constant, so it carries none.

## Examples

### Counter Pattern

```cnx
mut u32 errorCount <- 0; // Defined: starts at 0

void handleError() {
    errorCount +<- 1;
}
```

### Buffer Pattern

```cnx
mut u8[1024] rxBuffer; // Storage zero: each element is written before it is read
mut u32 rxIndex <- 0;

void receive(u8 byte) {
    rxBuffer[rxIndex] <- byte;
    rxIndex +<- 1;
}
```

## Comparison with Other Languages

| Language | Uninitialized Variable                                     |
| -------- | ---------------------------------------------------------- |
| C        | Undefined behavior                                         |
| C++      | Undefined for primitives, default constructor for objects  |
| Go       | Zero value                                                 |
| Rust     | Compile error                                              |
| Java     | Zero for primitives, null for objects                      |
| **cnx**  | **Compile error (E0381); storage holds zero as a defense** |

## Research: Go's Zero Initialization Experience

Go has used zero initialization since 2009. Research into Go's bug history shows:

### What Works Well

| Type                    | Zero Value          | Read    | Write   | Result               |
| ----------------------- | ------------------- | ------- | ------- | -------------------- |
| `int`, `bool`, `struct` | `0`, `false`, `{0}` | ✅ Safe | ✅ Safe | **No issues**        |
| `sync.Mutex`            | unlocked            | ✅ Safe | ✅ Safe | **Brilliant design** |
| `bytes.Buffer`          | empty               | ✅ Safe | ✅ Safe | **Ready to use**     |

Go's philosophy of "make the zero value useful" works excellently for **value types**.

### Where Go Has Problems

| Type      | Zero Value | Read              | Write             | Result            |
| --------- | ---------- | ----------------- | ----------------- | ----------------- |
| `map`     | `nil`      | ✅ Returns zero   | ❌ **Panic**      | Runtime crash     |
| `slice`   | `nil`      | ✅ Safe           | ❌ **Panic**      | Must use `append` |
| `pointer` | `nil`      | ❌ **Panic**      | ❌ **Panic**      | Null pointer      |
| `channel` | `nil`      | ❌ Blocks forever | ❌ Blocks forever | Deadlock          |

The issues arise from **reference types**, not value types. There's an [open proposal](https://github.com/golang/go/issues/39572)
debating whether nil map reads should panic instead of silently returning zero.

### Why cnx Avoids Go's Problems

cnx sidesteps these issues by design:

- **No maps/slices**: Static allocation only (ADR-003)
- **No pointers in user code**: Pass-by-reference hides them (ADR-006)
- **Structs are values**: Zero storage is always a safe defense
- **No channels**: Not applicable to embedded

cnx operates in **Go's safe subset**, where zero storage is a safe defense. It still
rejects a read of it (Decision).

## Research: Rust's Compile-Time Enforcement

Rust takes the opposite approach: **uninitialized variables are compile errors**.

### Benefits

Microsoft's security team found that **70% of CVEs are memory safety issues** that Rust prevents:

> "By phasing out C++ code with Rust code, a whole class of vulnerabilities could be eliminated."
> — [Visual Studio Magazine](https://visualstudiomagazine.com/articles/2019/07/18/microsoft-eyes-rust.aspx)

On December 16, 2025, the first Rust CVE appeared in the Linux kernel. **On the same day, C had 159 CVEs**.
The Rust bug only causes crashes, not code execution—a testament to memory safety.

### Tradeoffs

Rust's strict checking creates developer friction:

> "Fighting the compiler will be an awfully frustrating experience... this is always done in our best interests."
> — [Rust Reviewed](https://dev.to/somedood/rust-reviewed-is-the-hype-justified-1pa1)

Common issues include:

- [False positives](https://github.com/rust-lang/rust/issues/106377) where the compiler claims variables are uninitialized when they aren't
- [Confusing error messages](https://github.com/rust-lang/rust/issues/72649) that say "borrowed after move" instead of "uninitialized"
- Closures that [can't initialize variables](https://github.com/rust-lang/rust/issues/41124) even when they obviously would

The learning curve is real: ["Senior engineers may struggle for weeks/months or even give up entirely"](https://corrode.dev/blog/flattening-rusts-learning-curve/).

### Arguments For Zero-Init Over Compile Errors

1. **Embedded reality**: Variables often initialized in `init()`, not at declaration
2. **Simpler mental model**: Every variable has a value, always
3. **No false positives**: Zero-init can't have "possibly uninitialized" bugs
4. **C interop**: Matches C static initialization semantics
5. **Target audience**: Embedded developers want predictability, not compiler battles

### Arguments For Compile-Time Errors (Rust-style)

1. **Catches bugs earlier**: Reading before writing is almost always a bug
2. **Explicit intent**: Forces developer to think about initial state
3. **No silent failures**: Zero might not be the right default (e.g., divisor = 0)
4. **Proven safety**: Microsoft's 70% CVE reduction data is compelling
5. **Optional middle ground**: Could be a warning instead of error

## Summary: Final Decision

| Approach                 | Pros                         | Cons                                      |
| ------------------------ | ---------------------------- | ----------------------------------------- |
| **C (undefined)**        | Fast                         | Bugs, CVEs, undefined behavior            |
| **Rust (compile error)** | Safest                       | Learning curve, false positives, friction |
| **Go (zero value)**      | Simple, safe for value types | Panics on reference types                 |
| **cnx**                  | Rust's error, Go's storage   | A read must follow a write it can show    |

cnx takes Rust's rule for every variable and Go's zero storage as a defense behind it
(Decision).

<!-- MATRIX-SEVERITY code: E0381 -->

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

No cell is `off`: a read can stand in every context, a file-scope initializer and a scope
member's included, and the value it reads can be declared in this file or in one it includes.
The cells where the read itself sits in an included file are `warn`: reachable, and not yet
covered.

<!-- MATRIX-SEVERITY code: E0965 -->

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

E0965 is decided against the struct's declaration -- which fields it has -- so its imported
columns count the include hops to the struct, a C header's included.

<!-- MATRIX-SEVERITY code: E0966 -->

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

E0966 is about the declaration it is reported at, which no other file's declaration answers, so
it cannot occupy an imported column; its cross-file case is the provider side.

## References

- ADR-003: Static Allocation (startup allocation context)
- ADR-005: Classes Without Inheritance (global + init pattern)
- ADR-008: Language-Level Bug Prevention (Section 6: Uninitialized Variables)
- ADR-014: Structs (struct zero initialization)
- [Go Language Specification: Zero Value](https://go.dev/ref/spec#The_zero_value)
- [Go Zero Values Make Sense, Actually](https://yoric.github.io/post/go-nil-values/)
- [Understanding Zero Values in Go](https://www.victorpierre.dev/blog/zero-values-in-go/)
- [Microsoft Eyes Rust for Memory Safety](https://visualstudiomagazine.com/articles/2019/07/18/microsoft-eyes-rust.aspx)
- [Memory-Safety Challenge Considered Solved? (Rust CVE Study)](https://arxiv.org/pdf/2003.03296)
- [Flattening Rust's Learning Curve](https://corrode.dev/blog/flattening-rusts-learning-curve/)
- [The First Rust CVE in Linux Kernel](https://itsfoss.com/news/first-linux-kernel-rust-cve/)
