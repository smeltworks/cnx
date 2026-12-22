# ADR-034: Bitmap Types for Bit-Packed Data

**Status:** WIP
**Related ADRs:** ADR-004 (Register Bindings), ADR-007 (Type-Aware Bit Indexing), ADR-017 (Enums), ADR-044 (Primitive Types), ADR-049 (Atomic Types), ADR-072 (Safe Hardware Abstraction)

## Context

C bit fields pack multiple values into bytes/words:

```c
struct StatusReg {
    unsigned int ready : 1;
    unsigned int error : 1;
    unsigned int mode : 3;
    unsigned int reserved : 3;
};
```

cnx already has register bitfields (ADR-004), but C-style bit fields in regular structs are sometimes needed for use cases like:

- **Protocol packing** - CAN messages, SPI packets, UART frames with specific bit layouts
- **Configuration storage** - EEPROM/Flash with packed flags to minimize memory
- **Binary formats** - File headers, network protocol headers

### Example: CAN Bus Message Packing

```c
// Traditional C - a motor status message (CAN ID 0x123, 8 bytes max)
struct MotorStatus {
    unsigned int running    : 1;   // Bit 0
    unsigned int direction  : 1;   // Bit 1: 0=CW, 1=CCW
    unsigned int fault      : 1;   // Bit 2
    unsigned int mode       : 3;   // Bits 3-5: operating mode (0-7)
    unsigned int reserved   : 2;   // Bits 6-7
    uint8_t speed_percent;         // Byte 1: 0-100
    uint16_t rpm;                  // Bytes 2-3
    int16_t temperature;           // Bytes 4-5: in 0.1°C
    uint16_t current_mA;           // Bytes 6-7
};
```

## Decision Drivers

1. **Memory Efficiency** - Pack flags into single byte/word
2. **Protocol Compatibility** - Match external message/packet layouts
3. **ADR-004 Overlap** - Register bitfields already exist for hardware
4. **Portability** - C bit field ordering is implementation-defined (major problem)
5. **Semantic Clarity** - Named fields vs. magic bit positions

---

## Research: How Other Languages Handle This

### Rust: Library Solution (bitflags crate)

Rust deliberately **has no native bit fields**. The community uses the `bitflags` crate (935+ million downloads):

```rust
bitflags! {
    struct MotorFlags: u8 {
        const RUNNING   = 0b00000001;
        const DIRECTION = 0b00000010;
        const FAULT     = 0b00000100;
        const MODE_MASK = 0b00111000;
    }
}
```

**Key insight**: Rust decided the language doesn't need bit fields - a library/macro pattern is sufficient.

svd2rust, which generates register access from a CMSIS-SVD file, reads a field's
`<writeConstraint>`. A range that covers the field's full width makes the writer safe. A narrower
one gives a writer marked `RangeTo<MAX>`, `RangeFrom<MIN>` or `Range<MIN, MAX>`, whose `set` checks
the value with `assert!` and panics at run time. The raw `bits` writer stays `unsafe`, and nothing
is checked at compile time. cnx rejects the constant at compile time and narrows the run-time value
(Field Bounds and Initializers, below).

### Zig: Explicit Packed Structs

Zig's `packed struct` solves portability with **explicit backing integers**:

```zig
const MotorFlags = packed struct(u8) {
    running: bool,      // bit 0
    direction: bool,    // bit 1
    fault: bool,        // bit 2
    mode: u3,           // bits 3-5
    _reserved: u2,      // bits 6-7
};
```

Layout is **guaranteed** - fields are always LSB-to-MSB order, no compiler surprises. The `packed struct(u8)` syntax explicitly specifies the backing integer type.

### Ada: Representation Clauses

Ada's approach is the most explicit - you specify **exact bit positions**:

```ada
type Motor_Flags is record
    Running   : Boolean;
    Direction : Boolean;
    Fault     : Boolean;
    Mode      : Mode_Type;
end record;

for Motor_Flags use record
    Running   at 0 range 0 .. 0;
    Direction at 0 range 1 .. 1;
    Fault     at 0 range 2 .. 2;
    Mode      at 0 range 3 .. 5;
end record;
```

### Summary

| Language | Approach               | Portability                     |
| -------- | ---------------------- | ------------------------------- |
| C        | Native bit fields      | Implementation-defined (broken) |
| Rust     | `bitflags` macro/crate | Explicit masks (portable)       |
| Zig      | `packed struct(uN)`    | Guaranteed LSB-first layout     |
| Ada      | Representation clauses | Explicit bit positions          |

---

## Research: Common C Bit Field Bugs

From SEI CERT and embedded systems research:

| Bug                          | Cause                                                                 |
| ---------------------------- | --------------------------------------------------------------------- |
| **Bit order flip**           | Compilers can allocate high-to-low OR low-to-high                     |
| **Unexpected memory access** | Compiler generates wider read-modify-write than expected              |
| **Endianness mismatch**      | Big-endian packs MSB first, little-endian packs LSB first             |
| **Silent padding**           | Compiler may insert padding bits unexpectedly                         |
| **Read-modify-write on WO**  | Bit field access reads before writing - fails on write-only registers |

