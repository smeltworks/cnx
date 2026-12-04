# ADR-034: Bitmap Types for Bit-Packed Data

## Status

**Implemented**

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
    Running,           // bit 0 (1 bit, implicit)
    Direction,         // bit 1 (1 bit, implicit)
    Fault,             // bit 2 (1 bit, implicit)
    Mode[3],           // bits 3-5 (3 bits, explicit width)
    Reserved[2]        // bits 6-7 (2 bits, explicit width)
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
    FieldName,           // 1 bit (implicit)
    FieldName[N],        // N bits (explicit width)
}
```

Available sizes:

- `bitmap8` - 8 bits, backed by `u8`
- `bitmap16` - 16 bits, backed by `u16`
- `bitmap24` - 24 bits, backed by `u24` (3 bytes)
- `bitmap32` - 32 bits, backed by `u32`

### Field Width

- Fields without `[N]` are 1 bit (suitable for booleans). A 1-bit field is already one bit wide, so it takes no bit subscript: on a `MotorFlags flags`, `flags.Running[0]` is E0856 (ADR-007). A wider field takes one, as a scalar does.
- Fields with `[N]` are N bits wide
- Compiler validates total bits equals the bitmap size

### Bit Ordering

Fields are allocated **LSB-first** (bit 0 is least significant):

```cnx
bitmap8 Example {
    A,        // bit 0
    B,        // bit 1
    C[3],     // bits 2-4
    D[3]      // bits 5-7
}
```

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

A bitmap's value is its backing integer, and its fields are then set one by one:
`MotorFlags flags <- 0; flags.Running <- true;`. That is the same whether the
bitmap stands alone or is a struct's field, where the integer is the field's
initializer (`{ flags: 0, speed_percent: 50 }`). A struct initializer is not a
bitmap's value in either place: `{ Running: 1 }` is E0358 (ADR-014). Owner
ruling, 2026-09-28: _"a bitmap should be defined the exact same way it is
anywhere else, being inside a struct changes nothing"_.

Arithmetic on a whole bitmap is legal and operates on its backing integer:
`flags +<- 1` and `flags <- flags + 1` are integer arithmetic on the bitmap's
fixed-size value, carries into the next field included. Owner ruling,
2026-10-19 (#2245): _"it's the entire reason for making bitmaps a fixed size
and requiring a full definition"_. An `atomic` bitmap's compound write is a
read-modify-write of that integer, the same as a write to one of its fields
(ADR-049, `tests/bugs/issue-2245-atomic-whole-bitmap`).

A compound operator on a bitmap field (`flags.Mode +<- 1`) is an error
(E0857); write the read and the write out separately. Owner ruling,
2026-10-18 (#2159).

### Overflow Behavior

- **Compile-time literals**: Error if value exceeds field width
  ```cnx
  status.flags.Mode <- 10;  // ERROR: 10 exceeds 3-bit max (7)
  ```
- **Typed values**: Error if the value's type is wider than the field (E0869), a
  constant included; name the bits with bit indexing. ADR-072 ruling 17 on #2449
  replaced the earlier runtime clamp, which was never built (the field writer masked).
  ```cnx
  u8 value <- getUserInput();
  status.flags.Mode <- value;        // ERROR E0869: u8 into a 3-bit field
  status.flags.Mode <- value[0, 3];  // OK: the low 3 bits, explicitly
  ```
- **One mask per write (#2483)**: the write masks the value it stores once. A bit
  range no wider than the field is masked by the write at the range's width, and an
  integer literal the field holds is stored as written:
  ```c
  // status.flags.Mode <- value[0, 3];
  flags = (uint8_t)((flags & ~(0x7U << 1)) | (((value) & 0x7U) << 1));
  // status.flags.Mode <- 5;
  flags = (uint8_t)((flags & ~(0x7U << 1)) | (5U << 1));
  ```

### C Header Bit-Fields

A bit-field of a struct declared in a C header takes a bitmap field's rules
(ADR-072 ruling 19 on #2449). The number after `:` is the bits it holds; its C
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
r.mode <- 13;        // ERROR E0881: 13 exceeds the 3-bit maximum of 7
r.level <- -5;       // ERROR E0881: below the 3-bit minimum of -4
r.mode <- m;         // ERROR E0869: u8 into a 3-bit field
r.mode <- m[0, 3];   // OK
r.mode +<- 1;        // ERROR E0857: 7 plus 1 would read back 0
u8 x <- r.wide;      // ERROR E0869 for `unsigned int wide : 12`
```

