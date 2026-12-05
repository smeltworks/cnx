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

## Proposal: Bounded `clamp` and `wrap` on Bitmap Fields (#2592, #2602)

> **Proposal, with every question answered.** This section does not change this
> ADR's Status or Decision. The syntax is the owner's ruling of 2026-12-04 on #2602. A
> bitmap field takes `clamp(low, high)` and `wrap(low, high)` exactly as a variable
> does: _"these should apply to bitmap fields identically (the cnx way dictates that
> there is 1 and only 1 way to do everything)"_. The rules are ADR-044's proposal
> "Bounded `clamp` and `wrap`". This section applies them to a field and records what
> is particular to one. The owner's rulings and the derived answers are applied below
> and listed at the end, each with an example. Enum-typed fields are #2583, and
> unwritable `Reserved` fields are #2591, whose rule 3 the rulings here supersede.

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

### The form

The modifier stands before the field, in the place a struct field puts it. A field
may carry an initializer after its width. It is the field's starting value, and it
defines the field, so the field can be read at once (ruling 2). The examples in this
section use these declarations:

```cnx
bitmap32 AdcSqr1 { L[4], Reserved1[2], clamp(0, 19) SQ1[5], Reserved2[1], clamp(0, 19) SQ2[5], Reserved3[15] }
register Adc { 0x30 rw AdcSqr1 SQR1, }
Adc ADC1(0x40022000);

bitmap32 FmcBtr { ADDSET[4], wrap(1, 15) ADDHLD[4], clamp(1, 255) DATAST[8] <- 255, Reserved[16] } // abridged
register Fmc { 0x04 rw FmcBtr BTR1, }
Fmc FMC(0x52004000);
```

```ebnf
bitmap-member = [ overflow-modifier ] [ type-name ] member-name [ "[" integer "]" ] [ "<-" constant ] ;
```

`overflow-modifier` is ADR-044's production, and `type-name` is #2583's pending enum
type. `clamp` and `wrap` are reserved words, but ruling 2 on #2449 lets a reserved
word name a member. The next token tells the two apart. `clamp[2]`, `clamp,` and
`clamp }` are a member named `clamp`. `clamp(` and `clamp Name` are the modifier.
After a member's `]` only `,` or `}` may follow today, so `<-` there is unambiguous.

### What CMSIS-SVD states, and what svd2cnx emits

A CMSIS-SVD `<field>` (or `<register>`) can carry one `<writeConstraint>`. Its
schema makes it a choice of exactly one of three:

| `writeConstraint` child               | Meaning                                                  | What svd2cnx (#2582) emits                                              |
| ------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------- |
| `<range><minimum>…<maximum>…</range>` | Only values from minimum to maximum, both included       | `clamp(min, max)` on the field, if narrower than the field (#2602)      |
| `<useEnumeratedValues>true`           | Only the values the field's enumerated list names        | An enum typing the field (#2583)                                        |
| `<writeAsRead>true`                   | Only the value last read, so a write leaves it unchanged | ADR-072 Part 3, as revised in #2589: the field is part of no write view |

A range from 0 to the field's all-ones value is the vendor saying any value is fine,
so it gets no modifier (rule 5 of ADR-044's proposal would reject it). `clamp` is
emitted because it is cnx's default overflow behavior. The SVD says which values a
write may carry, not what to do with one outside them.

SVD lists a `<resetValue>` per register, not per field. svd2cnx maps each field's
bits of it to the field's initializer, because the hardware's state after reset is
defined (derived answer 6). Two cases are #2589's to settle, because its revision of
ADR-072 Part 3 ignores `resetValue` today: a reset value whose bits lie outside the
field's bounds, and a template whose instances differ in reset value at a field.

Measured in the stm32-rs patched STM32H725 SVD (the file #2589 pins, sha256
`d0aa6e07…`). Fields are counted as #2589's measurement counts them: per element as
the file writes it, with a field's `derivedFrom` resolved.

- 36 fields carry a range narrower than the field. 30 state it, and 6 inherit it
  through `derivedFrom`. Another 356 state a range that covers the full width.
- 13 of the 36 have a minimum above 0, so a 0 that hardware leaves in one is read as
  its minimum (`clamp`) or its maximum (`wrap`). Two are FMC `BTR%s.DATAST` (8 bits,
  1 to 255) and RCC `PLL1DIVR.DIVN1` (9 bits, 3 to 511).
- No narrower range is on a 1-bit field or on a field that also has an enumerated
  list. No `<register>` carries a `writeConstraint` of its own.

**Registers that ruling 5 makes unwritable.** A register that is not read before a
write and has `Reserved` bits rejects every store, and svd2cnx reports each such
register as a defect in the SVD, to be fixed upstream (stm32-rs for STM32). In the
same file, counted per register layout, so that a peripheral derived from another
is not counted again, 978 writable registers have fields. 52 layouts of them become
unwritable:

- 20 direct-store layouts (`w1c`, `w1s`, `w0c`): ADC1/ADC3 `ISR`, DFSDM `AWCFR`,
  DMAMUX1/2 `CFR` and `RGCFR`, EXTI `CPUPR1` to `CPUPR3`, I2C1 `ISR`, RNG `SR`,
  every TIM `SR` (TIM1, 2, 3, 6, 12, 13, 15 and 16) and WWDG1 `SR`.
- 32 write-only layouts, among them GPIO `BSRR`, DMA1 `LIFCR` and `HIFCR`, every
  USART, LPUART, I2C, LPTIM and SPI `ICR`, `IFCR` and `RQR`, the TIM `EGR`s and RTC
  `WPR`.

The 4 mixed registers, ADC1/ADC3 `CR`, I2C1 `CR2` and RTC `ISR`, are composed with a
read (#2586), so they keep their `Reserved` bits and stay writable. The counts are
the owner's ruling comment on #2602
([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7417912064)).
svd2cnx also reports a `wo` or direct-store register with a field whose range
excludes 0, because no single-field store to it can be written (derived answer 7).

**svd2rust, for comparison**, reads the same constraint per field. A range covering
the full width makes the writer safe. A narrower one gives a writer marked
`RangeTo<MAX>`, `RangeFrom<MIN>` or `Range<MIN, MAX>`, whose `set` runs `assert!` on
the value and panics at run time. The raw `bits` writer stays `unsafe`, and nothing
is checked at compile time. cnx rejects the constant at compile time and clamps the
run-time value, and under `--debug` it panics where svd2rust's assertion would.

### On a field

Every rule of ADR-044's proposal holds for a field as for a variable. These are the
parts particular to a field.

**A field with no modifier is `clamp`**, the same as a variable (ruling 3). A bare
`clamp` or `wrap` uses the field's own width as its bounds. Every field takes
compound assignment: with `wrap(1, 15) ADDHLD[4]` at 15, `FMC.BTR1.ADDHLD +<- 1`
stores 1, with `wrap SEQ[4]` at 15 it stores 0, and with a plain `SEQ[4]` at 15 it
stores 15. This supersedes the owner's ruling on #2159 for bitmap fields. A C header
bit-field takes compound assignment too, and clamps at its width (ruling 8). A header
bit-field whose width cnx cannot read keeps its existing error, E0946, for every read
and write, compound or not. E0857 stays for the targets that are not one storage
location, which are a string, a whole array and a bit index, range or slice.

**A field read is an operand of its read type**, `u8` for a field of at most 8 bits
as this ADR already has it, and an operation on it follows ADR-044's rule 3. A field
with bounds is a bounded operand: with `wrap(1, 15) ADDHLD[4]` at 1,
`FMC.BTR1.ADDHLD -<- 2` with the literal 2 computes the exact -1 and stores 14. A
field with a bare modifier or none is an operand of its read type with that
modifier, and the store narrows the result into the field: with a plain `HI[4]` at
15, `u8 sum <- p.HI + 250` saturates at `u8` to 255. Today a field read skips the
clamp in arithmetic, so that sum is 9 (#2618), and a run-time field write is masked,
not clamped (#2201).

**A constant out of the bounds is a compile error at the write.** On a field the
code is E0881, which reports a constant against a field's range today:

```cnx
void main() {
    ADC1.SQR1.SQ1 <- 19;            // OK
    ADC1.SQR1.SQ1 <- 25;            // ERROR E0881: 25 is outside SQ1's bounds 0 to 19
    u8 CHANNEL <- 25;
    ADC1.SQR1.SQ1 <- CHANNEL[0, 5]; // ERROR E0881: folds to 25 (ADR-044)
    FMC.BTR1.ADDHLD <- 0;           // ERROR E0881: 0 is outside ADDHLD's bounds 1 to 15
}
```

`CHANNEL[0, 5]` compiles today. A name without `mut` folds (ADR-044, "Values fixed at
compile time"), so the write is judged by the folded value, 25.

**A run-time value is narrowed at the write, before it is masked into the field.**
Width is judged by type, by ADR-044's rule 4, which the owner kept: a value whose
type is wider than the field is still E0869 (ADR-072 ruling 17), bounded or not:

```cnx
void select(u8 ch) {
    ADC1.SQR1.SQ1 <- ch;                       // ERROR E0869: u8 into a 5-bit field
    ADC1.SQR1.SQ1 <- (clamp(0, 19) u8)ch;      // ERROR E0869: still a u8
    ADC1.SQR1.SQ1 <- ch[0, 5];                 // OK: 0 to 31, clamped to 0 to 19
}
```

```c
// ADC1.SQR1.SQ1 <- ch[0, 5];   (clamp(0, 19) SQ1[5])
ADC1__SQR1 = (ADC1__SQR1 & ~((uint32_t)0x1FU << 6))
           | ((uint32_t)cnx_clamp_bounds_u8((uint8_t)(ch & 0x1FU), 0U, 19U) << 6);
```

`ch[0, 5]` drops `ch`'s high bits before the clamp, so channel 40 stores 8, not 19.
A program that wants 19 clamps first and extracts after:
`clamp(0, 19) u8 channel <- ch;` then `ADC1.SQR1.SQ1 <- channel[0, 5];`.

**A bound at the field's limit.** `wrap(1, 15) ADDHLD[4]` stores 1 for
a run-time 16, but no `[0, 4]` extraction can yield 16. What the modifier changes is
0, which wraps to 15. `clamp(1, 15)` would store 1. The SVD states only the range, and
the choice of `clamp` or `wrap` is the program's.

**A read of a bounded field is always inside its bounds** (ruling 1, derived answer
3). Hardware can hold a value outside them: a reset state, or a value another bus
master wrote. A read of a register field narrows it by the field's own modifier, as
a store would. The owner's words: _"the bitmap fields read should follow the same
rules"_. A field of a bitmap that only cnx writes is inside its bounds already, so
the narrowing may be left out there. Under `--debug` a read that had to be narrowed
panics (derived answer 1). The register is read once:

```cnx
void sample() {
    u8 channel <- ADC1.SQR1.SQ1;     // clamp(0, 19): bits of 25 read as 19
    u8 dataTime <- FMC.BTR1.DATAST;  // clamp(1, 255): bits of 0 read as 1
    u8 hold <- FMC.BTR1.ADDHLD;      // wrap(1, 15): bits of 0 read as 15
}
```

```c
uint8_t channel = cnx_clamp_bounds_u8((uint8_t)((ADC1__SQR1 >> 6) & 0x1FU), 0U, 19U);
uint8_t dataTime = cnx_clamp_bounds_u8((uint8_t)((FMC__BTR1 >> 8) & 0xFFU), 1U, 255U);
uint8_t hold = (uint8_t)cnx_wrap_bounds_i32((int32_t)((FMC__BTR1 >> 4) & 0xFU), 1, 15);
```

A field with a bare `clamp` or `wrap`, or with no modifier, has its own width's
limits as its bounds, so no read of it is ever outside them.

**A field starts at its initializer, or else at its `low`, and is defined only by an
initializer or a write** (rulings 2, 7 and 9). A field with an initializer starts at
that value and can be read at once. A field without one has its storage start at
its `low` when its bounds exclude 0, and at 0 otherwise, and it must be written
before it is read, in a local, a global or a scope variable alike. A read before a
write is E0381, and its help suggests an initializer. The owner's words: _"<- 255 is
the default if it is provided AND defines the value"_, and without it the field
_"MUST be set explicitly before it can be read"_:

```cnx
mut FmcBtr timing;                 // a global, no variable initializer
void report() {
    u8 data <- timing.DATAST;      // OK: 255, defined by the field initializer
    u8 hold <- timing.ADDHLD;      // ERROR E0381: not set before it is read
    timing.ADDHLD <- 3;
    u8 again <- timing.ADDHLD;     // OK: 3
}
```

```c
uint32_t timing = 0x0000FF10U;   /* ADDHLD 1 at bit 4, DATAST 255 at bit 8 */
```

Bounds that include 0 are covered too (ADR-044's derived answer 11). The check is
conservative, as ADR-044's proposal sets out: a global written in one
function and read in another needs an initializer. A variable initializer replaces
the field initializers entirely, and each field is judged by its bounds
(derived answer 4). A register instance is not covered: its fields are read from the
device, and define-before-use has never applied to memory-mapped hardware. Its state
is the hardware's, and a read of it is narrowed (ruling 1). That is the tech lead's
reading of the ruling, recorded on #2602 as open to correction.

**Whole-value writes are judged field by field** (ruling 4). A write of the whole
bitmap (`FMC.BTR1 <- value`) and arithmetic on the whole bitmap (`flags +<- 1`,
#2245) set every field's bits at once. They are judged as if each field were written
separately:

- A constant whole-value write whose bits at a bounded field lie outside its bounds
  is a compile error. `FMC.BTR1 <- 0` is rejected, because it puts `DATAST`
  (`clamp(1, 255)`) at 0.
- A run-time whole-value write clamps or wraps each bounded field at run time, so the
  write behaves as writing the fields one by one. Whole-bitmap arithmetic is one,
  so a carry into a bounded field is narrowed like any store into it. The right side
  is evaluated once, into a temporary (derived answer 5).
- Whole-bitmap arithmetic is integer arithmetic on the bitmap's value, carries
  across fields included (#2245); `timing +<- 1` emits `timing += 1;` today. On a
  bitmap with `Reserved` bits it is a compile error, because a carry can change a
  `Reserved` bit (derived answer 10). Like any whole read, it is E0381 while a bounded
  field is undefined (ADR-044's derived answer 12).

**No write changes a `Reserved` bit** (ruling 5). The owner's words: _"reserved bits
should be left alone and NEVER modified, they are reserved because we do NOT KNOW
what they do and the cvd doesn't tell us, so modifying them in ANY way is NOT memory
safe"_, and _"ANY write to a reserved value is a compile error, hard stop. If the dev
needs to write to it, the need to get the cvd updated to define it"_. The ruling
covers a register and a bitmap in RAM alike:

- A declaration's initializer, the implicit zero included, is the starting state, not
  a write. `mut Flags flags;`, which zero-fills every bit, is allowed.
- A constant initializer that sets a `Reserved` bit is a compile error.
- No later write, constant or run time, field or whole value, may change a
  `Reserved` bit. A constant whole-value write that sets one is a compile error.
- A value of the same bitmap type may be copied whole, as an initializer or as a
  write, and its `Reserved` bits come along as they were in the source. An integer, or
  a value of another type, written whole into a bitmap with `Reserved` bits stays a
  compile error ([owner ruling](https://github.com/smeltworks/cnx/issues/2591#issuecomment-7442186715),
  2026-12-05, so that wire-format bitmaps with `Reserved` bits can be copied).
- A register that is not read before a write, which is a `wo` member and the
  direct-store modes `w1c`, `w1s` and `w0c` (`w0c` is pending in #2589), is written
  with a plain store of every bit. If its layout has a `Reserved` field, every store
  to it would write that field, so every store to it is a compile error, a field
  write or a whole-value write. No fill value is chosen: not the reset value, and not
  the mode's no-effect value. The fix is in the part description: the SVD must define
  those bits.

Derived from it (derived answer 2):

- On a register the program can read, a write keeps the `Reserved` bits as they were
  read, which is how it leaves them unchanged. A register composed with a read
  (#2586) counts as readable.
- A run-time whole-value write of an integer, or of another type, to a RAM bitmap
  with `Reserved` bits is a compile error, because cnx cannot show it leaves them
  alone. A value of the same type is the owner's exception, above.
- A same-type copy into a register follows the register's rule: a readable register
  keeps its own `Reserved` bits as read, so the source's are not written, and a
  register that is not read first rejects it. The tech lead recorded this reading of
  ruling 10 on #2591
  ([comment](https://github.com/smeltworks/cnx/issues/2591#issuecomment-7442294616)).
- A `Reserved` field takes no field initializer, under the same error as bounds on a
  `Reserved` field. The implicit zero is its one starting value.

```cnx
bitmap8 Ctl { EN, MODE[2], Reserved[5] }
register Dev { 0x00 rw Ctl CR, 0x04 wo Ctl CMD, }
Dev DEV(0x40001000);
mut Ctl shadow;                // RAM: every bit starts at 0, which is allowed
void apply(Ctl incoming, u8 raw) {
    DEV.CR.MODE <- 2;          // OK: CR is read first, and its Reserved bits are kept
    DEV.CR <- 0x80;            // ERROR: the constant sets a Reserved bit
    DEV.CMD.EN <- true;        // ERROR: a wo store writes CMD's Reserved bits too
    shadow <- incoming;        // OK: the same type, its bits copied as they are
    shadow <- raw;             // ERROR: an integer could set a Reserved bit
    shadow.MODE <- 1;          // OK: a field write leaves the Reserved bits alone
}
```

```c
/* What cnx 0.4.1 emits for the two register field writes. CR keeps its other
   bits; the wo store writes every bit of CMD, Reserved ones included. */
DEV__CR = (uint8_t)((DEV__CR & ~(0x3U << 1)) | (2U << 1));
DEV__CMD = (uint8_t)(1U << 0);
```

**A store to one field of a register that is not read first writes 0 to its
neighbors** (derived answer 7). If a neighbor's bounds exclude 0, that store is a
compile error, E0881, the same as a constant written out of bounds. A whole-value write
with every field inside its bounds is still accepted:

```cnx
bitmap8 Cmd { START, clamp(1, 7) LEVEL[3], STOP, SPARE[3] }
register Pump { 0x08 wo Cmd CMD, }
Pump PUMP(0x40002000);
void main() {
    PUMP.CMD.START <- true;    // ERROR: the store writes 0 to LEVEL, outside 1 to 7
    PUMP.CMD <- 0x05;          // OK: START 1, LEVEL 2, STOP 0, SPARE 0
}
```

**Each operand is evaluated once** (derived answer 5). A compound assignment on a
register field reads the register once into a temporary and writes it once. A
run-time whole-value write evaluates its right side once. A field compound with an
index that has a side effect uses the temporary of #1887, so
`pairs[next()].LO +<- 1` calls `next()` once. A narrowed register read reads the
register once, because the helpers are `static inline` functions, never macros:

```c
// FMC.BTR1.ADDHLD +<- 1;   (wrap(1, 15) ADDHLD[4])
{
    uint32_t cnx_register = FMC__BTR1;
    int32_t cnx_field = cnx_wrap_bounds_i32((int32_t)((cnx_register >> 4) & 0xFU), 1, 15);
    cnx_field = cnx_wrap_bounds_i32(cnx_field + 1, 1, 15);
    FMC__BTR1 = (cnx_register & ~((uint32_t)0xFU << 4)) | ((uint32_t)cnx_field << 4);
}
// FMC.BTR1 <- readBus();   (a readable register: Reserved bits kept as read)
{
    uint32_t cnx_value = readBus();
    uint32_t cnx_register = FMC__BTR1;
    FMC__BTR1 = (cnx_register & 0xFFFF0000U)
              | (cnx_value & 0x0000000FU)
              | ((uint32_t)cnx_wrap_bounds_i32((int32_t)((cnx_value >> 4) & 0xFU), 1, 15) << 4)
              | ((uint32_t)cnx_clamp_bounds_u8((uint8_t)((cnx_value >> 8) & 0xFFU), 1U, 255U) << 8);
}
// bitmap8 Pair { clamp(0, 9) LO[4], HI[4] }   mut Pair[8] pairs;
// pairs[next()].LO +<- 1;  (the literal 1: the exact value, clamped into 0..9)
{
    uint32_t cnx_index = next();
    int32_t cnx_field = cnx_clamp_bounds_i32((int32_t)(pairs[cnx_index] & 0xFU) + 1, 0, 9);
    pairs[cnx_index] = (uint8_t)((pairs[cnx_index] & ~0xFU) | (uint8_t)cnx_field);
}
```

**Declaration errors particular to a field**, beyond ADR-044's rule 5:

1. A bound must fit the field's width, not the backing integer's:
   `clamp(0, 20) MODE[4]` is an error, because a 4-bit field holds at most 15.
2. A field typed by an enum (#2583) and a `Reserved` or `Reserved<N>` field take no
   bounds, and a `Reserved` field takes no initializer (derived answers 2 and 8). Both
   are ADR-044's second declaration code, which names the `Reserved` initializer
   among its causes. A 1-bit field is a bool, which ADR-044's rule 5 already gives no
   bounds.

A field initializer outside the field's bounds, `clamp(1, 255) DATAST[8] <- 0`, is
E0881, as any constant field write out of bounds is (derived answer 9). An
initializer on a field without bounds, `SEQ[4] <- 3`, is accepted, because it
defines the field (derived answer 6).

**Where it applies.** The bounds apply to every bitmap field, in a register or not,
and on every path a field write is reached by: a variable, a struct member, an array
element, a scope member, a register member and a register parameter. That is the set
E0881 covers. They apply to the field a write names, whatever the member's access
(`rw`, `wo`, `w1c`, `w1s`, `w0c`, or a write view of #2586), when the write is not
already an error under ruling 5. Register members that are not bitmap fields take
`clamp` and `wrap` too (ruling 6, #2608).

### Diagnostics this would add

The code is assigned when the owner accepts the proposal, with ADR-044's. A constant
out of a field's bounds is E0881, a field initializer outside them included, and the
declaration errors are ADR-044's two declaration codes.

| Code                   | Reported when                                                                                                                                                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| E0xxx (to be assigned) | A write would change a `Reserved` bit: a constant that sets one, a store to a register that is not read first and has a `Reserved` field, a run-time whole-value write of an integer or another type to a RAM bitmap with one, or whole-bitmap arithmetic on a bitmap with one |

Recommended: the row is #2591's code for a write to a `Reserved` field, with these
causes added, so that every such write is one code. A store that writes 0 to a
neighbor whose bounds exclude 0 is E0881, the same as a constant written out of
bounds. A field read before it is
written is E0381, the define-before-use code of ADR-015, extended to a bitmap field
without an initializer in a local, a global or a scope variable.

### Implementation work

**E0857.** Rulings 3 and 8 remove the bitmap-field and the header bit-field causes of
E0857. A header bit-field whose width cnx cannot read gives E0946 today, for a read,
a write and a compound write, and keeps it (ruling 8, as corrected). That leaves this
ADR no cause of E0857. Measured on cnx 0.4.1, E0857 still fires on a bit index
(`x[2] +<- 1`), a bit range (`x[0, 4] +<- 1`), a whole array and a string, the causes
ADR-007, ADR-035 and ADR-068 name. Each place that cites the removed causes changes
in the same change as the code:

- This ADR's Decision text on compound operators ("A compound operator on a bitmap
  field … is an error (E0857)", #2159) and its C header example `r.mode +<- 1`.
- This ADR's Diagnostics row for E0857, its fixture list and its E0857 matrix block,
  whose `warn` note names the header bit-field. The row keeps no cause here, so it
  moves to an ADR that names a remaining one. The recommendation, not a ruling, is
  ADR-007, which states the bit-index cause (§1).
- `docs/scope-context-matrix.md`, section "ADR-034 E0857", which moves with the
  row, and the bitmap-field and bit-field lines of `docs/diagnostic-manifest/tests/adr-034.md` and
  `docs/diagnostic-manifest/tests/compound-assign.md`.
- The fixtures `tests/compound-assign/bitmap-field-compound.test.cnx`,
  `tests/adr-034/header-bit-field-compound-error.test.cnx`,
  `tests/adr-034/bitmap-compound-same-file-error.test.cnx`,
  `tests/adr-034/bitmap-compound-imported-direct-error.test.cnx` and
  `tests/adr-034/bitmap-compound-imported-transitive-error.test.cnx`. Each becomes
  an accepted write with an execution test. The comments in
  `tests/compound-assign/bitmap-field-compound-unknown-field.test.cnx` and the
  `tests/adr-034/bitmap-codes-*` fixtures that point at them change with them.

`docs/error-codes.md`'s E0857 row names no bitmap field ("a target that is not a
whole storage location"), and it stays, because the remaining causes fit it.

**Open bugs this design depends on.** A field read skips the clamp in arithmetic
(#2618). A run-time value written to a field is masked, not clamped (#2201). `+<-` on
a header value wraps where `+` clamps (#2617).

### Fixtures the implementation will need

Each error fixture fails when its check is reverted, and each has a neighbor that must
stay silent:

| Fixture                            | Shows                                                                                                                                                                                             |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The reproduction, `<- 25`          | E0881 on a register member's bounded field                                                                                                                                                        |
| The same field, `<- 19` and `<- 0` | Both ends transpile to today's masked store (the negative control)                                                                                                                                |
| A folded constant, `CHANNEL[0, 5]` | Judged by its folded value                                                                                                                                                                        |
| A lower bound, `clamp(1, 255)`     | `<- 0` is E0881, and a run-time 0 stores 1 (an execution test)                                                                                                                                    |
| A bounded wrap, `wrap(1, 15)`      | Execution tests: a run-time 0 stores 15, and at 1 `-<- 2` stores 14                                                                                                                               |
| A run-time clamp                   | `ch[0, 5]` of 25 stores 19 (an execution test), and `ch` and `(clamp(0, 19) u8)ch` stay E0869                                                                                                     |
| Field arithmetic                   | An execution test: a field read in `+ 250` clamps at `u8` (#2618)                                                                                                                                 |
| Each declaration error             | Past the width, `low` above `high`, bounds of 0 to 2ⁿ−1, enum and `Reserved` bounds, a `Reserved` initializer, and an initializer outside (E0881)                                                 |
| An out-of-range read, `clamp`      | Execution tests: bits of 25 in `clamp(0, 19) SQ1[5]` read as 19, bits of 0 in `clamp(1, 255) DATAST[8]` read as 1, and bits of 19 read as 19                                                      |
| An out-of-range read, `wrap`       | Execution tests: bits of 0 in `wrap(1, 15) ADDHLD[4]` read as 15, and bits of 7 read as 7                                                                                                         |
| `--debug` read                     | The out-of-range read panics, and the in-range one does not                                                                                                                                       |
| Compound assignment                | `+<-` at 15 stores 1 on `wrap(1, 15)`, 0 on a bare `wrap` field, and 15 on a field with no modifier                                                                                               |
| A header bit-field                 | An execution test: `h.mode +<- 1` at 7 stores 7, and `+<-` and `<-` on a bit-field of unreadable width stay E0946                                                                                 |
| Defined before read                | A global `FmcBtr timing;`: `DATAST` reads 255, `ADDHLD` read before a write is E0381 with the initializer hint, and the C output holds `0x0000FF10`                                               |
| A variable initializer             | `mut FmcBtr t <- 0x0000FF10;` accepted, and `<- 0` rejected for `DATAST`                                                                                                                          |
| Whole-value, constant              | `FMC.BTR1 <- 0` rejected for `DATAST`, a constant setting a `Reserved` bit rejected, and an in-bounds constant accepted                                                                           |
| Whole-value, run time              | An execution test: each bounded field narrowed, and the `Reserved` bits of a readable register kept as read. An integer into a RAM bitmap with `Reserved` rejected, and a same-type copy accepted |
| A store that cannot read first     | A field write and a whole-value write to a `w0c` and a `wo` member with `Reserved` bits rejected, and the same with none accepted                                                                 |
| A zero written to a neighbor       | `PUMP.CMD.START <- true` rejected for `clamp(1, 7) LEVEL`, and `PUMP.CMD <- 0x05` accepted                                                                                                        |
| Whole-bitmap arithmetic            | `f +<- 1` on a bitmap without `Reserved` bits carries across fields (an execution test), and `timing +<- 1` on `FmcBtr` is rejected                                                               |
| Evaluate once                      | Call counters: a register field compound reads once, `<- readBus()` calls once, and `pairs[next()].LO +<- 1` calls `next()` once                                                                  |
| A field initializer                | `SEQ[4] <- 3` accepted and read at once                                                                                                                                                           |
| Grammar                            | A member named `clamp` (`clamp[2]`) beside a bounded member, and an initializer after a width                                                                                                     |
| Contexts                           | A scope method, a bitmap declared one and two includes away, and a register parameter                                                                                                             |
| C++ output                         | The accepted writes, in `--cpp` mode                                                                                                                                                              |

### Owner's rulings, as they bear on a field

The owner gave rulings 1 to 9 on 2026-12-04, and ruling 10 on 2026-12-05. ADR-044's
proposal lists its own. Each carries an example, as the owner asked in the review of this proposal
([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7425677852)).
The examples use the declarations under "The form". On a field:

1. **A read outside the bounds is clamped or wrapped by the field's own modifier.**
   This replaces the earlier rule, which gave the field's default or 0
   ([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7425677852)).

   ```cnx
   void sample() {
       u8 channel <- ADC1.SQR1.SQ1;   // clamp(0, 19) SQ1[5] holding 25: reads 19
       u8 hold <- FMC.BTR1.ADDHLD;    // wrap(1, 15) ADDHLD[4] holding 0: reads 15
   }
   ```

2. **A field initializer is the field's starting value, and defines it**
   ([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7425846266)).
   Without one, the field starts at its `low` and must be written before it is read.
   This replaces the earlier rule that made the initializer the read's fallback, and
   the rule that bounds excluding 0 need one.

   ```cnx
   void main() {
       mut FmcBtr t;
       u8 d <- t.DATAST;     // OK: 255
       u8 h <- t.ADDHLD;     // ERROR E0381: not yet set
       t.ADDHLD <- 3;
   }
   ```

3. **A field with no modifier is `clamp`**, as a variable is. Every bitmap field takes
   compound assignment, and E0857 no longer fires on one (supersedes #2159 for
   fields,
   [comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7416693250)).

   ```cnx
   bitmap8 Counters { wrap SEQ[4], LEVEL[4] }
   mut Counters c <- 0xFF;
   void main() {
       c.SEQ +<- 1;     // wrap: 15 becomes 0
       c.LEVEL +<- 1;   // no modifier, so clamp: 15 stays 15
   }
   ```

4. **A whole-value write is judged against its fields' bounds.** A constant that
   breaks one is a compile error
   ([item 3](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7416693250)),
   and a run-time value is clamped or wrapped field by field
   ([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7416766586)).

   ```cnx
   void load() {
       FMC.BTR1 <- 0;           // ERROR: puts DATAST, clamp(1, 255), at 0
       FMC.BTR1 <- readBus();   // a raw u32: DATAST 0 is stored as 1, ADDHLD 0 as 15
   }
   ```

5. **No write changes a `Reserved` bit, in a register or a RAM bitmap.** An
   initializer, the implicit zero included, is the starting state, not a write. A
   constant initializer that sets a `Reserved` bit is a compile error. A store to a
   register that is not read before the write (`wo`, `w1c`, `w1s`, `w0c`) and has
   `Reserved` bits is a compile error, and the SVD must define those bits
   ([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7416828366),
   [comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7417912064),
   [RAM bitmaps](https://github.com/smeltworks/cnx/issues/2591#issuecomment-7424404846)).
   This supersedes #2591 rule 3, which left whole-value writes unaffected. Ruling 10
   allows a copy of the same type.

   ```cnx
   bitmap8 Ctl { EN, MODE[2], Reserved[5] }
   register Dev { 0x04 wo Ctl CMD, }
   Dev DEV(0x40001000);
   mut Ctl shadow;            // OK: the implicit zero is the starting state
   Ctl bad <- 0x80;           // ERROR: the initializer sets a Reserved bit
   void main() {
       DEV.CMD.EN <- true;    // ERROR: a wo store writes CMD's Reserved bits too
   }
   ```

6. **Everything takes `clamp` and `wrap`**, register members included (#2608,
   [comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7416693250)).

   ```cnx
   register Tim { 0x24 rw wrap u32 CNT, }
   ```

7. **The storage of a field whose bounds exclude 0 starts at its `low`**
   ([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7425677852)).
   This replaces the earlier answer that `FmcBtr timing;` is a compile error.

   ```cnx
   mut FmcBtr timing;   // a global: its storage holds ADDHLD 1 and DATAST 255
   ```

   ```c
   uint32_t timing = 0x0000FF10U;
   ```

8. **A C header bit-field takes `+<-` and clamps at its width**, following #2409's
   "A C value clamps". A header bit-field whose width cnx cannot read keeps its
   existing error, E0946
   ([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7431458245),
   [correction](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7442191562)). The record said E0857, which was the tech lead's error, not the
   owner's: E0946 is what cnx reports for such a field today.
   The header's own C code keeps C's semantics, so `h.mode += 1;` in C reads back 0.

   ```cnx
   // reg.h: typedef struct { unsigned int mode : 3; } CReg;
   #include "reg.h"
   bitmap8 Reg { MODE[3], Reserved[5] }
   mut Reg r;
   mut CReg h;
   void main() {
       h.mode +<- 1;     // at 7, stores 7: clamp at the field's 3 bits
       r.MODE +<- 1;     // at 7, stores 7: a bitmap field with no modifier (ruling 3)
   }
   ```

9. **A bounded field with no initializer must be written before it is read**, in a
   global or scope variable as well as a local
   ([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7431458245)).
   The owner chose this knowing it needs analysis across functions that ADR-015 does
   not do today.

   ```cnx
   mut FmcBtr timing;               // a global, no variable initializer
   void report() {
       u8 data <- timing.DATAST;    // OK: 255, defined by the field initializer
       u8 hold <- timing.ADDHLD;    // ERROR: not set before it is read
   }
   ```

10. **A bitmap value of the same type may be copied whole**, as an initializer or as
    a write, even when the type has `Reserved` bits, which come along exactly as they
    were in the source. An integer, or a value of another type, written whole into a
    bitmap with `Reserved` bits stays a compile error, and so does any store that
    ruling 5 rejects on a register
    ([comment](https://github.com/smeltworks/cnx/issues/2591#issuecomment-7442186715),
    [clarification](https://github.com/smeltworks/cnx/issues/2591#issuecomment-7442294616)).
    It replaces the part of derived answer 2 that made every run-time whole-value
    write into a RAM bitmap with `Reserved` bits an error.

    ```cnx
    bitmap8 Ctl { EN, MODE[3], Reserved[4] }
    void f(Ctl incoming, u8 raw) {
        Ctl copy <- incoming;   // OK: same type, bits copied as they are
        mut Ctl c;
        c <- incoming;          // OK: same type
        c <- raw;               // ERROR: an integer could set a Reserved bit
    }
    ```

### Derived answers, as they bear on a field

These answers are not owner rulings, and are accepted when this ADR is approved.
Answers 1 and 8 are derived from the cnx way and existing ADRs, and are recorded with
their basis on #2602
([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7417802614)).
The owner raised no objection to them. The others are the tech lead's, from the
owner's rulings and the reviews of this proposal at `6020aa1b9` and `1154f2ef2`.

1. **`--debug` panics on an out-of-range read**, because a silent narrowing can hide
   a bug.

   ```cnx
   void sample() {
       u8 channel <- ADC1.SQR1.SQ1;   // holding 25: reads 19, and panics under --debug
   }
   ```

2. **What "never modified" means for a write**, from ruling 5. A readable register
   keeps its `Reserved` bits as read. A run-time whole-value write of an integer, or
   of another type, to a RAM bitmap with `Reserved` bits is a compile error, because
   cnx cannot show it leaves them alone. A `Reserved` field takes no initializer. A
   same-type copy into a register follows the register's rule. This answer once made
   every run-time whole-value write to such a RAM bitmap an error. Ruling 10 replaced
   that part.

   ```cnx
   bitmap8 Ctl { EN, MODE[2], Reserved[5] }
   mut Ctl shadow;
   void apply(u8 raw) {
       shadow <- raw;   // ERROR: an integer could set a Reserved bit
   }
   ```

3. **Which reads narrow.** A read of a bounded field is always inside its bounds.
   The narrowing is emitted for a register field and for a field of a `volatile`
   bitmap, which something outside cnx can write, and may be left out where every
   write goes through cnx. `--debug` panics on a read that had to be narrowed. The basis is the
   owner's ruling that _"a read outside the bounds should either wrap or clamp just
   like it would on a bare variable"_.

   ```cnx
   mut FmcBtr saved <- 0x0000FF10;
   volatile mut FmcBtr shared <- 0x0000FF10;   // also written by a DMA transfer
   void main() {
       u8 hold <- saved.ADDHLD;    // no narrowing emitted: only cnx writes saved
       u8 seen <- shared.ADDHLD;   // narrowed: a 0 written by the DMA reads as 15
   }
   ```

4. **A variable initializer replaces the field initializers**, and each field is
   judged by its bounds.

   ```cnx
   mut FmcBtr ok <- 0x0000FF10;   // ADDHLD 1, DATAST 255
   mut FmcBtr bad <- 0;           // ERROR: DATAST, clamp(1, 255), would be 0
   ```

5. **Each operand is evaluated once, and the helpers are functions.** A register
   field compound reads the register once and writes it once, a run-time whole-value
   write evaluates its right side once, a side-effecting index uses #1887's
   temporary, and a narrowed register read reads the register once. The sketches are
   under "Each operand is evaluated once", above.

   ```cnx
   void main() {
       FMC.BTR1.ADDHLD +<- 1;     // one read of BTR1, one write
       FMC.BTR1 <- readBus();     // readBus() is called once
   }
   ```

6. **svd2cnx maps a field's `resetValue` bits to its initializer**, because the
   hardware's state after reset is defined. An initializer on a field without bounds,
   `SEQ[4] <- 3`, is accepted, because it defines the field. The earlier error that
   called such an initializer dead syntax is withdrawn, since an initializer is now
   never dead. That error was recorded on #2602
   ([comment](https://github.com/smeltworks/cnx/issues/2602#issuecomment-7417912064)).

   ```cnx
   bitmap8 Counters { SEQ[4] <- 3, LEVEL[4] }
   mut Counters c;
   void main() {
       u8 s <- c.SEQ;   // OK: 3
   }
   ```

7. **A store that writes 0 to a neighbor whose bounds exclude 0 is E0881**, compile
   time first, the same as a constant written out of bounds. A store to one field of a `wo` or direct-store register writes
   0 to every other field. svd2cnx reports such a register. The example is under
   "On a field", above.

   ```cnx
   void main() {
       PUMP.CMD.START <- true;   // ERROR: writes 0 to LEVEL, clamp(1, 7)
   }
   ```

8. **No bounds on an enum-typed or a `Reserved` field.** On an enum-typed field they
   are a second way to restrict the values, and a `Reserved` field is never written.
   A 1-bit field is a bool, which ADR-044's rule 5 already gives no bounds.

   ```cnx
   enum GpioMode { INPUT, OUTPUT, ALTERNATE, ANALOG }
   bitmap8 Bad {
       clamp(0, 2) GpioMode MODE0[2],   // ERROR: bounds on an enum-typed field (#2583)
       clamp(0, 3) Reserved[2],         // ERROR: bounds on a Reserved field
       clamp(1, 1) EN,                  // ERROR: bounds on a bool (ADR-044, rule 5)
       SPARE[3]
   }
   ```

9. **A field initializer outside the bounds is E0881**, as any constant field write
   out of bounds is, so that one decision has one code.

   ```cnx
   bitmap16 Bus { clamp(1, 255) DATAST[8] <- 0, SPARE[8] }   // ERROR E0881
   ```

10. **Whole-bitmap arithmetic on a bitmap with `Reserved` bits is a compile error**,
    from ruling 5: a carry can change a `Reserved` bit, and no write may change one.
    It is recorded on #2591
    ([comment](https://github.com/smeltworks/cnx/issues/2591#issuecomment-7442294616)).
    Today it emits `timing += 1;` (#2245), and on a bitmap without `Reserved` bits it
    stays as it is.

    ```cnx
    bitmap8 Flags { A[4], B[4] }
    mut Flags f <- 0;
    mut FmcBtr timing <- 0x0000FF10;
    void main() {
        f +<- 1;        // OK: integer arithmetic, carries across fields included
        timing +<- 1;   // ERROR: a carry could reach Reserved[16]
    }
    ```

### Questions for the owner

None remain. The owner ruled the header bit-field question and the global
define-before-read question on 2026-12-04 (rulings 8 and 9).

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