> "The C standard doesn't define how bit fields should be ordered. In fact, it says: 'The order of allocation of bit-fields within a unit (high-order to low-order or low-order to high-order) is implementation-defined.'"
> — [SEI CERT C Coding Standard](https://wiki.sei.cmu.edu/confluence/display/c/EXP11-C.+Do+not+make+assumptions+regarding+the+layout+of+structures+with+bit-fields)

### The btrfs Lock Corruption Bug (Linux Kernel)

The most concrete example of bit field dangers comes from the Linux kernel's btrfs filesystem. A structure contained two adjacent bit fields:

```c
struct extent_state {
    // ... other fields ...
    unsigned lock : 1;
    unsigned full : 1;
};
```

On ia64 architecture, GCC generated a 64-bit read-modify-write cycle when modifying `full` - reading both `lock` and `full`, modifying `full`, then writing both back. This caused lock corruption in concurrent code because another thread's changes to `lock` could be silently overwritten.

The fix required restructuring the code to avoid bit fields in performance-critical shared structures.

> — [Betrayed by a bitfield - LWN.net](https://lwn.net/Articles/478657/)

---

## Options Considered

### Options Summary

| Option             | Syntax                | Portability | Compiler Enforced | New Syntax  |
| ------------------ | --------------------- | ----------- | ----------------- | ----------- |
| A: C-Style         | `bool ready : 1;`     | ❌ Broken   | ❌ No             | Minimal     |
| B: Explicit Range  | `ready: bits[0..1];`  | ✅ Yes      | ✅ Yes            | Moderate    |
| C: Enum + ADR-007  | `flags[EFlags.READY]` | ✅ Yes      | ❌ Convention     | None        |
| **D: Bitmap Type** | `flags.Ready <- true` | ✅ Yes      | ✅ Yes            | New keyword |

### Option A: C-Style Syntax

```cnx
struct Flags {
    bool ready : 1;
    bool error : 1;
    u8 mode : 3;
}
```

**Pros**: Familiar to C developers, self-documenting field names
**Cons**: Inherits C's portability problems

### Option B: Explicit Bit Range (Zig/Ada style)

```cnx
struct Flags {
    ready: bits[0..1];
    error: bits[1..2];
    mode: bits[2..5];
}
```

**Pros**: Explicit positions, portable
**Cons**: New syntax to learn, verbose

### Option C: Use ADR-007 + Enum Pattern

Don't add C-style bit fields. Use type-aware bit indexing with enums for semantic clarity:

```cnx
enum EMotorBits { RUNNING, DIRECTION, FAULT, MODE_START }
const u8 MODE_WIDTH <- 3;

struct MotorStatus {
    u8 flags;
    u8 speed_percent;
    u16 rpm;
    i16 temperature;
    u16 current_mA;
}

// Usage - enum provides semantic meaning
status.flags[EMotorBits.RUNNING] <- true;
status.flags[EMotorBits.MODE_START, MODE_WIDTH] <- mode;

// Read
bool isRunning <- status.flags[EMotorBits.RUNNING];
u8 currentMode <- status.flags[EMotorBits.MODE_START, MODE_WIDTH];
```

**Pros**: No new syntax, explicit bit positions, portable, follows Rust's philosophy
**Cons**: Convention-based (not enforced by language), verbose for complex layouts

### Option D: The `bitmap` Type (Accepted)

A new dedicated type for bit-packed fields, defined like an enum but with guaranteed bit layout:

```cnx
bitmap8 MotorFlags {
    Running, // bit 0 (1 bit, implicit)
    Direction, // bit 1 (1 bit, implicit)
    Fault, // bit 2 (1 bit, implicit)
    Mode[3], // bits 3-5 (3 bits, explicit width)
    Reserved[2] // bits 6-7 (2 bits, explicit width)
}
// Compiler validates: 1+1+1+3+2 = 8 ✓
```

Available sizes: `bitmap8`, `bitmap16`, `bitmap24`, `bitmap32`

Usage in structs with clean dot notation:

```cnx
struct MotorStatus {
    MotorFlags flags;      // Type is MotorFlags, backed by u8
    u8 speed_percent;
    u16 rpm;
    i16 temperature;
    u16 current_mA;
}

// Clean field access - no bit indexing syntax needed
status.flags.Running <- true;
status.flags.Mode <- 5;

// Reading
bool isRunning <- status.flags.Running;
u8 currentMode <- status.flags.Mode;
```

**Pros**: Clean syntax, self-documenting, compiler-enforced layout, portable, reusable types
**Cons**: New keyword/concept, grammar changes required

---

## Decision

**Option D: The `bitmap` Type**

cnx will introduce `bitmap8`, `bitmap16`, `bitmap24`, and `bitmap32` types for bit-packed data with guaranteed layout and clean dot-notation access.

### Why Not C Bit Fields (Option A)?

C bit field ordering is fundamentally non-portable - even across versions of the same compiler. This is not a theoretical concern; real projects have been broken by compiler updates.

### Why Not Enum Pattern (Option C)?

While Option C works and requires no new syntax, it's convention-based and verbose for complex layouts. The `bitmap` type provides:

- Compiler enforcement of bit counts
- Cleaner access syntax (`status.flags.Running` vs `status.flags[EFlags.RUNNING]`)
- Self-documenting type definitions
- Reusable named types

### Why This Is Different From C Bit Fields

| C Bit Fields                   | cnx `bitmap`                                              |
| ------------------------------ | --------------------------------------------------------- |
| Compiler chooses bit ordering  | cnx guarantees LSB-first                                  |
| Implementation-defined padding | Compiler enforces exact bit count                         |
| Silent truncation on overflow  | Compile error: a literal by value, a typed value by width |
| Struct-level declaration only  | Standalone reusable type                                  |
| No portability                 | Fully portable (cnx controls layout)                      |

---

## Specification

### Syntax

```cnx
bitmap8 TypeName {
    FlagName, // 1 bit (implicit)
    FieldName[N], // N bits (explicit width)
}
```

The rules for field widths and names are under [Field Widths and Names](#field-widths-and-names).

Available sizes:

- `bitmap8` - 8 bits, backed by `u8`
- `bitmap16` - 16 bits, backed by `u16`
- `bitmap24` - 24 bits, backed by `u24` (3 bytes)
- `bitmap32` - 32 bits, backed by `u32`

### Field Widths and Names

- Fields without `[N]` are 1 bit (suitable for booleans). A 1-bit field is already one bit wide, so it takes no bit subscript: on a `MotorFlags flags`, `flags.Running[0]` is E0856 (ADR-007). A wider field takes one, as a scalar does.
- Fields with `[N]` are N bits wide
- The fields' widths add up to the bitmap's size exactly. A bitmap whose widths do not is E0893,
  reported at the bitmap

```cnx
bitmap8 Short {
    A,
    B[3]
} // ERROR E0893: 4 bits, where bitmap8 needs 8
```

- Each field of a bitmap has its own name, and names compare case-sensitively: `Enable` and `ENABLE` are
  two fields. A name used more than once in one bitmap is E0953, reported at each repeat. A name
  is unique within its bitmap only, so two bitmaps may each have a field named `Reserved`
  ([`Reserved` Fields](#reserved-fields)).

```cnx
bitmap8 Control {
    Enable,
    ENABLE, // OK: a second field, since names compare case-sensitively
    Mode[5],
    Enable // ERROR E0953: Enable is already bit 0
}
```

`cnx@0.4.1` does not report E0953. It drops the repeated `Enable`, so it counts 7 bits and
reports E0893.

### Bit Ordering

Fields are allocated **LSB-first** (bit 0 is least significant):

```cnx
bitmap8 Example {
    A, // bit 0
    B, // bit 1
    C[3], // bits 2-4
    D[3] // bits 5-7
}
```

### `Reserved` Fields

A field named `Reserved`, or `Reserved` followed only by digits, is a `Reserved` field:
`Reserved`, `Reserved2` and `Reserved15` are. The name is matched case-sensitively, as field
names compare ([Field Widths and Names](#field-widths-and-names)), so `RESERVED`, `reserved3`,
`ReservedBits` and `ReservedA` are ordinary fields. A `Reserved` field marks a gap: bits the
bitmap does not use or the device does not define. What a write may do to them is set out under
Field Bounds and Initializers.

### Usage

```cnx
// Declaration
bitmap8 MotorFlags {
    Running,
    Direction,
    Fault,
    Mode[3],
    Reserved[2]
}

// In a struct
struct MotorStatus {
    MotorFlags flags;
    u8 speed_percent;
}

// Access (dot notation)
status.flags.Running <- true;
status.flags.Mode <- 5;

// Reading
bool isRunning <- status.flags.Running;
u8 mode <- status.flags.Mode;
```

A field is named, never indexed. A member the bitmap does not declare is E0882, and a bit index
on a bitmap, `flags[0]`, is E0883. On a bitmap array a field is read or written through one whole
element: with `MotorFlags[2] banks`, `banks.Running` is E0921 and `banks[1].Running` is the field of
element 1. These checks, and E0881 below, are the same however the bitmap is reached: a variable, a
register member typed by it, a struct member, an array element, a scope member or `this.`. The
four shape properties [ADR-058](adr-058-explicit-length-properties.md) defines describe the type
rather than name a field, so they are not unknown members.

```cnx
bitmap8 MotorFlags {
    Running,
    Direction,
    Fault,
    Mode[3],
    Reserved[2]
}
mut MotorFlags flags;
mut MotorFlags[2] banks;
void main() {
    flags.Speed <- true; // ERROR E0882: MotorFlags declares no Speed
    bool first <- flags[0]; // ERROR E0883: a bitmap takes no bit index
    banks.Running <- true; // ERROR E0921: names no element of banks
    banks[1].Running <- true; // OK: element 1's field
}
```

A bitmap's value is its backing integer, and its fields are then set one by one:
`MotorFlags flags <- 0; flags.Running <- true;`. That is the same whether the
bitmap stands alone or is a struct's field, where the integer is the field's
initializer (`{ flags: 0, speed_percent: 50 }`). A struct initializer is not a
bitmap's value in either place: `{ Running: 1 }` is E0358 (ADR-014). A bitmap
is defined the same way everywhere; being inside a struct changes nothing.

**The result of a whole-bitmap operation.** A bitmap's value is its backing unsigned integer, so
every operator that takes an unsigned integer and gives one takes a whole bitmap too, plain or
compound, and its result is a value of the bitmap's own type. One rule covers that result, whatever
its operator. It is the arithmetic of an unsigned integer of the bitmap's width, one operation at a
time: a carry or a borrow passes from one field into the next, as it does between the digits of any
number, and a shift moves bits across fields. A bitmap is `clamp`, the default of every type
([ADR-044](adr-044-primitive-types.md)), and takes no `wrap`. So a `+`, `-` or `*` whose result
does not fit the width saturates there, as a `u8`'s does: a `bitmap8` holding 0xFF stays 0xFF under
`+<- 1`, and one holding 0 stays 0 under `-<- 1`. The width is the bitmap's own, so a `bitmap24`
saturates at 0xFFFFFF. Under `--debug` the operation panics instead, as an integer's does. Clamping
is for a value known only at run time: an operation whose operands are all known at compile time
and whose result leaves the width is E0910, as it is for an integer
([ADR-044](adr-044-primitive-types.md#compile-time-first-clamp-and-wrap-are-for-runtime-values-only)).
A `<<` loses the bits it moves past the top, as an integer's `<<` does, and no other operator's
result leaves the width. In a chain such as `(c * 4) >> 2` each operator's result is at the width
before the next operator reads it, as a `u8` chain saturates at each operator. An operand wider
than the bitmap, or signed, is not a value of that width: an operation with one is computed in the
wider type and keeps the low bits of its result, as that operand written whole to the bitmap keeps
its low bits.

The place a result goes decides its type, and a smaller operand is converted to it, as for every
integer ([ADR-024](adr-024-type-casting.md#order-of-operations-the-destinations-type-comes-first)). An operation is a whole-bitmap operation when its
result goes to a bitmap: an assignment or a compound assignment to one, an initializer, an argument,
a `return`, a conditional's arm, and an operand of another whole-bitmap operation in the same
expression. So `c <- k + 1` with a `u8` `k` is one, and `u32 r <- big + c` is not: `c` is
converted to `u32`, as a `u8` is, and a `u8` compound with a bitmap operand saturates as a `u8`. A
result that goes to no place, such as a comparison's operand or a condition, is a whole-bitmap
operation only when every operand that is not a literal is a value of that one bitmap: `(c * 4) >
0` reads the product at the width, and `(c + big) > 0x100` with a `u32` `big` is computed as
`u32`. A shift's amount is a count, not a value of the bitmap, so it goes to no place. A
whole-bitmap operation whose every operand is a constant is judged at compile time. It is then
judged as a value written whole into the place it
is stored (Field Bounds and Initializers, below). Each field takes its own bits of it: a bounded
field takes its own clamp or wrap, a field typed by an enum is clamped to its enum's nearest
member, and a field whose bits the known-bits fold fixes to no member is E0428
([Enum-Typed Fields](#enum-typed-fields), rule 2). Its `Reserved` bits are judged as a whole
write's are (Field Bounds and Initializers, below). The place may be the bitmap itself, so
`c <- c + 1` is the same operation as `c +<- 1`, or another place, as in
`mut Control d <- c + 0x03;`, a by-value argument or a `return`.

A prefix `-` takes no unsigned operand, so it takes no bitmap: `-c` is E0925, as `-x` on a `u8`
is. A constant operand is not a step of any one field, so `t +<- 0x07` below is accepted and its
result is clamped at run time. A compound assignment on one field, as in `t.SETUP +<- 7`, is a
write to that field alone, and [ADR-044](adr-044-primitive-types.md#bounded-clamp-and-wrap)'s
literal-step rule judges it: a step that is not below the field's span is E0881. A field other
than one typed by an enum takes each operator on its own, as it takes every compound assignment
(Field Bounds and Initializers, below), so `c.COUNT *<- 2` doubles `COUNT`. An `atomic` bitmap's
compound write is a read-modify-write of its backing integer, the same as a write to one of its
fields (ADR-049).

```cnx
bitmap8 Control {
    LOW[2],
    COUNT[6]
}
bitmap8 Pair {
    LOW[4],
    HIGH[4]
}
bitmap8 Timing {
    clamp(1, 7) SETUP[3],
    wrap(1, 15) HOLD[4],
    FLAG
}
mut Control c <- 0;
mut Pair pair <- 0x0F;
mut Timing t <- 0x7F; // SETUP 7, HOLD 15, FLAG 0
void main() {
    c +<- 1; // LOW 1, COUNT 0
    c +<- 0x04; // LOW 1, COUNT 1
    c +<- 0x41; // LOW 2, COUNT 17
    c <- c + 1; // the same operation as c +<- 1: LOW 3, COUNT 17
    pair +<- 1; // LOW 15 + 1 carries into HIGH: LOW 0, HIGH 1
    t +<- 0x09; // 0x88: SETUP 0 clamps to 1; HOLD 1; FLAG 1
    t +<- 0x07; // OK: 0x90: SETUP 0 clamps to 1; HOLD 2; FLAG 1
    t.SETUP +<- 7; // ERROR E0881: a step of 7 is not below SETUP's span of 7
    c *<- 2; // 0x47 * 2 is 0x8E: LOW 2, COUNT 35
    c <<<- 2; // 0x238 at 8 bits is 0x38: LOW 0, COUNT 14
    c /<- 2; // 0x1C: LOW 0, COUNT 7
    c.COUNT *<- 2; // OK: COUNT 7 becomes 14
    c <- -c; // ERROR E0925: a prefix - takes no unsigned operand
    c <- ~c; // OK: LOW 0 becomes 3, and COUNT 14 becomes 49
    pair <- 0xF0;
    pair +<- 0x20; // 0x110 does not fit 8 bits: saturates at 0xFF, LOW 15, HIGH 15
    pair -<- pair; // 0
    pair -<- 1; // -1 does not fit: saturates at 0
    pair <- 0xF0 + 0x20; // ERROR E0910: 272 is known at compile time and outside 8 bits
}
```

`cnx@0.4.1` does the arithmetic on the backing integers, `pair +<- 1`, `c *<- 2`, `c <<<- 2` and
`c /<- 2` included, but not one operation at a time at the width. It computes a chain in `int`
and converts it once, so `(c * 4) >> 2` keeps the bits `*` carries past bit 7. A compound
assignment wraps where it should saturate, so `pair +<- 0x20` stores 0x10 and `pair -<- 1` stores
0xFF, and it accepts `pair <- 0xF0 + 0x20`. It keeps the carry above bit 23 of a `bitmap24`,
compound or written whole, and of its `~`. A `bitmap32` written whole saturates where its compound
wraps, and a bitmap beside a `u8` operand saturates as a `u8`, which cuts a `bitmap24` or a
`bitmap32` to its low 8 bits. It parses no bounds on a field, so `Timing` does not parse. It
accepts `c <- -c`, as it accepts `-x` on a `u8`, and reports E0857 for `c.COUNT *<- 2`. In C it
passes a whole-bitmap operation written as an argument by value where the parameter is a pointer,
`asByte((*c) + 1)`, which makes a pointer from an integer.

A whole-bitmap operator's other operand is an integer or a bitmap of the same type. Two bitmap
types are two types, so a value of one where the other is expected is E0958: an operand beside the
other type under an arithmetic, a bitwise or a comparison operator, compound forms included, a
conditional's arm beside an arm of the other type, and a value written whole, as an initializer,
an assignment, a by-value argument or a `return`. It is E0958 with or without a `Reserved` field.
It is not E0810, the code for operands of two categories:
[ADR-024](adr-024-type-casting.md#operand-type-categories-rule-104) takes its categories from
MISRA C:2012 Rule 10.4, under which both bitmaps, as typedefs of unsigned integers, are
essentially unsigned. An integer beside a whole bitmap is
the exception: it supplies each field's bits (above). There is no implicit route and no bit-range
route between two bitmap types, since a bit index on a bitmap is E0883. The deliberate route is
field by field:

```cnx
bitmap8 Control {
    ENABLE,
    MODE[2],
    Reserved[5]
}
bitmap8 Status {
    READY,
    COUNT[7]
}
mut Control control <- 0;
Status status <- 0;
void combine(bool flag) {
    Control a <- control + status; // ERROR E0958: a Status where a Control is expected
    control |<- status; // ERROR E0958
    bool same <- (control = status); // ERROR E0958
    Control b <- (flag = true) ? control : status; // ERROR E0958
    control <- status; // ERROR E0958
    Control d <- control + status[0, 8]; // ERROR E0883: no bit index on a bitmap
    control.MODE <- status.COUNT[0, 2]; // OK: field to field
}
```

`cnx@0.4.1` accepts the first five lines, emitting `const Control a = control + status;` and
`control = status;` among them, rejects the sixth with E0883 and accepts the last.

### Overflow Behavior

- **Compile-time literals**: a value that exceeds the field's width is E0881
  ```cnx
  status.flags.Mode <- 10; // ERROR E0881: 10 exceeds the 3-bit maximum of 7
  ```
- **Typed values**: a value whose type is wider than the field is E0869, a
  constant included; name the bits with bit indexing
  ```cnx
  u8 value <- getUserInput();
  status.flags.Mode <- value; // ERROR E0869: u8 into a 3-bit field
  status.flags.Mode <- value[0, 3]; // OK: the low 3 bits, explicitly
  ```
- **One mask per write**: the write masks the value it stores once. A bit
  range no wider than the field is masked by the write at the range's width, and an
  integer literal the field holds is stored as written:
  ```c
  // status.flags.Mode <- value[0, 3];
  flags = (uint8_t)((flags & ~(0x7U << 1)) | (((value) & 0x7U) << 1));
  // status.flags.Mode <- 5;
  flags = (uint8_t)((flags & ~(0x7U << 1)) | (5U << 1));
  ```

### Enum-Typed Fields

A field often holds a value from a named set rather than a bare number: a GPIO
mode, an ADC resolution, a clock source. A field may name a cnx enum before its
name, and then holds that enum:

```cnx
enum GpioMode {
    Input,
    Output,
    Alternate,
    Analog
}

bitmap8 GpioModePair {
    GpioMode MODE0[2],
    GpioMode MODE1[2],
    Reserved[4]
}
```

The field's type is `bitmap-field-type` in the `bitmap-member` production under
[Field Bounds and Initializers](#field-bounds-and-initializers):

```ebnf
bitmap-field-type = "this" "." identifier          (* ADR-016 *)
                  | "global" "." identifier        (* ADR-057 *)
                  | identifier { "." identifier }  (* a bare or qualified name *)
                  ;
```

A field without a type is unchanged: a one-bit field is a bool, and a wider one
an unsigned integer (ADR-024). The type is a name, so `u8 Mode[3]` is a parse
error. The name must denote a cnx enum the file can see, declared in it or in a
file it includes, and is resolved as every type name is (ADR-016, ADR-057). A
name that denotes nothing is E0426, and a register type is ADR-072's E0936, as
wherever a type is written. One that denotes a struct, a bitmap or a type a C or
C++ header declares, a C enum included, is E0950.

A C or C++ header enum is rejected. Rules 3 and 4 need the enum's values, and
cnx does not read a header enum's values, so the field's width and its clamp
could not be checked. A register description that svd2cnx converts declares
cnx enums, so a register's fields do not need a header enum. ADR-017 rejects a
header name in an enum member's value for the same reason. Accepting a header
enum later breaks no program.

1. **Write.** A field takes a value of its enum, and the write is the masked
   write the same integer gets. With `GpioModePair pair`,
   `pair.MODE1 <- GpioMode.Output` and `pair.MODE1 <- 1` on an untyped twin of
   the field emit the same C.
2. **Wrong value.** A field typed by an enum takes a value of its enum and
   no other, as an enum variable does. An integer, a literal included, or a
   member of another enum, written to the field is ADR-017's E0428, whatever
   its value. A write to a bit or a bit range of the field (`pair.MODE1[0] <- true`,
   `pair.MODE1[0, 2] <- 3`) puts an integer into the enum, so it is E0428 too.
   A constant flowing into the whole bitmap is judged field by field: on a
   `bitmap16 KeyRegister { IwdgKey KEY[16] }` member, `IWDG.KR <- 0x1234` is
   E0428, because 0x1234 is no `IwdgKey`, and `IWDG.KR <- 0xAAAA` is accepted.
   It is one judgment of a value flowing into a type, the one ADR-017's E0428
   makes of an enum, so it holds wherever a value lands: an assignment, a call
   argument, a `return`, a struct literal's field, each arm of a ternary and
   each element of a list. An integer header macro is the integer it expands
   to (ADR-024), folded as E0868 folds it. A declaration's initializer is
   judged the same way, a struct literal's field inside one included.

   The result of a whole-bitmap operation ([Usage](#usage)) is judged by the
   known-bits fold. The fold follows the known bits through every
   whole-bitmap operation, at the bitmap's width and unsigned, so `~0xFE` is
   0x01. A bit is known when it is the same for every run-time value the
   operands' known bits allow, by the standard transfer functions
   ([LLVM's known-bits analysis](https://llvm.org/doxygen/structllvm_1_1KnownBits.html)
   is one). The fold is sound, not complete. A shift amount or a divisor
   known only at run time, a `%` by a constant other than a power of two,
   every bit of a `/` by such a constant but the high bits its quotient
   cannot reach, and the high bits `>>`, `/` or `%` would bring down from a left
   operand that may pass the bitmap's width are left unknown. So is every
   bit of a `+`, `-` or `*` that may saturate at run time: its result is
   then the width's largest value or 0, not the bits of the exact one, so
   `(c | 0x03) + 1` fixes no bit of a `bitmap8`, and `(c & 0x0F) + 1`,
   which cannot pass 0x10, is followed. A constant
   shift amount is followed below the width of the value shifted, the width
   a shift amount is judged against: a `u16`'s 16 bits, an integer literal's
   from its value, and the bitmap's for a value of the bitmap. A shift of a
   value of the bitmap by the bitmap's width or more is E0873, as a `u8`
   shifted by 8 is. `cnx@0.4.1` accepts it. A
   field whose every bit the fold knows, and whose bits are no member, is
   E0428 too, as a compound assignment, as its binary form, and stored into
   another place. Any other field's bits are clamped at run time (rule 4).

   ```cnx
   enum Mode {
       Idle,
       Run,
       Fault
   }
   bitmap8 Control {
       Mode MODE[2],
       COUNT[6]
   }
   void adjust(mut Control c, mut Control d, u8 raw) {
       c <- 0x03; // ERROR E0428: bits of 3 in MODE are no Mode
       c |<- 0x03; // ERROR E0428: MODE holds 3 whatever it held
       d <- c | 0x03; // ERROR E0428: the same result, stored into d
       c <- c | 0x01 | 0x02; // ERROR E0428: MODE holds 3 whatever it held
       c <- ~0x00; // ERROR E0428: 0xFF, so MODE holds 3
       c <- ~0xFE; // OK: 0x01, so MODE holds Run
       c &<- 0xFC; // OK: MODE holds 0, Idle, whatever it held
       c <- (c | 0x03) + 4; // ERROR E0428: the sum leaves MODE at 3
       c <- (c | 0x0C) / 4; // ERROR E0428: a / by a power of two moves the bits down, as >> 2 does
       c <<<- 2; // OK: MODE holds 0, Idle, whatever it held
       c |<- 0x02; // OK: MODE's low bit is c's, so the result is clamped
       c ^<- 0x07; // OK: clamped
       c +<- 3; // OK: clamped
       c <- raw; // OK: clamped
   }
   ```

   A negative constant has no bits an unsigned bitmap can take, so written
   whole or as a constant operand of `|` it is E0868, as `u8 x <- -1` is
   ([ADR-024](adr-024-type-casting.md)): `c <- -1` and `c |<- -1` are E0868.
   A negative operand of `&` is judged by the bits it clears, the bits C
   gives it: `c &<- -4` clears MODE to Idle and is accepted. `cnx@0.4.1`
   accepts `p <- -1` and `p |<- -1` on a bitmap.

3. **Width.** The enum's highest value must fit the field's width. `GpioMode`'s
   highest value is 3, which fits `[2]`; a fifth member makes it 4, and the
   bitmap declaration is E0951 at that field. So every value written fits, and
   no write of an enum-typed field is E0881 or E0869.
4. **Clamp.** A field may hold a value its enum has no member for: a register's
   bits are the device's, and a value known only at run time may be written to
   the whole bitmap. Such a value is clamped to the enum's nearest member.
   Below the lowest member it becomes the lowest, and above the highest it
   becomes the highest. In a gap between two members it becomes the closer of
   the two, and the lower one when it is as far from each. Every read of the
   field is clamped this way, so a read always gives a member. Every value
   known only at run time written to the whole bitmap is clamped this way
   too, each enum-typed field from its own bits of the value, and every other
   bit is kept: the value, or the result of a whole-bitmap operation,
   computed at the bitmap's width as [Usage](#usage) sets out. With `Control` above, `c <- raw` stores Fault in
   MODE where `raw`'s low two bits are 3, and `raw`'s COUNT bits as written.
   `c +<- 2` with MODE at Fault stores Idle in MODE and adds 1 to COUNT, and
   `c +<- 1` stores 3 in MODE, which is clamped to Fault.

   A value of the bitmap's own type that the program wrote is copied as it
   is, since each write that made it was judged or clamped. A value the
   program did not write is clamped when it is written to the whole bitmap
   or returned: a register member read whole, `ro` or `rw`, whose bits are
   the device's, and a header's variable or a C function's result, whose
   bits are C's. `c <- DEVICE.CONTROL` stores Fault in MODE where the
   device's bits hold 3. Such a value is known only at run time, so in a
   static-storage initializer it is E0909.

   A `[2]` field typed by `{ Low, High }` reads `0b10` and `0b11` as High, and
   one typed by `{ Low <- 1, Medium, High }` reads `0b00` as Low. One typed by
   `{ Off, High <- 2 }` reads `0b01` as Off, as far from High as from Off, and
   `0b11` as High. A field its enum fills from 0 with no gap takes the same
   path, and the clamp never changes its bits.

5. **Read type.** A read gives the enum. `GpioMode m <- pair.MODE1;` is
   accepted, and `u8 n <- pair.MODE1;` is ADR-024's E0945, as any enum assigned
   to an integer is. `(u8)pair.MODE1` is the conversion, as for an enum variable.
6. **Default.** A bitmap declared without an initializer holds each field at
   the start [Field Bounds and Initializers](#field-bounds-and-initializers)
   gives it, an enum-typed field at its enum's zero enumerator. With
   `bitmap8 Task { Priority PRIORITY[2], COUNT[6] }` and
   `enum Priority { Low <- 1, Medium, High }`, `Task t;` holds Low in
   PRIORITY, the whole value 0x01, wherever `t` is declared.

A one-bit field takes a type too, `Polarity POL`, and then holds the enum, not
a bool. A typed field's `.type_bit_length` is its declared width, not its
enum's (ADR-058): with `enum Mode { M0, M1, M2, M3 }` and `Mode P[3]`,
`s.P.type_bit_length` is 3, and `Mode`'s own is 2. A field has no memory of
its own, so `s.P.memory_byte_length` is E0867, as on any field. A subscript of
a typed field is measured against the field's own width, as an integer field's
is, so `s.MODE[0]` on a `[2]` field is no E0856. A read of a bit or a bit range
of the field takes it out of the clamped value the field reads as. A write of
one is E0428 (rule 2). A typed field reads as its enum, so a compound operator
on it (`s.MODE +<- 1`) applies an operator to an enum, which is
[ADR-017](adr-017-enums.md#type-safety-rules)'s E0925, and a typed field of a
register member written with the one value the member's hardware ignores is
E0872 ([ADR-072 Part 2](adr-072-safe-hardware-abstraction.md#part-2-w1cwow1s-codegen-fix)):
the field's value is the enum member's.

The rules hold the same way whatever holds the bitmap: a variable, a struct
field, an array element, a scope member, or a register member (ADR-072):

```cnx
register GpioPort {
    0x00 rw GpioModePair MODER
}
GpioPort GPIOA(0x48000000);

void configure() {
    GPIOA.MODER.MODE1 <- GpioMode.Output;
}
```

`cnx@0.4.1` parses no type before a field's name, so it rejects each example in
this section as written.

#### Generated C

A bitmap is still its backing integer: a typed field changes no declaration,
in the `.h` or the `.hpp`. A write emits the integer write. Every clamp into an
enum is one helper, `cnx_clamp_enum`, which makes the one decision of rule 4.
It reads the enum's run table: the first and last value of each run of
consecutive members, lowest first. An enum with no gap is one run. The table
is a `static const` array, emitted once in the `.c` or `.cpp` for each enum a
file clamps into, and the helper is emitted once and serves every enum. It
works in `uint32_t` rather than the enum, so it needs no enum declared above
it. Its loop stops at the first run that ends at or above the value, so for an
enum with no gap it makes one pass.

Every read passes the field's bits through the helper and converts what it
returns to the enum. A read of a bit or a bit range of the field takes it out
of what the helper returns, without the conversion, so the shift's operand is
unsigned, not the enum (MISRA C:2012 Rule 10.1). The helper takes the bits as
its parameter, so they are read once, since the field of a register member is
a `volatile` access a conditional would make twice:

```c
// pair.MODE1 <- GpioMode.Output;  (and pair.MODE1 <- 1 on an untyped field)
pair = (uint8_t)((pair & ~(0x3U << 2)) | (1U << 2));

// pair.MODE0 <- mode;  -- a value known only at run time: an enum is no
// operand of `&` (MISRA C:2012 Rule 10.1), so it is converted first
pair = (uint8_t)((pair & ~(0x3U << 0)) | (((uint32_t)mode & 0x3U) << 0));

static inline uint32_t cnx_clamp_enum(uint32_t bits, const uint32_t runs[], uint32_t length) {
    uint32_t clamped = runs[length - 1U];
    uint32_t below = runs[0U];
    for (uint32_t i = 0U; i < length; i += 2U) {
        const uint32_t first = runs[i];
        const uint32_t last = runs[i + 1U];
        if (bits <= last) {
            if (bits >= first) {
                clamped = bits;
            } else if ((i == 0U) || ((first - bits) < (bits - below))) {
                clamped = first;
            } else {
                clamped = below;
            }
            break;
        }
        below = last;
    }
    return clamped;
}

static const uint32_t cnx_enum_runs_GpioMode[2U] = {0U, 3U};
static const uint32_t cnx_enum_runs_Level[4U] = {0U, 0U, 2U, 2U};
static const uint32_t cnx_enum_runs_Polarity[2U] = {0U, 1U};

// GpioMode m <- pair.MODE1;  -- GpioMode fills [2]: the clamp changes nothing
const GpioMode m = (GpioMode)cnx_clamp_enum((((uint32_t)pair >> 2) & 0x3U), cnx_enum_runs_GpioMode, 2U);

// Level l <- flags.LEVEL;  -- Level { Off, High <- 2 } in a [2] field
const Level l = (Level)cnx_clamp_enum((((uint32_t)flags >> 0) & 0x3U), cnx_enum_runs_Level, 4U);

// bool high <- flags.POL2[1];  -- a bit of the clamped value, never the enum
const bool high = ((((cnx_clamp_enum((((uint32_t)flags >> 2) & 0x3U), cnx_enum_runs_Polarity, 2U) >> 1U) & 0x1U)) != 0U);
```

A value known only at run time written to the whole bitmap passes through a
second helper, once for each enum-typed field that can hold a non-member. The
innermost call takes the value, so the value is evaluated once. The helper
takes the field's mask and offset, clamps the field's bits through
`cnx_clamp_enum`, and keeps every other bit. There is one for each backing
type, which takes and returns the bitmap's own type. The result of a
whole-bitmap operation, compound or written whole, is computed at the bitmap's
width ([Transpilation](#transpilation)) and passes through it the same way,
inside the read-modify-write loop of an `atomic` bitmap (ADR-049). A field its
enum fills from 0 with no
gap is never clamped, and a bitmap with no other enum-typed field is written
as is:

```c
// c <- raw;  -- Mode's values, 0 to 2, in a [2] field at bit 0
c = cnx_clamp_enum_field_u8(raw, 0x3U, 0U, cnx_enum_runs_Mode, 2U);

// c +<- 2;  and  c <- c + 2;  -- the sum saturates at the bitmap's width, then MODE is clamped
c = cnx_clamp_enum_field_u8(cnx_clamp_add_u8(c, 2), 0x3U, 0U, cnx_enum_runs_Mode, 2U);

static inline uint8_t cnx_clamp_enum_field_u8(uint8_t value, uint32_t mask, uint32_t offset, const uint32_t runs[], uint32_t length) {
    const uint32_t whole = (uint32_t)value;
    const uint32_t clamped = cnx_clamp_enum((whole >> offset) & mask, runs, length);
    return (uint8_t)((whole & ~(mask << offset)) | (clamped << offset));
}
```

The shape is MISRA C:2012's:

- **Rule 10.8.** The bitmap is widened to `uint32_t` before it is shifted and
  masked, so no composite expression is cast to a wider type. The write
  helper's result is cast to the narrower backing type, of the same essential
  type category. The conversion to the enum takes the helper's call as its
  operand, so no composite expression is cast to another essential type
  category either.
- **Rule 10.1.** A bit or a bit range of the field is shifted and masked out
  of the helper's `uint32_t` result, not out of the enum, so no shift has an
  essentially enum operand.
- **Rule 15.4.** The helper's loop has one `break`.
- **Rule 10.5 (advisory), a deviation.** Where the field's value is read, the
  helper's `uint32_t` result is converted to the enum, a cast the rule calls
  inappropriate. It is how a register's bits become the enum the program
  reads, and it is safe: the helper returns the bits only when they lie in a
  run of the enum's members, and otherwise a run's first or last value, so
  the result is always a member of the enum. The helper's generated comment
  records the deviation, and [MISRA compliance](../misra-compliance.md) lists
  it at Rule 10.5.

C++ spells each conversion to the enum, and the widening of the bitmap the
helper reads, `static_cast<…>(…)`, as it spells its other casts. A write's
conversion of an enum value to `uint32_t` is written `(uint32_t)` in both, as
the masked write's other widening casts are.

### C Header Bit-Fields

A bit-field of a struct declared in a C header takes a bitmap field's rules.
The number after `:` is the bits it holds; its C
type gives only its signedness and the storage it is packed in, so
`unsigned int mode : 3` holds 0 through 7 on every target. The same holds in a
struct initializer, `CReg r <- { mode: 13 }`, and in one nested inside it. C
keeps only the low bits of a value that does not fit, so `r.mode = 13` would
read back 5:

```c
typedef struct {
    unsigned int mode : 3;
    signed int level : 3;
} CReg;
```

```cnx
r.mode <- 13; // ERROR E0881: 13 exceeds the 3-bit maximum of 7
r.level <- -5; // ERROR E0881: below the 3-bit minimum of -4
r.mode <- m; // ERROR E0869: u8 into a 3-bit field
r.mode <- m[0, 3]; // OK
r.mode +<- 1; // at 7, stores 7: clamps at the field's 3 bits
u8 x <- r.wide; // ERROR E0869 for `unsigned int wide : 12`
```

A compound assignment to a header bit-field clamps at the field's width, as an
operand from a C header does in cnx arithmetic ("A C value clamps" in
[ADR-044](adr-044-primitive-types.md#scope-expressions-not-just-compound-assignment)).
The header's own C code keeps C's semantics, so `r.mode += 1;` in C reads back 0.
A bit-field whose width cnx cannot read stays E0946 for every read and write,
compound or not (below).

A bit-field whose type, typedefs followed, says neither `signed` nor
`unsigned` is neither read nor written. C lets the
compiler choose whether it is signed (C11 6.7.2p5), and `-funsigned-bitfields`
changes the choice, so no range cnx could judge it by is right for every build.
`int32_t` is one: cnx reads it by name, and newlib spells it `long int`, which
arm-none-eabi-gcc makes unsigned under that flag. An unsigned bit-field always
says `unsigned`, so `uint32_t` and `unsigned int` fields are unaffected:

```c
typedef struct {
    int pi : 3;          // -4..3 by default, 0..7 with -funsigned-bitfields
    int32_t fixed : 3;   // the same on arm-none-eabi
    signed int si : 3;   // -4..3 everywhere
} SReg;
```

```cnx
r.pi <- 1;           // ERROR E0944: declare it signed int or unsigned int
i8 q <- r.fixed;     // ERROR E0944
r.si <- -4;          // OK
```

A width written as an expression or a macro is read as C reads it:
integer literals, arithmetic, bitwise and logical operators, parentheses, and the
header's object-like macros of them, each substituted as its text, as the
preprocessor does, so `W * 2` with `#define W 1 + 2` is 5 bits. A width
that reads a macro some header `#undef`s is not read, because cnx sees only
the final definition and C may have used an earlier one. So is one that reads a
macro defined again to another body with no `#undef` between, and one that
reads a macro named like a value or a typedef a header declares: an
enumerator (one inside a struct too, which C gives file scope), a variable, a
function, or a typedef, which a width reads as a cast. cnx cannot tell which
one C read there. A struct, enum, class or namespace tag names no value, so it
does not stop a width. Only the headers the reading file's own compile opens
count. A width cnx cannot read, such as
`sizeof(uint8_t)`, gives the field no range a value could be judged by, so it
is neither read nor written, by a chain or by `{ field: value }`. A width whose value would differ between the
target's `int` widths, or between the macros of two files that include the
header, is one cnx cannot read; a file that never includes the header does not
read its width, so its macros do not count. E0946 names which cause applies:

```c
#define MODE_BITS 3
typedef struct {
    uint32_t sum : 1 + 2;              // 3 bits
    uint32_t mode : MODE_BITS;         // 3 bits
    uint32_t sized : sizeof(uint8_t);  // a width cnx does not read
} WReg;
```

```cnx
r.sum <- 13;         // ERROR E0881: 13 exceeds the 3-bit maximum of 7
r.mode <- v;         // ERROR E0869: u8 into a 3-bit field
r.sized <- 1;        // ERROR E0946: cnx cannot read its width
```

### Field Bounds and Initializers

A hardware field is often narrower in meaning than in width. The ADC `SQR1.SQ1` field of an
STM32H725 is 5 bits wide, but the part has only channels 0 to 19. Without bounds, a bitmap can
say "5 bits" and nothing more, and `cnx@0.4.1` stores channel 25:

```cnx
#pragma target cortex-m7
bitmap32 AdcSqr1 {
    L[4],
    Reserved1[2],
    SQ1[5],
    Reserved2[1],
    SQ2[5],
    Reserved3[15]
}
register Adc {
    0x30 rw AdcSqr1 SQR1,
}
Adc ADC1(0x40022000);
void main() {
    ADC1.SQR1.SQ1 <- 25;
}
```

`cnx@0.4.1` emits:

```c
ADC1__SQR1 = (ADC1__SQR1 & ~((uint32_t)0x1FU << 6)) | ((uint32_t)25U << 6);
```

A bitmap field takes `clamp` and `wrap`, bare or bounded, exactly as a variable does, and every
rule of [ADR-044](adr-044-primitive-types.md#bounded-clamp-and-wrap) holds for a field. This
section states what is particular to a field. A CMSIS-SVD `<writeConstraint><range>` narrower
than its field becomes the field's bounds when it is imported
([ADR-072 Part 3](adr-072-safe-hardware-abstraction.md#svd-to-cnx-mapping)).

**The form.** The modifier stands before the field, where a struct field puts it. A field may
carry an initializer after its width:

```ebnf
bitmap-member = [ overflow-modifier ] [ bitmap-field-type ] member-name [ "[" integer "]" ]
                [ "<-" constant ] ;
```

`overflow-modifier` is ADR-044's production, and `bitmap-field-type` is the enum a field holds
([Enum-Typed Fields](#enum-typed-fields)). A reserved word may name a bitmap field
([ADR-072](adr-072-safe-hardware-abstraction.md#names)), so the next token tells the two apart:
`clamp[2]`, `clamp <- true`, `clamp,` and `clamp }` are a field named `clamp`, and `clamp(` and
`clamp Name` are the modifier. Without an initializer only `,` or `}` follows a field, so `<-`
there is not ambiguous. The examples below use these declarations:

```cnx
bitmap32 AdcSqr1 {
    L[4],
    Reserved1[2],
    clamp(0, 19) SQ1[5],
    Reserved2[1],
    clamp(0, 19) SQ2[5],
    Reserved3[15]
}
register Adc {
    0x30 rw AdcSqr1 SQR1,
}
Adc ADC1(0x40022000);

bitmap32 FmcBtr {
    ADDSET[4],
    wrap(1, 15) ADDHLD[4],
    clamp(1, 255) DATAST[8] <- 255,
    Reserved[16]
}
register Fmc {
    0x04 rw FmcBtr BTR1,
}
Fmc FMC(0x52004000);
```

`cnx@0.4.1` parses no `clamp` or `wrap` and no initializer on a field, so it rejects these
declarations as written, and with them each example below that uses `ADC1`, `FMC` or `FmcBtr`.

**A field with no modifier is `clamp`**, as a variable is, and a bare `clamp` or `wrap` uses the
limits of the field's own width. A field's modifier governs a write to that field, a compound
assignment on it included. Every field takes compound assignment, except a field typed by an
enum, since an enum takes no arithmetic (E0925, [ADR-017](adr-017-enums.md#type-safety-rules)). The whole
bitmap takes the arithmetic operators all the same, and its carry passes through a field whatever
the field's modifier (Usage, above):

```cnx
enum Mode {
    Idle,
    Run,
    Fault
}
bitmap8 Counters {
    wrap SEQ[4],
    LEVEL[2],
    Mode MODE[2]
}
mut Counters counters <- 0xBF; // SEQ 15, LEVEL 3, MODE Fault
void main() {
    counters.SEQ +<- 1; // wrap: 15 becomes 0
    counters.LEVEL +<- 1; // no modifier, so clamp: 3 stays 3
    counters.MODE +<- 1; // ERROR E0925: an enum takes no arithmetic
    counters +<- 0x01; // OK: SEQ 1, LEVEL 3, MODE Fault
    counters +<- 0x0F; // OK: 0xC0: SEQ 0, LEVEL 0, MODE 3 clamps to Fault
    FMC.BTR1.ADDHLD +<- 1; // wrap(1, 15) at 15: stores 1
}
```

`cnx@0.4.1` parses no `clamp` or `wrap` and no enum type on a field, so it rejects this example as
written.

**A field read is an operand of its read type**, `u8` for a field of at most 8 bits, and an
operation on it follows ADR-044's rule for mixed operands. A bounded field is a bounded operand.
A field with a bare modifier or none is an operand of its read type with that modifier, and the
store narrows the result into the field:

```cnx
bitmap8 Nibbles {
    LOW[4],
    HIGH[4]
}
void add(Nibbles p) {
    FMC.BTR1.ADDHLD -<- 2; // wrap(1, 15) at 1, the literal 2: the exact -1 stores 14
    u8 sum <- p.HIGH + 250; // HIGH at 15: saturates at u8 to 255
}
```

**A constant outside a field's bounds is E0881**, at the write. That includes a constant a name
folds to and a field initializer. An initializer on a field without bounds is accepted:

```cnx
bitmap16 Bus {
    clamp(1, 255) DATAST[8] <- 0, // ERROR E0881: 0 is outside 1 to 255
    SEQ[4] <- 3, // OK: it defines SEQ
    SPARE[4]
}
void main() {
    ADC1.SQR1.SQ1 <- 19; // OK
    ADC1.SQR1.SQ1 <- 25; // ERROR E0881: 25 is outside SQ1's bounds 0 to 19
    u8 CHANNEL <- 25;
    ADC1.SQR1.SQ1 <- CHANNEL[0, 5]; // ERROR E0881: it folds to 25
    FMC.BTR1.ADDHLD <- 0; // ERROR E0881: 0 is outside ADDHLD's bounds 1 to 15
}
```

`cnx@0.4.1` parses no bounds and no initializer on a field, so it rejects this example as written.

**A run-time value is narrowed at the write, before it is masked into the field.** Width is
judged by type ([ADR-044](adr-044-primitive-types.md#bounded-clamp-and-wrap)), so a value
whose type is wider than the field is E0869, bounded or not:

```cnx
void select(u8 ch) {
    ADC1.SQR1.SQ1 <- ch; // ERROR E0869: u8 into a 5-bit field
    ADC1.SQR1.SQ1 <- (clamp(0, 19) u8)ch; // ERROR E0869: the cast's type is u8
    ADC1.SQR1.SQ1 <- ch[0, 5]; // OK: 0 to 31, clamped to 0 to 19
}
```

`cnx@0.4.1` parses no bounds on a cast either, so it rejects this example as written.

```c
// ADC1.SQR1.SQ1 <- ch[0, 5];   (clamp(0, 19) SQ1[5])
ADC1__SQR1 = (ADC1__SQR1 & ~((uint32_t)0x1FU << 6)) |
             ((uint32_t)cnx_clamp_bounds_u8((uint8_t)(ch & 0x1FU), 0U, 19U) << 6);
```

`ch[0, 5]` drops `ch`'s high bits before the clamp, so channel 40 stores 8, not 19. A program
that wants 19 clamps first and extracts after: `clamp(0, 19) u8 channel <- ch;` then
`ADC1.SQR1.SQ1 <- channel[0, 5];`. At a bound that is the field's own limit, the modifier
decides only the other end: no `[0, 4]` extraction yields 16, so `wrap(1, 15) ADDHLD[4]` changes
only a run-time 0, to 15, where `clamp(1, 15)` would store 1.

**A field is narrowed when it is read wherever
[ADR-044](adr-044-primitive-types.md#bounded-clamp-and-wrap) narrows a read**, by its own modifier:
a register member, a `volatile` bitmap and a global bitmap among them. A global bitmap counts alone,
in a struct and in an array, because the generated header declares it and C code can write it. A
field of a bitmap that only cnx writes, such as a local, needs no narrowing. The register is read
once:

```cnx
volatile mut FmcBtr shared <- 0x0000FF10; // also written by a DMA transfer
mut FmcBtr saved <- 0x0000FF10; // the generated header declares it
void sample() {
    FmcBtr preset <- 0x0000FF10;
    u8 channel <- ADC1.SQR1.SQ1; // clamp(0, 19): bits of 25 read as 19
    u8 dataTime <- FMC.BTR1.DATAST; // clamp(1, 255): bits of 0 read as 1
    u8 hold <- FMC.BTR1.ADDHLD; // wrap(1, 15): bits of 0 read as 15
    u8 seen <- shared.ADDHLD; // narrowed: a 0 written by the DMA reads as 15
    u8 held <- saved.ADDHLD; // narrowed: a 0 written by C code reads as 15
    u8 kept <- preset.ADDHLD; // no narrowing: a local, which only cnx writes
}
```

```c
uint8_t channel = cnx_clamp_bounds_u8((uint8_t)((ADC1__SQR1 >> 6) & 0x1FU), 0U, 19U);
uint8_t dataTime = cnx_clamp_bounds_u8((uint8_t)((FMC__BTR1 >> 8) & 0xFFU), 1U, 255U);
uint8_t hold = (uint8_t)cnx_wrap_bounds_i32((int32_t)((FMC__BTR1 >> 4) & 0xFU), 1, 15);
```

**A field initializer is the field's starting value, and defines the field.** A field with an
initializer can be read at once. A field without one has its storage start at its `low` when its
bounds exclude 0, at its enum's zero enumerator ([ADR-017](adr-017-enums.md#default-value)) when it
is typed by an enum, and at 0 otherwise. A bounded field without one must be written before it is
read, in a local, a global or a scope variable, as
[ADR-044](adr-044-primitive-types.md#bounded-clamp-and-wrap) requires of every bounded place.
A register member's fields are the device's, so they can be read at any time. A variable
initializer replaces the field initializers, and each field is judged by its bounds:

```cnx
mut FmcBtr timing; // a global with no variable initializer
mut FmcBtr loaded <- 0x0000FF10; // ADDHLD 1 and DATAST 255: every field defined
mut FmcBtr zeroed <- 0; // ERROR E0881: DATAST, clamp(1, 255), would be 0
void report() {
    u8 data <- timing.DATAST; // OK: 255, defined by the field initializer
    u8 hold <- timing.ADDHLD; // ERROR E0381: not written before it is read
    timing.ADDHLD <- 3;
    u8 again <- timing.ADDHLD; // OK: 3
    u8 live <- FMC.BTR1.ADDHLD; // OK: read from the device and narrowed
}
```

```c
FmcBtr timing = 0x0000FF10U; /* ADDHLD 1 at bit 4, DATAST 255 at bit 8 */
```

**A whole-value write is judged field by field.** A write of the whole bitmap sets every field's
bits at once, and is judged as if each field were written separately. A constant whose bits at a
bounded field lie outside its bounds is E0881. A constant whose bits at a field typed by an enum are
not a member is E0428 ([ADR-017](adr-017-enums.md)), as an initializer and as a write. A run-time
value written whole follows each field's own clamp or wrap rule, field by field, and a field typed
by an enum is clamped to its enum's nearest member ([Enum-Typed Fields](#enum-typed-fields), rule
4). The result of a whole-bitmap operation is judged this way too, whatever its operator (Usage,
above):

```cnx
enum Mode {
    Idle,
    Run,
    Fault
}
bitmap8 Status {
    Mode MODE[2],
    COUNT[6]
}
mut Status boot <- 0x03; // ERROR E0428: bits of 3 in MODE are not a Mode
void load(u8 raw) {
    FMC.BTR1 <- 0; // ERROR E0881: puts DATAST, clamp(1, 255), at 0
    FMC.BTR1 <- readBus(); // a raw u32: DATAST 0 is stored as 1, ADDHLD 0 as 15
    FMC.BTR1 ^<- 0x0000FF00; // a run-time result: a DATAST of 255 flips to 0, stored as 1
    mut Status c <- 0;
    c <- 0x03; // ERROR E0428: bits of 3 in MODE are not a Mode
    c <- raw; // OK: a run-time 3 in MODE's bits clamps to Fault
    c |<- 0x01; // a run-time result: a MODE of Fault becomes the bits of 3, stored as Fault
    c |<- 0x03; // ERROR E0428: MODE holds 3 whatever it held
}
```

`cnx@0.4.1` parses no field typed by an enum and no bounds on a field, so it rejects this example
as written.

**No write changes a `Reserved` bit**, in a register or in a bitmap in RAM. A write that would
change one is E0957:

- A declaration's initializer, the implicit zero included, is the starting state, not a write.
  A constant initializer that sets a `Reserved` bit is E0957.
- No later write, constant or run time, field or whole value, may change a `Reserved` bit. A
  constant whole-value write that sets one is E0957.
- A value of the same bitmap type may be copied whole, as an initializer or as a write, and its
  `Reserved` bits come along as they were in the source. A run-time integer given whole to a RAM
  bitmap with a `Reserved` field is E0957, as an initializer or as a write, because cnx cannot show
  that it leaves those bits alone. A value of another bitmap type is E0958 (Usage, above).
- The result of a whole-bitmap operation (Usage, above) is a value of the bitmap's own type,
  whatever its operator. Storing it anywhere is judged as a whole write of it into the
  destination: an initializer, an assignment, the same place's compound assignment included, a
  by-value argument and a `return`. Each `Reserved` bit of the result is followed from its bitmap
  operand's, the left one when both are bitmaps of that type, whatever that operand held. A bit
  that is the operand's own, unchanged, is copied as a same-type value's is. A bit the operation
  sets, clears or flips whatever the operand held changes a `Reserved` bit at compile time, so it
  is E0957 wherever the result goes, as a constant written whole that sets one is. A bit that
  depends on a value known only at run time, an operand or a carry, borrow or shift out of a
  field below, is judged as a run-time integer written whole: E0957 into a RAM bitmap with a
  `Reserved` field, and kept as read in a readable register (below). This judges only the
  `Reserved` bits; every other field is judged as a whole-value write judges it (above).
- On a register the program can read, a write keeps the `Reserved` bits as they were read, which
  is how it leaves them unchanged. A write that is composed with a read of the register, as
  [ADR-072](adr-072-safe-hardware-abstraction.md#svd-to-cnx-mapping)'s write views are, counts as
  readable. A same-type copy into a readable register keeps the register's own `Reserved` bits,
  so the source's are not written.
- A register that is not read before a write, which is a `wo` member and the direct-store modes
  `w1c`, `w1s` and `w0c`, is written with a plain store of every bit. If its layout has a
  `Reserved` field, every store to it would write that field, so every store to it is E0957, a
  field write and a whole-value write alike. No fill value is chosen, neither the reset value nor
  the mode's no-effect value: the part description must define those bits.

```cnx
bitmap8 Control {
    ENABLE,
    MODE[2],
    Reserved[5]
}
register Device {
    0x00 rw Control CONTROL,
    0x04 wo Control COMMAND,
}
Device DEVICE(0x40001000);
mut Control shadow; // every bit starts at 0, which is allowed
Control preset <- 0x80; // ERROR E0957: the initializer sets a Reserved bit
void apply(Control incoming, u8 raw) {
    Control a <- incoming; // OK: the same type, its bits copied as they are
    Control b <- 0x07; // OK: a constant with every Reserved bit 0
    Control c <- raw; // ERROR E0957: an integer could set a Reserved bit
    DEVICE.CONTROL.MODE <- 2; // OK: CONTROL is read first, and its Reserved bits are kept
    DEVICE.CONTROL <- incoming; // OK: CONTROL keeps its own Reserved bits
    DEVICE.CONTROL <- 0x80; // ERROR E0957: the constant sets a Reserved bit
    DEVICE.COMMAND.ENABLE <- true; // ERROR E0957: a wo store writes COMMAND's Reserved bits too
    shadow <- incoming; // OK: the same type
    shadow <- raw; // ERROR E0957: an integer could set a Reserved bit
    shadow.MODE <- 1; // OK: a field write leaves the Reserved bits alone
    shadow +<- 0x02; // ERROR E0957: a carry out of MODE could change a Reserved bit
    DEVICE.CONTROL +<- 0x02; // OK: CONTROL keeps its Reserved bits as read
    shadow +<- 0x08; // ERROR E0957: flips Reserved bit 3 whatever shadow held
    shadow +<- raw; // ERROR E0957: a run-time operand could set a Reserved bit
    DEVICE.CONTROL +<- raw; // OK: CONTROL keeps its Reserved bits as read
    Control d <- shadow + 0x02; // ERROR E0957: a carry out of MODE could change a Reserved bit
    Control e <- shadow + raw; // ERROR E0957: raw could change a Reserved bit
    DEVICE.CONTROL <- shadow + raw; // OK: CONTROL keeps its Reserved bits as read
    shadow |<- raw; // ERROR E0957: raw could set a Reserved bit
    Control x <- shadow & 0xFF; // OK: keeps every Reserved bit
    Control y <- shadow & 0x07; // ERROR E0957: clears Reserved bits 3-7
    shadow |<- 0x02; // OK
    DEVICE.CONTROL |<- raw; // OK: CONTROL keeps its Reserved bits as read
    shadow <- ~shadow; // ERROR E0957: ~ flips every Reserved bit
    DEVICE.CONTROL <- ~shadow; // ERROR E0957: ~ flips every Reserved bit, wherever it goes
}
```

`cnx@0.4.1` checks no `Reserved` field, so it accepts every line above. It emits these for the
two register field writes. `CONTROL` keeps its other bits, and the `wo` store writes every bit of
`COMMAND`, its `Reserved` bits included:

```c
DEVICE__CONTROL = (uint8_t)((DEVICE__CONTROL & ~(0x3U << 1)) | (2U << 1));
DEVICE__COMMAND = (uint8_t)(1U << 0);
```

**A store to one field of a register that is not read first writes 0 to the other fields.** If
one of them has bounds that exclude 0, that store is E0881, as a constant written outside the
bounds is. A whole-value write with every field inside its bounds is accepted:

```cnx
bitmap8 Command {
    START,
    clamp(1, 7) LEVEL[3],
    STOP,
    SPARE[3]
}
register Pump {
    0x08 wo Command COMMAND,
}
Pump PUMP(0x40002000);
void main() {
    PUMP.COMMAND.START <- true; // ERROR E0881: the store writes 0 to LEVEL, outside 1 to 7
    PUMP.COMMAND <- 0x05; // OK: START 1, LEVEL 2, STOP 0, SPARE 0
}
```

`cnx@0.4.1` parses no bounds on a field, so it rejects this example as written.

**Each operand is evaluated once** ([ADR-044](adr-044-primitive-types.md#bounded-clamp-and-wrap)).
A compound assignment on a register field reads the register once into a temporary and writes it
once. A run-time whole-value write evaluates its right side once, and a whole-bitmap operation
evaluates each operand once for all the fields, not once for each field. A field
compound assignment whose subscript has a side effect is E0890, as every bitmap-field write with
one is ([ADR-007](adr-007-type-aware-bit-indexing.md#bit-access)). A compound
assignment on a whole bitmap array element is not a field write, and evaluates its subscript once
by [ADR-044](adr-044-primitive-types.md#bounded-clamp-and-wrap)'s evaluate-once rule. A narrowed
register read reads the register once:

```cnx
bitmap8 Pair {
    LOW[4],
    HIGH[4]
}
mut Pair[4] pairs <- [0*];
mut u8 cursor <- 0;
u8 next() {
    cursor +<- 1;
    return cursor[0, 2];
}
void main() {
    pairs[next()] +<- 1; // OK: next() is called once
}
```

The generated C, with illustrative names:

```c
// FMC.BTR1.ADDHLD +<- 1;   (wrap(1, 15) ADDHLD[4])
{
    uint32_t cnx_register = FMC__BTR1;
    int32_t cnx_field = cnx_wrap_bounds_i32((int32_t)((cnx_register >> 4) & 0xFU), 1, 15);
    cnx_field = cnx_wrap_bounds_i32(cnx_field + 1, 1, 15);
    FMC__BTR1 = (cnx_register & ~((uint32_t)0xFU << 4)) | ((uint32_t)cnx_field << 4);
}
// FMC.BTR1 <- readBus();   (a readable register: Reserved bits kept as read; the order of
//                           the call and the register read is illustrative only)
{
    uint32_t cnx_value = readBus();
    uint32_t cnx_register = FMC__BTR1;
    FMC__BTR1 =
        (cnx_register & 0xFFFF0000U) | (cnx_value & 0x0000000FU) |
        ((uint32_t)cnx_wrap_bounds_i32((int32_t)((cnx_value >> 4) & 0xFU), 1, 15) << 4) |
        ((uint32_t)cnx_clamp_bounds_u8((uint8_t)((cnx_value >> 8) & 0xFFU), 1U, 255U) << 8);
}
```

**Declaration errors particular to a field**, beside ADR-044's:

1. A bound must fit the field's width, not the backing integer's. Otherwise it is E0954.
2. A field typed by an enum and a `Reserved` field take no bounds, and a `Reserved` field takes
   no initializer. Each is E0955. A 1-bit field is a bool, which takes no `clamp` or `wrap`,
   bounded or not (ADR-044), and that is E0955 too.

```cnx
bitmap8 Bad {
    clamp(0, 20) MODE[4], // ERROR E0954: a 4-bit field holds at most 15
    clamp(0, 3) Reserved1[2], // ERROR E0955: bounds on a Reserved field
    Reserved2[1] <- 0, // ERROR E0955: an initializer on a Reserved field
    clamp(1, 1) ENABLE // ERROR E0955: a 1-bit field is a bool
}
bitmap8 Flags {
    wrap ENABLE, // ERROR E0955: a 1-bit field is a bool
    REST[7]
}
```

`cnx@0.4.1` parses no bounds, no `clamp` or `wrap` and no initializer on a field, so it rejects
this example as written, with parse errors in place of these codes.

**Where it applies.** The bounds apply to every bitmap field, in a register or not, on every
path a field write is reached by: a variable, a struct member, an array element, a scope member,
a register member and a register parameter. They apply to the field a write names, whatever the
member's access (`rw`, `wo`, `w1c`, `w1s`, `w0c`, or an ADR-072 write view), when the write is
not already E0957:

```cnx
struct Bank {
    FmcBtr timing;
}
mut Bank bank <- { timing: 0x0000FF10 };
mut FmcBtr[2] spare <- [0x0000FF10*];
void main() {
    bank.timing.ADDHLD <- 0; // ERROR E0881: 0 is outside 1 to 15
    spare[1].DATAST <- 0; // ERROR E0881: 0 is outside 1 to 255
}
```

### Transpilation

```c
// bitmap8 MotorFlags transpiles to:
typedef uint8_t MotorFlags;

// status.flags.Running <- true becomes:
status.flags = (uint8_t)((status.flags & ~(1U << 0)) | (1U << 0));

// status.flags.Mode <- 5 becomes:
status.flags = (uint8_t)((status.flags & ~(0x7U << 3)) | (5U << 3));

// u8 mode <- status.flags.Mode becomes:
const uint8_t mode = (uint8_t)((status.flags >> 3) & 0x7U);
```

Every whole-bitmap operation is written at the bitmap's width, one operation at
a time. A `+`, `-` or `*` whose every operand is a value the bitmap's width
holds calls ADR-044's saturating helper of that width, the one a `u8`, a `u16`
or a `u32` calls, which panics under `--debug`. Such an operand is an unsigned
integer no wider than the bitmap, a value of the bitmap, or a constant from 0
to the bitmap's largest value. Each operator of a chain is one operation, and
the result of the one before it is a value of the bitmap, so `p + x - wide`
with a `u8` `x` and a `u32` `wide` saturates `p + x`, as `(p + x) - wide`
does. A `bitmap24` has a helper of its own, which
saturates at 0xFFFFFF in a `uint32_t`. The helper's second parameter is the
wider type, so no operand is promoted to `int`, where `0xFFFF * 0xFFFF`
overflows, which C leaves undefined.

Every other operation, and a `+`, `-` or `*` with an operand that is wider
than the bitmap or signed, is computed in an unsigned type of at least 32 bits
that is at least as wide as the bitmap and as its widest integer operand:
`uint32_t`, or `uint64_t` when an operand is a 64-bit type. An operand whose
value cnx knows, an integer literal, an enum member or an integer C macro whose
value cnx reads, is as wide as that value: one past `0xFFFFFFFF` is a 64-bit
operand. Every integer operand is converted to that type, so no operand is
promoted to `int`, and no signed 64-bit operand makes the operation signed. An
operand whose type or width cnx cannot settle, such as a C macro whose value
cnx cannot read, is an integer of unknown width when cnx does not know it to be
a float: the operation is computed in `uint64_t` and the operand is converted
with the others. C converts any integer type to `uint64_t`, and the low bits of
`~`, `|`, `&`, `^`, `+`, `-`, `*` and `<<` are the same in any integer type C
could compute them in. Nothing of a `/`, `%` or `>>` of such an operand is
known at compile time; written whole to a field typed by an enum, its result is
clamped. A float operand is not converted, and only the value of `+`, `-` or
`*` on constants is known of an operation with one. A float macro cnx cannot
read is converted as an integer and loses its fraction. A shift's count is not
a value operand: it is not converted and does not widen the operation. The
result is converted back to the backing type (MISRA C:2012 Rule 10.3), which
keeps its low bits. A `bitmap24`, in a `uint32_t`, is masked to its 24 bits as
well. A `~` is written as `^` with every bit of the width, the same value:
GCC reports `-Wbool-operation` for a `~` of a converted comparison, which
`~(c & 0x01)` folds to. Each operand is parenthesized when it has an operator,
so `p &<- x | 0x10` is `p & (x | 0x10)`.

A divisor the fold knows to be 0 at the width is E0800, or E0802 for `%`
(ADR-051): `b / (x & 0x00)`, and `0x05 / (WIDE | 0)` with a `u16 WIDE` of 0x100
into a `bitmap8`.
A chain is written one operator at a time, and a compound assignment is written
as its form written whole is, so the two store one value. An operation whose
operands are all known at compile time and whose result leaves the width is
E0910 ([Usage](#usage)). A static-storage initializer whose every operand is a
constant is written as the value it folds to, a named constant read through its
scope included. An arm of a conditional there is written so too:
`Wide S <- (1 = 1) ? 1 + 2 : 0` is `(1 == 1) ? 0x3U : 0`, since C takes no
call to a saturating helper in a static initializer. An operand there that the
fold cannot read, a variable, an element of a const array or a field of a const
struct, is E0909, as it is for a `u8`. A header macro stands there as ADR-044
has it stand in a `u8`'s initializer, by one rule for both: arithmetic over a
macro cnx cannot read is E0909, because cnx cannot check that it does not clamp
or wrap. `(CAST_ONE << 2) + 1` and `CAST_ONE * 2` are; `CAST_ONE | 0x01`, which
can do neither, is written as its expression. For this rule a conditional takes
its value from the arm its condition selects, where cnx knows the condition, as
a `u8`'s does: `(1 = 1) ? 1 + 2 : CAST_ONE | 0x01` is written
`(1 == 1) ? 0x3U : …`, its other arm as its expression. A
static-storage initializer of a bitmap with a field typed by an enum is E0909
too when the fold does not know the bits it puts in that field: such a value is
clamped into the field at run time, and a static initializer cannot be. Only
the enum-typed fields' bits count: `(CAST_ONE & 0xFC) | 0x01` fixes a two-bit
MODE at 1 whatever the macro holds, so a static of it is written as its
expression and a local of it is not clamped; its other bits are stored as they
are. The operations are written:

```c
// p <- (p * 4) >> 2;  -- bitmap8: the product saturates at 0xFF before the shift reads it
p = (uint8_t)((uint32_t)(cnx_clamp_mul_u8(p, 4)) >> 2);

// h *<- h;  and  h <- h * h;  -- bitmap16: saturates at 0xFFFF
h = cnx_clamp_mul_u16(h, h);

// w +<- 1;  and  w <- w + 1;  -- bitmap24: saturates at 0xFFFFFF
w = cnx_clamp_add_u24(w, 1);

static inline uint32_t cnx_clamp_add_u24(uint32_t a, uint64_t b) {
    if (b > (uint64_t)(0xFFFFFFU - a)) return 0xFFFFFFU;
    return (uint32_t)(a + (uint32_t)b);
}

// w <- ~w;  -- every bit of the width flipped, masked to 24 bits
w = ((uint32_t)((uint32_t)w ^ (uint32_t)0xFFFFFFU) & 0xFFFFFFU);

// d <- d + x;  and  d +<- x;  -- bitmap32, a u32 x: saturates at 0xFFFFFFFF
d = cnx_clamp_add_u32(d, x);

// d <- BIG * 3;  -- #define BIG 0x10000, read as a literal
d = cnx_clamp_mul_u32(BIG, 3);

// bool carried <- (p * 4) > 0;  -- a comparison reads the operation at the width
const bool carried = (cnx_clamp_mul_u8(p, 4)) > 0;

// p <- p + wide;  -- a u16 operand of a bitmap8: computed in uint32_t, low bits kept
p = (uint8_t)((uint32_t)p + (uint32_t)wide);

// p <- p / big;  -- an i64 operand: computed in uint64_t
p = (uint8_t)((uint64_t)p / (uint64_t)big);

// p <- p << n;  -- a count of any type leaves the shift in uint32_t
p = (uint8_t)((uint32_t)p << n);

// Control SUM <- ONE + 1;  -- a static initializer on constants, folded
const Control SUM = 0x2U;
```

---

## Scope-Context Matrix

Severity follows the eslint model: `off` records that a cell **cannot exist**,
`warn` that it should be covered and is not, `error` that it must be.

<!-- MATRIX-SEVERITY -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | off      |
| scope member       | same file               | off      |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | error    |
| global variable    | imported direct         | off      |
| scope member       | imported direct         | off      |
| top-level function | imported transitive     | warn     |
| scope method       | imported transitive     | warn     |
| global variable    | imported transitive     | off      |
| scope member       | imported transitive     | off      |
| global variable    | exercised from one away | off      |
| top-level function | exercised from one away | warn     |
| scope member       | exercised from one away | off      |
| scope method       | exercised from one away | warn     |
| global variable    | exercised through chain | off      |
| top-level function | exercised through chain | warn     |
| scope member       | exercised through chain | off      |
| scope method       | exercised through chain | warn     |

off: only the bitmap field write lowering occupies this table, and a field write is a statement, which no initializer can hold.

A bitmap's fields and a register member's type can both be declared in an included file, so every imported cell a field write can reach is reachable. `top-level function | imported direct` and `scope method | imported direct` are `error`: a field write lowers the same way whichever file declares the bitmap.

warn: the transitive, one-away and chain cells are reachable, and no fixture occupies them.

<!-- MATRIX-SEVERITY code: E0944 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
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
| top-level function | imported transitive     | warn     |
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
| for header         | exercised through chain | warn     |

warn: the fixture reads and writes the header bit-fields in a same-file top-level function; every other context reaches the same fact on the field, that C lets the compiler choose its sign, so it is the same decision.

<!-- MATRIX-SEVERITY code: E0946 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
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
| top-level function | imported transitive     | warn     |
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
| for header         | exercised through chain | warn     |

warn: the fixture reads and writes the header bit-field in a same-file top-level function; every other context reaches the same fact on the field, that cnx could not read its width, so it is the same decision.

<!-- MATRIX-SEVERITY code: E0957 -->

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

warn: a write that changes a `Reserved` bit can stand in every context, an initializer included, and the bitmap or register can be declared in an included file. `cnx@0.4.1` does not implement the check, so no fixture occupies a cell.

<!-- MATRIX-SEVERITY code: E0909 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | error    |
| top-level function | same file               | off      |
| scope member       | same file               | warn     |
| scope method       | same file               | off      |
| for header         | same file               | off      |
| global variable    | imported direct         | error    |
| top-level function | imported direct         | off      |
| scope member       | imported direct         | warn     |
| scope method       | imported direct         | off      |
| for header         | imported direct         | off      |
| global variable    | imported transitive     | warn     |
| top-level function | imported transitive     | off      |
| scope member       | imported transitive     | warn     |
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

off: this table's E0909 is a static-storage initializer of a bitmap whose enum-typed field bits are not known, or whose arithmetic is over a macro cnx cannot read (ADR-044), and a function or a `for` header holds no static-storage initializer.

error: a global variable's initializer can write the bitmap a file declares, and one it includes, with a const from that file.

warn: a scope member's initializer and the transitive, one-away and chain cells are reachable, and the matrix places no fixture in them.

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

error: this table's E0910 is a whole-bitmap operation known at compile time whose result leaves the bitmap's width ([Usage](#usage)). It can stand wherever a value is written to a bitmap: a file-scope or scope member's initializer, a function, a scope's method and a `for` header's declaration. Its operands can be consts of the same file, of an included file or of one two include hops away, and the operation is judged on their values alike.

warn: the operation can stand in an included file that another file includes, and no fixture occupies those cells.

<!-- MATRIX-SEVERITY code: E0881 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | off      |
| scope member       | same file               | off      |
| for header         | same file               | off      |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | error    |
| global variable    | imported direct         | off      |
| scope member       | imported direct         | off      |
| for header         | imported direct         | off      |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | error    |
| global variable    | imported transitive     | off      |
| scope member       | imported transitive     | off      |
| for header         | imported transitive     | off      |
| global variable    | exercised from one away | off      |
| top-level function | exercised from one away | warn     |
| scope member       | exercised from one away | off      |
| scope method       | exercised from one away | warn     |
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | off      |
| top-level function | exercised through chain | warn     |
| scope member       | exercised through chain | off      |
| scope method       | exercised through chain | warn     |
| for header         | exercised through chain | off      |

off: E0881's width cause judges a write to a field, a statement no initializer can hold. A constant in a field or variable initializer is the rule `field-bounds-constant`, which has its own table below.

`field-bounds-constant` is E0881 for a constant outside a field's bounds ([Field Bounds and Initializers](#field-bounds-and-initializers)).

<!-- MATRIX-SEVERITY rule: field-bounds-constant -->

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

warn: a constant can be written to a bounded field in every context, an initializer included, and the bitmap or register can be declared in an included file. `cnx@0.4.1` does not implement the rule, so no fixture occupies a cell.

`enum-field-constant` is E0428 for a value whose bits at an enum-typed field are known at compile time and are no member: a constant written whole, or the result of a whole-bitmap operation whose every bit at the field the known-bits fold knows ([Enum-Typed Fields](#enum-typed-fields), rule 2).

<!-- MATRIX-SEVERITY rule: enum-field-constant -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | error    |
| top-level function | same file               | error    |
| scope member       | same file               | error    |
| scope method       | same file               | error    |
| for header         | same file               | warn     |
| global variable    | imported direct         | error    |
| top-level function | imported direct         | error    |
| scope member       | imported direct         | error    |
| scope method       | imported direct         | error    |
| for header         | imported direct         | warn     |
| global variable    | imported transitive     | error    |
| top-level function | imported transitive     | error    |
| scope member       | imported transitive     | error    |
| scope method       | imported transitive     | error    |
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

error: a constant can be written whole to a bitmap in a file-scope or scope member's initializer and in a function or a scope's method, and the enum can be declared in the same file, in an included file or two include hops away. The rule is one judgment of the field's bits against its enum's members, whichever file declares the enum.

warn: a `for` header's declaration can hold the write too, and the rule can fire inside an included file that another file includes; no fixture occupies those cells.

`argument-written-whole` is a value passed to a bitmap parameter that is not an object of the bitmap's own type, which is written whole to the bitmap the parameter takes, as an initializer's value is ([Usage](#usage)). An object of the bitmap's own type is passed as it is.

<!-- MATRIX-SEVERITY rule: argument-written-whole -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | off      |
| top-level function | same file               | error    |
| scope member       | same file               | off      |
| scope method       | same file               | error    |
| for header         | same file               | error    |
| global variable    | imported direct         | off      |
| top-level function | imported direct         | error    |
| scope member       | imported direct         | off      |
| scope method       | imported direct         | error    |
| for header         | imported direct         | warn     |
| global variable    | imported transitive     | off      |
| top-level function | imported transitive     | error    |
| scope member       | imported transitive     | off      |
| scope method       | imported transitive     | error    |
| for header         | imported transitive     | warn     |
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

error: an argument is written whole in a function, a scope's method and a `for` header's declaration, and the bitmap can be declared in the same file, in an included file or two include hops away. It is written whole the same way whichever file declares the bitmap.

off: a static initializer holds no call, which is E0909, so a global variable's or a scope member's initializer passes no argument.

warn: a `for` header can pass an argument for a bitmap declared in an included file, and an argument can be written whole inside an included file that another file includes; no fixture occupies those cells.

`whole-bitmap-operator` is E0925 for a whole bitmap under an operator that does not take one ([Usage](#usage)).

<!-- MATRIX-SEVERITY rule: whole-bitmap-operator -->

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

warn: a whole bitmap can be an operand in every context, an initializer included, and the bitmap can be declared in an included file. `cnx@0.4.1` does not implement the rule, so no fixture occupies a cell.

E0958 is stated in [Usage](#usage): a value of one bitmap type where another bitmap type is expected.

<!-- MATRIX-SEVERITY code: E0958 -->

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

warn: a value of another bitmap type can be an operand or be written whole in every context, an initializer included, and either bitmap can be declared in an included file. `cnx@0.4.1` does not implement the rule, so no fixture occupies a cell.

<!-- MATRIX-SEVERITY code: E0882 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | error    |
| scope member       | same file               | error    |
| for header         | same file               | error    |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | error    |
| global variable    | imported direct         | error    |
| scope member       | imported direct         | error    |
| for header         | imported direct         | error    |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | error    |
| global variable    | imported transitive     | error    |
| scope member       | imported transitive     | error    |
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

<!-- MATRIX-SEVERITY code: E0883 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | error    |
| scope member       | same file               | error    |
| for header         | same file               | error    |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | error    |
| global variable    | imported direct         | error    |
| scope member       | imported direct         | error    |
| for header         | imported direct         | error    |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | error    |
| global variable    | imported transitive     | error    |
| scope member       | imported transitive     | error    |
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

<!-- MATRIX-SEVERITY code: E0893 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | off      |
| scope method       | same file               | off      |
| global variable    | same file               | off      |
| scope member       | same file               | off      |
| for header         | same file               | off      |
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
| global variable    | exercised from one away | off      |
| top-level function | exercised from one away | off      |
| scope member       | exercised from one away | off      |
| scope method       | exercised from one away | off      |
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | off      |
| top-level function | exercised through chain | off      |
| scope member       | exercised through chain | off      |
| scope method       | exercised through chain | off      |
| for header         | exercised through chain | off      |

off: E0893 fires at a bitmap's declaration, which is none of these contexts.

<!-- MATRIX-SEVERITY code: E0953 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | off      |
| scope method       | same file               | off      |
| global variable    | same file               | off      |
| scope member       | same file               | off      |
| for header         | same file               | off      |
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
| global variable    | exercised from one away | off      |
| top-level function | exercised from one away | off      |
| scope member       | exercised from one away | off      |
| scope method       | exercised from one away | off      |
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | off      |
| top-level function | exercised through chain | off      |
| scope member       | exercised through chain | off      |
| scope method       | exercised through chain | off      |
| for header         | exercised through chain | off      |

off: E0953 fires at a field of a bitmap's declaration, which is none of these contexts.

<!-- MATRIX-SEVERITY code: E0950 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | off      |
| scope method       | same file               | off      |
| global variable    | same file               | off      |
| scope member       | same file               | off      |
| for header         | same file               | off      |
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
| global variable    | exercised from one away | off      |
| top-level function | exercised from one away | off      |
| scope member       | exercised from one away | off      |
| scope method       | exercised from one away | off      |
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | off      |
| top-level function | exercised through chain | off      |
| scope member       | exercised through chain | off      |
| scope method       | exercised through chain | off      |
| for header         | exercised through chain | off      |

off: E0950 fires at a field of a bitmap's declaration, which is none of these contexts.

<!-- MATRIX-SEVERITY code: E0951 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | off      |
| scope method       | same file               | off      |
| global variable    | same file               | off      |
| scope member       | same file               | off      |
| for header         | same file               | off      |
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
| global variable    | exercised from one away | off      |
| top-level function | exercised from one away | off      |
| scope member       | exercised from one away | off      |
| scope method       | exercised from one away | off      |
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | off      |
| top-level function | exercised through chain | off      |
| scope member       | exercised through chain | off      |
| scope method       | exercised through chain | off      |
| for header         | exercised through chain | off      |

off: E0951 fires at a field of a bitmap's declaration, which is none of these contexts.

<!-- MATRIX-SEVERITY code: E0921 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | error    |
| scope member       | same file               | error    |
| for header         | same file               | error    |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | error    |
| global variable    | imported direct         | error    |
| scope member       | imported direct         | error    |
| for header         | imported direct         | error    |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | error    |
| global variable    | imported transitive     | error    |
| scope member       | imported transitive     | error    |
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

---

## Resolved Design Questions

1. **Gap/reserved bits**: No unnamed syntax. All fields must have valid names (e.g., `Reserved[2]`). This keeps the grammar simple and encourages self-documenting code. Which names make a field a gap is under [`Reserved` Fields](#reserved-fields).

2. **Read-only modifier**: Deferred for v1. Bitmaps are primarily for moving data around (protocols, storage), where all fields are typically read-write. If `ro` is needed later, it can be added.

3. **Explicit field positioning**: Not supported. Fields are always allocated sequentially LSB-first. This keeps the feature simple and portable. If a protocol requires non-contiguous bits, use multiple bitmap fields or manual bit indexing (ADR-007).

---

## References

### C Bit Field Problems

- [Betrayed by a bitfield - LWN.net](https://lwn.net/Articles/478657/) - Linux kernel btrfs lock corruption bug caused by GCC's bit field memory access patterns
- [SEI CERT: Do Not Make Assumptions About Bit-Field Layout](https://wiki.sei.cmu.edu/confluence/display/c/EXP11-C.+Do+not+make+assumptions+regarding+the+layout+of+structures+with+bit-fields)
- [Siemens: Why Not Use Bit Fields for Device Registers](https://blogs.sw.siemens.com/embedded-software/2019/12/02/why-not-use-bit-fields-for-device-registers/)
- [Hackaday: Bit Fields vs Shift and Mask](https://hackaday.com/2015/08/28/firmware-factory-bit-fields-vs-shift-and-mask/)

### Other Language Approaches

- [Rust bitflags crate](https://docs.rs/bitflags) - 935M+ downloads
- [Zig Packed Structs](https://devlog.hexops.com/2022/packed-structs-in-zig/)
- [Ada Representation Clauses](https://learn.adacore.com/courses/advanced-ada/parts/data_types/types_representation.html)
- [Ada for Embedded C Developers](https://learn.adacore.com/courses/Ada_For_The_Embedded_C_Developer/chapters/04_Embedded.html)

### cnx Related ADRs

- [ADR-004: Register Bindings](adr-004-register-bindings.md) - Hardware register bitfields
- [ADR-007: Type-Aware Bit Indexing](adr-007-type-aware-bit-indexing.md) - Integer bit access
- [ADR-017: Enums](adr-017-enums.md) - Type-safe enums
- [ADR-044: Primitive Types](adr-044-primitive-types.md) - Overflow behavior (clamp/wrap), bounded or bare
- [ADR-049: Atomic Types](adr-049-atomic-types.md) - An `atomic` bitmap's read-modify-write
- [ADR-072: Safe Hardware Abstraction](adr-072-safe-hardware-abstraction.md) - Register templates and the SVD importer