A bit-field whose type, typedefs followed, says neither `signed` nor
`unsigned` is neither read nor written (ADR-072 ruling 20 on #2449). C lets the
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

A width written as an expression or a macro is read as C reads it (#2494):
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
count (#2510 review). A width cnx cannot read, such as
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

### Transpilation

```c
// bitmap8 MotorFlags transpiles to:
typedef uint8_t MotorFlags;

// status.flags.Running <- true becomes:
status.flags = (status.flags & ~(1 << 0)) | ((1) << 0);

// status.flags.Mode <- 5 becomes:
status.flags = (status.flags & ~(0x7 << 3)) | ((5 & 0x7) << 3);

// u8 mode <- status.flags.Mode becomes:
uint8_t mode = ((status.flags >> 3) & 0x7);
```

---

## Diagnostics

| Code  | Reported when                                                                    | Asserted by                                                                                                                                                                                                                                                                                   |
| ----- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E0857 | A compound operator such as `+<-` writes a bitmap field (#2159) or a C bit-field | `tests/compound-assign/bitmap-field-compound.test.cnx`, `tests/adr-034/header-bit-field-compound-error.test.cnx`, `tests/adr-034/bitmap-compound-same-file-error.test.cnx`, `tests/adr-034/bitmap-compound-imported-transitive-error.test.cnx`                                                |
| E0881 | A value written to a bitmap field does not fit the field's declared width        | `tests/adr-034/bitmap-error-overflow.test.cnx`, `tests/adr-034/header-bit-field-overflow-error.test.cnx`, `tests/adr-034/bitmap-codes-same-file-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-direct-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-transitive-error.test.cnx` |
| E0882 | A member access names something the bitmap does not declare                      | `tests/adr-034/bitmap-unknown-field-error.test.cnx`, `tests/adr-034/bitmap-codes-same-file-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-direct-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-transitive-error.test.cnx`                                                      |
| E0883 | A bitmap is addressed by bit index rather than by named field                    | `tests/adr-034/bitmap-bracket-indexing-error.test.cnx`, `tests/adr-034/bitmap-codes-same-file-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-direct-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-transitive-error.test.cnx`                                                   |
| E0893 | A bitmap's field widths do not add up to its size, at the bitmap                 | `tests/bitmap/bitmap-error-bits.test.cnx`, `tests/bugs/issue-1531-declaration-rejections/cross-file-bitmap.test.cnx`                                                                                                                                                                          |
| E0921 | A field is read or written on a bitmap array that names no whole element (#2186) | `tests/bugs/issue-2186-bitmap-array-field/bitmap-array-field.test.cnx`, `tests/adr-034/bitmap-codes-same-file-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-direct-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-transitive-error.test.cnx`                                   |
| E0944 | A C bit-field whose type says neither signed nor unsigned is read or written     | `tests/adr-034/header-bit-field-sign-error.test.cnx`                                                                                                                                                                                                                                          |
| E0946 | A C bit-field whose width cnx cannot read is read or written (#2494)             | `tests/adr-034/header-bit-field-width-unread-error.test.cnx`                                                                                                                                                                                                                                  |

A bitmap is reached two ways -- through a variable declared with a bitmap type,
and through a register member typed by one -- and E0881, E0882, E0883 and
E0921 ask the same question of both. The distinction matters: bracket indexing was rejected only
through a register until #1322, so indexing a bitmap variable was accepted and
lowered to a bit index, which is the shape ADR-034 exists to replace.

A bitmap reached through a struct member, an array element, a scope member or
`this.` is checked by E0881, E0882, E0883 and E0921 exactly as a bitmap
variable is (#1749,
`tests/adr-034/bitmap-unknown-field-through-chain-error.test.cnx`).

The four shape properties ADR-058 defines describe the type rather than name a
field, so they are not unknown members.

## Scope-Context Matrix (#1219)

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

off: since #1620 only the bitmap field write lowering occupies this table, and a field write is a statement, which no initializer can hold.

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

warn: the fixture reads and writes the header bit-fields in a same-file top-level function; every other context reaches the same `signChosenByCompiler` fact on the field, so it is the same decision.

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

<!-- MATRIX-SEVERITY code: E0857 -->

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

off: a compound operator is a statement, which no initializer can hold (`u8 g <- f.Mode +<- 1;` is a parse error).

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

off: E0881 judges a write to a field, a statement no initializer can hold, and a bitmap has no initializer literal to overflow (`Flags g <- {Mode: 9};` is E0358).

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

A bitmap's fields and a register member's type can both be declared in an
included file, so every imported cell a field write can reach is reachable and
none of those is `off`.

`top-level function | imported direct` is `error`: #1651 built it, and
`scope method | imported direct` is `error`:
`tests/compound-assign/bitmap-field-included-scope-method` writes an
included bitmap's fields from a scope method (#2155 review 9). A bitmap
declared one hop away was assigned as a struct member and emitted
`shared.Active = 1` -- a member access on a scalar, rejected by the C compiler,
with the same statement lowering correctly in the declaring file. That cell is
now an obligation this ADR holds rather than one it hopes for, so a change that
stops covering it fails the gate instead of quietly returning the matrix to the
state that let the defect ship.

The remaining imported cells stay `warn`: no fixture builds them yet, and
claiming `error` would record an obligation as met. They were `warn` for that
reason before an occupancy derivation existed for this ADR at all -- every one
of its fixtures was "a linked fixture with no derivable context", because a
bitmap write that works emits no diagnostic and so supplies no position. So the
`warn`s below are a real coverage gap now, where previously they could not have
read anything else.

## Interim Pattern (Until Implementation)

Until `bitmap` types are implemented, use the enum + ADR-007 pattern:

```cnx
// Define bit positions with enum
enum EMotorFlags { RUNNING, DIRECTION, FAULT, MODE_START <- 3 }
const u8 MODE_WIDTH <- 3;

struct MotorStatus {
    u8 flags;
    u8 speed_percent;
    u16 rpm;
    i16 temperature;
    u16 current_mA;
}

// Access via bit indexing
status.flags[EMotorFlags.RUNNING] <- true;
status.flags[EMotorFlags.MODE_START, MODE_WIDTH] <- mode;

// Reading
bool isRunning <- status.flags[EMotorFlags.RUNNING];
u8 currentMode <- status.flags[EMotorFlags.MODE_START, MODE_WIDTH];
```

---

## Proposal: Range-Limited Fields (#2592)

> **Proposal awaiting the owner's choice of syntax.** Nothing in this section is
> decided. It does not change this ADR's Status or Decision. The owner ruled on
> #2589's review that a bitmap field can declare the values it accepts and that
> the compiler enforces them. The syntax is the owner's to choose from the options
> below, and so are the answers to [Questions for the owner](#questions-for-the-owner).
> Enum-typed fields (#2583) amend this ADR in parallel. Their spelling,
> `GpioMode MODE0[2]`, is cited here as pending, not as decided syntax.

### The problem

A hardware field is often narrower in meaning than in width. The ADC `SQR1.SQ1`
field of an STM32H725 is 5 bits wide, but the part has only channels 0 to 19. A
bitmap can say "5 bits" and nothing more, so 20 to 31 are accepted:

```cnx
#pragma target cortex-m7
bitmap32 AdcSqr1 { L[4], Reserved1[2], SQ1[5], Reserved2[1], SQ2[5], Reserved3[15] }
register Adc { 0x30 rw AdcSqr1 SQR1, }
Adc ADC1(0x40022000);
void main() { ADC1.SQR1.SQ1 <- 25; }
```

cnx 0.4.1 accepts it and stores channel 25:

```c
ADC1__SQR1 = (ADC1__SQR1 & ~((uint32_t)0x1FU << 6)) | ((uint32_t)25U << 6);
```

### What CMSIS-SVD states

A CMSIS-SVD `<field>` (or `<register>`) can carry one `<writeConstraint>`. Its
schema makes it a choice of exactly one of three:

| `writeConstraint` child               | Meaning                                                  | Where cnx represents it                                                 |
| ------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------- |
| `<range><minimum>…<maximum>…</range>` | Only values from minimum to maximum, both included       | **This proposal**                                                       |
| `<useEnumeratedValues>true`           | Only the values the field's enumerated list names        | An enum typing the field (#2583)                                        |
| `<writeAsRead>true`                   | Only the value last read, so a write leaves it unchanged | ADR-072 Part 3, as revised in #2589: the field is part of no write view |

This proposal covers the range, and only a range narrower than the field. A range
from 0 to the field's all-ones value is the vendor saying any value is fine, and it
needs nothing. The bounds are inclusive in SVD, so they are inclusive here.

Measured in the stm32-rs patched STM32H725 SVD (the file #2589 pins, sha256
`d0aa6e07…`). Fields are counted as #2589's measurement counts them: per element as
the file writes it, with a field's `derivedFrom` resolved.

- 36 fields carry a range narrower than the field. 30 state it, and 6 inherit it
  through `derivedFrom`. Another 356 state a range that covers the full width.
- 13 of the 36 have a minimum above 0, for example FMC `BTR%s.DATAST` (8 bits, 1
  to 255) and RCC `PLL1DIVR.DIVN1` (9 bits, 3 to 511). So the lower bound is needed
  as well as the upper one.
- No narrower range is on a 1-bit field or on a field that also has an enumerated
  list. No `<register>` carries a `writeConstraint` of its own.

### Syntax options

Each option is shown on the reproduction's field and on a field with both bounds.
A and B write the range inside the member's width group, so a range needs an
explicit `[N]`. That matters with #2583: a member with no width followed by a word
(`Flag max`) would otherwise read as #2583's type and name (`GpioMode MODE0`). C
uses the type position before the name, which #2583 takes for an enum type.

#### Option A: a trailing `in` range (the issue's sketch)

```cnx
bitmap32 AdcSqr1 { L[4], Reserved1[2], SQ1[5] in 0..19, Reserved2[1], SQ2[5] in 0..19, Reserved3[15] }
bitmap32 FmcBtr { ADDSET[4], ADDHLD[4] in 1..15, DATAST[8] in 1..255, Reserved[16] } // abridged
```

```ebnf
bitmap-member = [ type-name ] member-name [ "[" integer "]" [ "in" integer ".." integer ] ] ;
```

- **Reads as:** "SQ1, 5 bits, in 0 to 19". It is short and reads well aloud.
- **With #2583:** `GpioMode MODE0[2] in 0..2` would parse. It is rejected by the
  semantics below, since the enum already lists what a write accepts.
- **With `Reserved…`:** `Reserved1[2] in 0..1` would parse. It is rejected, since
  #2591 makes a `Reserved…` field unwritable.
- **Grammar risk:** two new lexical items.
  - `..` is not a token today. `0..19` lexes as an integer, two dots and an
    integer, and no valid program contains that sequence. So adding the token
    changes the meaning of no existing program. A decimal literal needs a digit
    after its point, so `0..` cannot lex as a float.
  - `in` is not a reserved word. Reserving it would break every program with an
    identifier `in`, a common C parameter name. So it must be a contextual word,
    special only after a member's `]`, where today only `,` or `}` may follow.
- **Ambiguity for readers:** the meaning of `a..b` depends on the reader's first
  language. It includes `b` in Ada, Pascal and Kotlin. It excludes `b` in Rust
  (`0..19` is 0 to 18, `0..=19` is 0 to 19) and in a Zig slice or `for`. ADR-007
  chose `[start, width]` over Ada's `(4..7)` for "no confusion about
  inclusive/exclusive". This ADR did not choose its own Option B (`bits[0..1]`).
- **Precedent it sets:** ADR-008 (Research) floats an inclusive `for i in 0..9`. If
  the owner means to add range loops, Option A fixes `..` as inclusive now, and the
  loop would follow it. If not, Option A brings `..` into the language for one use.

#### Option B: trailing `min` and `max` bounds (recommended)

```cnx
bitmap32 AdcSqr1 { L[4], Reserved1[2], SQ1[5] max 19, Reserved2[1], SQ2[5] max 19, Reserved3[15] }
bitmap32 FmcBtr { ADDSET[4], ADDHLD[4] min 1, DATAST[8] min 1, Reserved[16] } // abridged
bitmap32 FmcPmem { MEMSET[8], MEMWAIT[8] min 1 max 254, MEMHOLD[8] min 1 max 254, MEMHIZ[8] }
```

```ebnf
bitmap-member = [ type-name ] member-name [ "[" integer "]" [ range-bounds ] ] ;
range-bounds  = "min" integer [ "max" integer ] | "max" integer ;
```

- **Reads as:** "SQ1, 5 bits, at most 19". Each bound says which end it is, and
  each is inclusive by its name. They are SVD's own `<minimum>` and `<maximum>`,
  one to one.
- **One-sided:** a bound that is the field's natural limit is left out. `max 19`
  means 0 to 19, and `min 1` on an 8-bit field means 1 to 255. When both are
  written, `min` comes first.
- **With #2583:** `GpioMode MODE0[2] max 2` would parse and is rejected, as in A.
  The type position stays #2583's alone.
- **With `Reserved…`:** rejected, as in A.
- **Grammar risk:** no new token. `min` and `max` are contextual words in the one
  position, after a member's `]`, where today only `,` or `}` may follow. They stay legal as
  identifiers and as field names everywhere, including a field named `max`
  (`Count[4], max[4]`), because a comma separates members.
- **Cost:** two words where A has one, and the order rule is something to learn.

#### Option C: a named range type in the type position (Ada's subtype)

```cnx
range AdcChannel { max 19 }
bitmap32 AdcSqr1 { L[4], Reserved1[2], AdcChannel SQ1[5], Reserved2[1], AdcChannel SQ2[5], Reserved3[15] }
```

```ebnf
range-declaration = "range" identifier "{" [ "min" integer ] [ "max" integer ] "}" ;
bitmap-member     = [ type-name ] member-name [ "[" integer "]" ] ;
```

The bounds inside the braces could use A's spelling instead.

- **Reads as:** "SQ1 is an ADC channel". It states the meaning, not only the
  numbers. One declaration covers all 16 `SQ` fields of the ADC.
- **With #2583:** it uses #2583's type position, so a field has an enum type or a
  range type, never both. That is the right exclusion, by grammar instead of by a
  check, but the position now holds two kinds of type.
- **Grammar risk:** a new declaration kind and the word `range`. Reserving `range`
  breaks the many programs that name a variable `range`, so it would have to be
  contextual at the top level too.
- **Semantic cost:** a named type invites use as a type everywhere: a variable, a
  parameter, arithmetic on it. That is Ada's subtype, and a much larger feature
  than #2592 asks for. The owner's ruling that "a read has the field's declared
  type" fits poorly with a field whose declared type is `AdcChannel`. ADR-019
  rejected type aliases as "complexity without a compelling use case", and a
  range type used only by bitmap fields is close to one.

#### Prior art

- **Ada:** `subtype Channel is Integer range 0 .. 19;` and a record component of
  that subtype, placed by a representation clause. An out-of-range value raises
  `Constraint_Error` at run time, and SPARK proves statically that it cannot.
  Option C is this design.
- **svd2rust:** reads `writeConstraint` per field. A range covering the full width
  makes the writer safe. A narrower one gives a writer marked `RangeTo<MAX>`,
  `RangeFrom<MIN>` or `Range<MIN, MAX>` whose `set` runs `assert!` on the value,
  so the check happens and panics at run time. The raw `bits` writer stays
  `unsafe`, and no range is checked at compile time.
- **Zig:** a packed struct field has any width (`u5`) but no range. Ranged
  integers are an open proposal (ziglang/zig#3806).
- **Pascal:** subranges, `0..19`, inclusive. That is the origin of Option A's
  spelling.

#### Comparison

| Concern                                  | A `SQ1[5] in 0..19`           | B `SQ1[5] max 19`       | C `AdcChannel SQ1[5]`                      |
| ---------------------------------------- | ----------------------------- | ----------------------- | ------------------------------------------ |
| New lexical items                        | `..` token, contextual `in`   | contextual `min`, `max` | contextual `range`, a new declaration kind |
| Inclusive bounds clear to every reader   | no, depends on first language | yes, by name            | yes, by name                               |
| Shares #2583's type position             | no                            | no                      | yes                                        |
| A bound at the field's limit can be left | no, both bounds are written   | yes                     | yes                                        |
| One declaration for many fields          | no                            | no                      | yes                                        |
| Scope beyond bitmap fields               | none                          | none                    | invites ranged variables                   |

**Recommendation: Option B.** It adds no token and no reserved word, its bounds
cannot be misread as exclusive, and it maps SVD's `<minimum>` and `<maximum>` one to
one, which is what svd2cnx writes. It leaves #2583's type position alone. It keeps
the reasoning of ADR-007, which chose `[start, width]` over a dotted range. Option A
is the better choice only if the owner wants `..` in the language for range loops as
well, and then it should be decided as inclusive for both at once.

### Semantics, whatever the syntax

The examples use Option B's spelling. Every rule here holds for any option.

#### The declaration

A range is checked where the bitmap is declared, as E0893 checks the widths:

1. Each bound is an integer literal: decimal, hex or binary, as the width is.
2. The minimum is not above the maximum.
3. The maximum fits the field's width. `SQ1[5] max 40` is an error, because a
   5-bit field holds at most 31.
4. The range narrows the field. `SQ1[5] max 31` or `min 0` states nothing, so it is
   an error, as an unneeded `mut` is (E0899). (Question 6.)
5. A 1-bit field takes no range. A 1-bit field is a bool (ADR-024, Rule 10.3), and
   a bool has no numeric range. The only narrowing ranges would leave one writable
   value. With the range inside the width group, `Flag max 0` does not parse, and
   `Flag[1] max 0` parses and is this error. (Question 6.)
6. A field typed by an enum (#2583) takes no range. The enum already lists the
   values a write accepts, and SVD gives a field one `writeConstraint` kind, never
   both.
7. A `Reserved` or `Reserved<N>` field takes no range. #2591 makes it unwritable,
   so a range on it constrains nothing.

A C header bit-field has no way to declare a range, so none of this applies to it.

#### A write of a constant

A value the compiler folds that lies outside the range is a compile error at the
write. That covers a literal, a read-only name, and arithmetic or a bit extraction
over them (ADR-044, "Values fixed at compile time"). (Question 9.) The width rules run first and
are unchanged: a value too wide for the field is E0881 (a literal) or E0869 (a
typed value). The range check judges only a value that fits the width.

```cnx
bitmap32 AdcSqr1 { L[4], Reserved1[2], SQ1[5] max 19, Reserved2[1], SQ2[5] max 19, Reserved3[15] }

ADC1.SQR1.SQ1 <- 19;           // OK
ADC1.SQR1.SQ1 <- 25;           // ERROR (range): 25 is above SQ1's maximum of 19
ADC1.SQR1.SQ1 <- 40;           // ERROR E0881: 40 exceeds the 5-bit maximum of 31
u8 CHANNEL <- 25;
ADC1.SQR1.SQ1 <- CHANNEL[0, 5]; // ERROR (range): folds to 25
```

The last line compiles today, because `CHANNEL[0, 5]` is 5 bits wide.

#### A write of a value known only at run time

ADR-024 judges a value by what its type or its bits can hold, never by a guess
about the value. A range keeps that rule. A value is in range when one of these
proves it:

1. **Its bits.** A bit extraction `[start, n]` holds 0 to 2ⁿ−1. If that lies inside
   the range, the write is proved: `ADC1.SQR1.SQ1 <- ch[0, 4]` (0 to 15) is accepted
   for a maximum of 19. `ch[0, 5]` (0 to 31) is not.
2. **A range check on the place.** A comparison of the place with a constant proves
   a bound where it holds. It holds in the same places, and ends at the same
   assignments, as a `C_NULL` check does under ADR-046's "Where a NULL Check
   Holds". That covers an `if` or `while` body, the right of an `&&`, a ternary's
   first branch, and a guard clause. (Question 1.)
   - **Which comparison proves which bound.** With `k` a constant, on either side:
     `x <= k` proves a maximum of `k`, and `x < k` a maximum of `k − 1`. `x >= k`
     proves a minimum of `k`, and `x > k` a minimum of `k + 1`. `x = k` proves
     both. Where the condition is false (an `else`, a ternary's second branch, the
     right of an `||`, or after a guard clause), each proves its opposite:
     `x > 19` false is `x <= 19`. A `!` turns a comparison around, as in ADR-046.
     `x != k` proves no bound.
   - **Both bounds must be proved.** An unsigned place has 0 as its lower bound
     from its type, so only a minimum above 0 needs a `>=` check. A signed place
     has no lower bound from its type, so it always needs one, `x >= 0` at least.
   - **What may be written.** The value written must be the checked place, or its
     extraction `[0, n]` where 2ⁿ is above the proved maximum, so the extraction
     drops no bit. A check proves nothing about arithmetic on the place: `ch + 1`
     after `ch <= 18` is not proved, just as an ADR-046 check holds "for the place
     as written".
   - **A ternary.** Each arm is judged as its own value, with the condition proving
     its bounds in the arm where it holds. `(ch <= 19) ? ch[0, 5] : 0` is proved.

```cnx
u8 ch <- readChannel();
ADC1.SQR1.SQ1 <- ch[0, 5];             // ERROR (unproved): 0 to 31 is not inside 0 to 19
if (ch <= 19) {
    ADC1.SQR1.SQ1 <- ch[0, 5];         // OK: ch is at most 19, and [0, 5] drops no bit
}
if (ch > 19) {
    return;
}
ADC1.SQR1.SQ1 <- ch[0, 5];             // OK: guard clause

u8 hold <- readHoldTime();
if (hold >= 1) {
    FMC.BTR1.ADDHLD <- hold[0, 4];     // ERROR (unproved): hold is 1 to 255, and 16 would write 0
}
if (hold >= 1 && hold <= 15) {
    FMC.BTR1.ADDHLD <- hold[0, 4];     // OK: 1 to 15
}

u8 dataTime <- readDataTime();
if (dataTime >= 1) {
    FMC.BTR1.DATAST <- dataTime;       // OK: 1 to 255, and a u8 fits the 8-bit field
}
```

The width rule is unchanged: inside the check, `ADC1.SQR1.SQ1 <- ch` is still
E0869, a `u8` into a 5-bit field. (Question 2.)

These were considered for the run-time case and are not proposed:

- **Clamp to the range at run time.** It would write channel 19 when the program
  asked for 25, which is a wrong write, not a safe one. Ruling 17 on #2449 removed
  the run-time clamp from field widths for the same reason. ADR-044 keeps `clamp`
  for arithmetic, not for writes the program states.
- **A run-time assertion,** as svd2rust's `set` does. cnx panics only under
  `--debug` (ADR-044), so a release build would need a defined outcome anyway.
- **A checked-write built-in,** in the style of ADR-051's `safe_div`: write the
  value if it is in range, otherwise write a stated fallback and return `true`. It
  needs no new check rule, but it adds a built-in and a fallback that a register
  write rarely has. It is the alternative to rule 2 if the owner prefers no flow
  rule. (Question 1.)
- **Constants only.** A program would need a `switch` over literals to choose a
  channel at run time. That is not usable.

#### A read

A read has the field's declared type, as today: `u8 n <- ADC1.SQR1.SQ1` reads the
5 bits. The range constrains writes only, which is what SVD's `writeConstraint`
describes. A read is therefore no proof for another write. Hardware may return a
value the program may not write, such as a reset value. So
`ADC1.SQR1.SQ2 <- ADC1.SQR1.SQ1`, which compiles today, needs a check once `SQ2`
has a range. (Question 4.)

#### Compound assignment, `clamp` and `wrap`

- A compound operator on a bitmap field is already E0857 (#2159), so `SQ1 +<- 1`
  needs nothing new. If E0857 is ever lifted, its result needs the same proof as
  any run-time value.
- A bitmap field takes no `clamp` or `wrap` modifier, and a range never saturates
  or wraps a value. ADR-044's "compile time first" holds: a constant out of range is
  an error, never a clamp. Arithmetic inside the value written follows ADR-044 as
  today. Its result is a run-time value, which needs a proof.

#### Whole-value writes

A write of the whole bitmap (`ADC1.SQR1 <- 0xFFFFFFFF`, `flags <- 0`) and
arithmetic on the whole bitmap (#2245) are not judged against field ranges. This
follows #2591's rule 3, which leaves whole-value writes unaffected by `Reserved`
fields. It is a real gap, because `0xFFFFFFFF` writes 31 into `SQ1`. (Question 3.)

#### Where it applies

A range applies to every bitmap field, in a register or not, and through every
path a field write is reached by: a variable, a struct member, an array element, a
scope member, a register member and a register parameter. That is the set E0881
covers. It applies to the field a write names, whatever the member's access
(`rw`, `wo`, `w1c`, `w1s`, or a write view of #2586).

The generated C does not change. A range is checked at compile time only, and the
write emits the same masked store as today.

### Diagnostics this would add

The codes are assigned when the owner accepts the proposal, in `docs/error-codes.md`
and this ADR's code table, in the same change.

| Code                   | Reported when                                                                                                                                                                                                          | Proposed message                                                        |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| E0xxx (to be assigned) | A field's declared range is invalid: a bound past the width, minimum above maximum, a range that narrows nothing, or a range on a 1-bit, enum-typed or `Reserved…` field. The message names the cause, as E0946's does | `Range of field 'SQ1' does not fit its 5 bits: 40 is above 31`          |
| E0xxx (to be assigned) | A constant written to a range-limited field is outside its range                                                                                                                                                       | `Value 25 is above field 'SQ1' maximum of 19`                           |
| E0xxx (to be assigned) | A value known only at run time is written to a range-limited field with no proof that it is in range                                                                                                                   | `Cannot prove 'ch[0, 5]' (0 to 31) is within field 'SQ1' range 0 to 19` |

The help for the third names the check that would prove it: `if (ch <= 19) { … }`.

**Matrix.** The two write codes occur where E0881 does. A field write is a
statement, so the function and scope-method cells are reachable and the
global-variable, scope-member and for-header cells cannot exist. The declaration
code fires at the bitmap's declaration, so every cell is `off`, as for E0893.

### Fixtures the implementation will need

Each error fixture fails when its check is reverted, and each has a neighbor that
must stay silent:

| Fixture                                            | Shows                                                                                                              |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| The reproduction, `<- 25`                          | The constant write is rejected                                                                                     |
| The same field, `<- 19` and `<- 0`                 | Both ends of the range transpile to today's masked store (the negative control)                                    |
| A folded constant, `CHANNEL[0, 5]`                 | A read-only name folds and is judged by its value                                                                  |
| A minimum above 0, `min 1`                         | `<- 0` is rejected and `<- 1` accepted                                                                             |
| An unproved run-time write                         | `ch[0, 5]` is rejected outside a check                                                                             |
| Proved run-time writes                             | An `if` body, a guard clause, the right of `&&`, a ternary's first branch, and `ch[0, 4]` by its bits              |
| A lower bound alone, `hold >= 1` then `hold[0, 4]` | Rejected, since 16 passes the check and writes 0                                                                   |
| A signed place                                     | `i8 s`: `s <= 19` alone does not prove `s[0, 5]`, and `s >= 0 && s <= 19` does                                     |
| A check ended                                      | An assignment to `ch` between the check and the write makes it unproved again                                      |
| A read is no proof                                 | `SQ2 <- SQ1` is rejected                                                                                           |
| Each declaration cause                             | Past the width, minimum above maximum, narrows nothing, 1-bit, enum-typed (after #2583), `Reserved…` (after #2591) |
| Contexts                                           | The write codes from a scope method and from a bitmap declared one and two includes away                           |
| A register member                                  | `ADC1.SQR1.SQ1` on a `register` instance and through a register parameter                                          |
| C++ output                                         | The accepted writes, in `--cpp` mode                                                                               |

### Questions for the owner

Each needs a ruling beyond syntax. The recommendation is the one this proposal is
written to.

1. **What proves a run-time value is in range?** Recommended: its bits, or a range
   check holding where an ADR-046 `C_NULL` check holds, as one shared rule, so a
   change to where a check holds changes both. ADR-051 rejected flow analysis for
   division as too complex, but ADR-046 has since built it for `C_NULL`. The
   alternative is the `safe_div`-style checked write, with no flow rule.
2. **Inside a check, is `ch[0, 5]` still required?** Recommended: yes. E0869 stays
   one rule about width, and the check proves only the range. The alternative lets
   the check prove the width too, which would make a range-limited field the one
   place E0869 reads a value.
3. **Do whole-value writes ignore field ranges?** Recommended: yes, following
   #2591's rule 3. The alternative judges a constant whole-value write against each
   field's range. That would reject `FMC.BTR1 <- 0`, because `ADDHLD` starts at 1.
4. **Is a read of a range-limited field a proof?** Recommended: no, because a read
   can return what a write may not store.
5. **Are bounds literals only?** Recommended: yes, as the width is. svd2cnx writes
   literals. A named constant would make the bound depend on code the bitmap
   declaration does not hold.
6. **Are a range that narrows nothing and a range on `Flag[1]` errors?** A range
   needs an explicit width in options A and B, so `Flag max 0` does not parse.
   Recommended: yes for both. Neither occurs in the H725 file, and each states
   nothing a reader can use.
7. **Is a range on a register member that is not a bitmap field in scope?**
   Recommended: no. SVD allows a `writeConstraint` on a whole `<register>`, but the
   H725 file has none. If a part needs one, the importer can report it and a later
   proposal can decide it.
8. **Does a `for` condition prove a range in its body?** Recommended: it does
   whatever ADR-046 decides for a `C_NULL` check, which today lists `if` and
   `while` and not `for`. The two must not differ.
9. **Is a typed constant judged by its value or by its type?** ADR-072's ruling 17
   judges a typed constant's width by its type: with `u8 CHANNEL <- 25`,
   `SQ1 <- CHANNEL` is E0869 and `CHANNEL[0, 5]` is the fix. For the range, this
   proposal judges `CHANNEL[0, 5]` by its folded value, 25, as ADR-044 folds a
   read-only name. Recommended: by value. Judging it by type would make
   `CHANNEL[0, 5]` a run-time value that needs a check even when `CHANNEL` is 7,
   and a constant that is out of range would then be reported as unproved, not as
   out of range. The two rules then answer different questions, width by type and
   range by value.

---

## Resolved Design Questions

1. **Gap/reserved bits**: No unnamed syntax. All fields must have valid names (e.g., `Reserved[2]`). This keeps the grammar simple and encourages self-documenting code.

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
- [ADR-044: Primitive Types](adr-044-primitive-types.md) - Overflow behavior (clamp/wrap)
