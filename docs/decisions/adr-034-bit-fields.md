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

Addition and subtraction on a whole bitmap (`+`, `-`, `+<-`, `-<-`) are judged per field. Each field
takes its own bits of the operand, and nothing carries from one field into the next. `c <- c + 1` is
the same operation as `c +<- 1`. A field typed by an enum clamps its own result to its lowest and
highest member ([Enum-Typed Fields](#enum-typed-fields), rule 2). The bitwise operators take a whole
bitmap too. Multiplication, division, remainder and the shifts do not: on a whole bitmap they are
E0925, in plain and compound form, and the program works on a field or on an explicit integer. A
bitmap's backing type is unsigned, so a negative constant has no bits a field can take: written to a
bitmap, or as the operand of an operator on a whole bitmap, it is E0868, as it is on a `u8`
(`tests/adr-034/bitmap-negative-operand-error.test.cnx`). An
`atomic` bitmap's compound write is a read-modify-write of its backing integer, the same as a write
to one of its fields (ADR-049, `tests/bugs/issue-2245-atomic-whole-bitmap`).

A compound operator on a bitmap field (`flags.Mode +<- 1`) is an error
(E0857); write the read and the write out separately. Owner ruling,
2026-10-18 (#2159). On a field typed by an enum it is E0925 instead (see
[Enum-typed fields](#enum-typed-fields)).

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

```ebnf
bitmapMember    = [ bitmapFieldType ] memberName [ "[" INTEGER "]" ] ;
bitmapFieldType = "this" "." IDENTIFIER          (* ADR-016 *)
                | "global" "." IDENTIFIER        (* ADR-057 *)
                | IDENTIFIER { "." IDENTIFIER }  (* a bare or qualified name *)
                ;
```

A field without a type is unchanged: a one-bit field is a bool, and a wider one
an unsigned integer (ADR-024). The type is a name, so `u8 Mode[3]` is a parse
error, as it was. The name must denote a cnx enum the file can see, declared in
it or in a file it includes, and is resolved as every type name is (ADR-016,
ADR-057). A name that denotes nothing is E0426, and a register type is
ADR-072's E0936, as wherever a type is written. One that denotes a struct, a
bitmap or a type a C or C++ header declares, a C enum included, is E0950.

A C or C++ header enum is rejected for now. Rules 3 to 5 need the enum's values,
and cnx does not read a header enum's values, so the field's width, its gaps and
its clamp could not be checked. A register description that svd2cnx converts
declares cnx enums, so a register's fields do not need a header enum. ADR-017
rejects a header name in an enum member's value for the same reason. Accepting a
header enum later breaks no program.

1. **Write.** A field takes a value of its enum, and the write is the masked
   write the same integer gets. With `GpioModePair pair`,
   `pair.MODE1 <- GpioMode.Output` and `pair.MODE1 <- 1` on an untyped twin of
   the field emit the same C.
2. **Wrong value.** Any other value is ADR-017's E0428, as for an enum
   variable: an integer, a literal included, or a member of another enum. A
   write to a bit or a bit range of the field (`pair.MODE1[0] <- true`,
   `pair.MODE1[0, 2] <- 3`) puts an integer into the enum, so it is E0428
   too. A constant flowing into the whole bitmap is judged field by field: on
   a `bitmap16 KeyRegister { IwdgKey KEY[16] }` member, `IWDG.KR <- 0x1234` is
   E0428, because 0x1234 is no `IwdgKey`, and `IWDG.KR <- 0xAAAA` is accepted.
   It is one judgment of a value flowing into a type, the one ADR-017's E0428
   makes of an enum, so it holds wherever a value lands: an assignment, a call
   argument, a `return`, a struct literal's field, each arm of a ternary and
   each element of a list. An integer header macro is the integer it expands
   to (ADR-024), folded as E0868 folds it. A declaration's initializer is
   judged the same way, a struct literal's field inside one included.

   With `enum Mode { Idle, Run, Fault }` and
   `bitmap8 Control { Mode MODE[2], COUNT[6] }`, a value known only at run
   time written to the whole bitmap follows the clamp rules: each enum-typed
   field is clamped into its enum, from its lowest member to its highest,
   and every other bit is kept. `c <- raw` stores Fault in MODE where `raw`'s
   low two bits are 3, and `raw`'s COUNT bits as written.

   Addition and subtraction on the whole bitmap are per field
   ([Usage](#usage)): each enum-typed field takes its own bits of the operand,
   and its own result is clamped into its enum, so `c +<- 1` with MODE at
   Fault leaves MODE at Fault and carries nothing into COUNT. `c <- c + 1` is
   the same operation. The result of a bitwise operator is clamped the same
   way, field by field. A constant operand is
   judged by each enum-typed field's own bits of it. A step by `+` or `-`
   takes ADR-044's rule for a literal operand that does not fit the target,
   and what an enum-typed field holds is its enum's values from the lowest
   to the highest. So the step is E0428 when the field's bits of it are not
   below that count, since it saturates from every member: `c +<- 3`,
   `c -<- 3` and `c <- c + 3` are E0428, and `c +<- 2` and `c +<- 0x04`,
   whose MODE bits are 0, are accepted. A constant operand of `|` or `^` is
   judged as a value: `c |<- 0x03` is E0428, because MODE would take 3.
   `c &<- 0x01` is accepted, since `&` sets no bit.

   An enum with a gap between its lowest and highest members has no clamp
   that lands on a member. So a value known only at run time written to a
   whole bitmap with a field typed by such an enum, and a compound operator
   on one, is E0428, as reading the field is E0952 (rule 4).

3. **Width.** The enum's highest value must fit the field's width. `GpioMode`'s
   highest value is 3, which fits `[2]`; a fifth member makes it 4, and the
   bitmap declaration is E0951 at that field. So every value written fits, and
   no write of an enum-typed field is E0881 or E0869.
4. **No gaps where the field is read.** A read of the field is E0952 when its
   enum has a gap between its lowest and highest members, an enum with
   values 0, 1, 2, 3, 5, 6, 7 or 1 and 3. An enum whose values start at 1
   and run on with no gap, `{ Low <- 1, Medium, High }`, has none. A value the hardware may
   return that the enum does not mean is named `Reserved<N>`, the way unused
   bits are named `Reserved`. The bitmap declaration itself is not an
   error: a field that is only written may use an enum with gaps, because
   nothing reads it back. A field of a `wo` register member is such a field,
   since reading it is E0870 (ADR-004). A write of the field takes only a named
   value, and so does a constant written to the whole bitmap (rule 2).
5. **Clamped read.** A field may hold a value its enum has no member for. A
   read is clamped into the enum, from its lowest member to its highest: a
   field `[2]` typed by an enum whose values are 0 and 1 reads `0b10` and
   `0b11` back as `0b01`, and one typed by `{ Low <- 1, Medium, High }` reads
   `0b00` back as Low. A read of a field its enum fills exactly from 0 takes
   the same path, and the clamp never changes its bits.
6. **Read type.** A read gives the enum. `GpioMode m <- pair.MODE1;` is
   accepted, and `u8 n <- pair.MODE1;` is ADR-024's E0945, as any enum assigned
   to an integer is. `(u8)pair.MODE1` is the conversion, as for an enum variable.
7. **Default.** A bitmap declared without an initializer holds each enum-typed
   field at its enum's zero enumerator
   ([ADR-017](adr-017-enums.md#default-value)), and any other field at 0. With
   `bitmap8 Task { Priority PRIORITY[2], COUNT[6] }` and
   `enum Priority { Low <- 1, Medium, High }`, `Task t;` holds Low in
   PRIORITY, the whole value 0x01, wherever `t` is declared.

A one-bit field takes a type too, `Polarity POL`, and then holds the enum, not
a bool. A typed field's `.type_bit_length` is its declared width, not its
enum's (ADR-058): with `enum Mode { M0, M1, M2, M3 }` and `Mode P[3]`,
`s.P.type_bit_length` is 3, and `Mode`'s own is 2. A field has no memory of
its own, so `s.P.memory_byte_length` is E0867, as on any field. A length
reads none of the field's bits, so a length of a field whose enum has a gap is
no E0952, and neither is a subscript of it measured by its type or memory
(`s.P[0, 2].type_bit_length`); one measured by its value reads the bits at run
time, so it is a read. A subscript of a typed field is measured against the field's own
width, as an integer field's is, so `s.MODE[0]` on a `[2]` field is no E0856.
A read of a bit or a bit range of the field takes it out of the clamped value
the field reads as, and a read of a gapped field's bit is E0952. A write of
one is E0428 (rule 2). A typed field reads as its enum, so a compound operator on
it (`s.MODE +<- 1`) applies an operator to an enum, which is
[ADR-017](adr-017-enums.md#type-safety-rules)'s E0925, and a
zero written to a typed field of a write-1 register member (`wo`, `w1c`,
`w1s`) is E0872 (ADR-072 Part 2): the field's value is the enum member's.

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

#### Generated C

A bitmap is still its backing integer: a typed field changes no declaration,
in the `.h` or the `.hpp`. A write emits the integer write. Every read passes
the field's bits through one helper, which clamps them into the enum, from its
lowest value to its highest, and converts what it returns to the enum. A read of a bit or a bit range
of the field takes it out of what the helper returns, without the conversion,
so the shift's operand is unsigned, not the enum (MISRA C:2012 Rule 10.1).
The helper takes the bits as
its parameter, so they are read once, since the field of a register member is a
`volatile` access a conditional would make twice. A field its enum fills takes
the same path; its clamp changes nothing, and a compiler folds it away (at
`-O2` for Cortex-M7, the read is a load and an `and`, with no compare):

```c
// pair.MODE1 <- GpioMode.Output;  (and pair.MODE1 <- 1 on an untyped field)
pair = (uint8_t)((pair & ~(0x3U << 2)) | (1U << 2));

// pair.MODE0 <- mode;  -- a value known only at run time: an enum is no
// operand of `&` (MISRA C:2012 Rule 10.1), so it is converted first
pair = (uint8_t)((pair & ~(0x3U << 0)) | (((uint32_t)mode & 0x3U) << 0));

/* ADR-034: each read of a bitmap field typed by an enum passes the field's
   bits through here, read once, as the parameter. A field holding a value below the
   enum's lowest value reads back as `lowest`, one above its highest as `highest`.
   MISRA C:2012 Rule 10.5 deviation: the result is converted to the enum where the
   field's value is read. The enum has a member for every value from `lowest` to
   `highest` (E0952), so every value this returns is a member of the enum.
   A bit or bit range of the field is taken from the result itself, unconverted, since
   an enum operand of a shift breaks MISRA C:2012 Rule 10.1. */
static inline uint32_t cnx_clamp_enum(uint32_t bits, uint32_t lowest, uint32_t highest) {
    uint32_t clamped = bits;
    if (bits < lowest) {
        clamped = lowest;
    } else if (bits > highest) {
        clamped = highest;
    } else {
        /* the field holds a member */
    }
    return clamped;
}

// GpioMode m <- pair.MODE1;  -- GpioMode fills [2]: the clamp changes nothing
const GpioMode m = (GpioMode)cnx_clamp_enum((((uint32_t)pair >> 2) & 0x3U), 0U, 3U);

// Polarity p <- flags.POL2;  -- Polarity { Low, High } in a [2] field
const Polarity p = (Polarity)cnx_clamp_enum((((uint32_t)flags >> 2) & 0x3U), 0U, 1U);

// Priority q <- task.PRIORITY;  -- Priority { Low <- 1, Medium, High } in [2]
const Priority q = (Priority)cnx_clamp_enum((((uint32_t)task >> 0) & 0x3U), 1U, 3U);

// bool high <- flags.POL2[1];  -- a bit of the clamped value, never the enum
const bool high = ((((cnx_clamp_enum((((uint32_t)flags >> 2) & 0x3U), 0U, 1U) >> 1U) & 0x1U)) != 0U);
```

One helper serves every enum: it is emitted once, in the `.c` or `.cpp` of a
file that reads a typed field, and works in `uint32_t` rather than the enum,
so it needs no enum declared above it.

A value known only at run time written to the whole bitmap passes through a
second helper, once for each enum-typed field that can hold a non-member. The
innermost call takes the value, so the value is evaluated once. The helper
works in the bitmap's backing type, one helper for each type, so no composite
value is widened (MISRA C:2012 Rules 10.6 and 10.8) and the result needs no
conversion back. The result of a bitwise compound operator is converted to the
backing type and passes through it the same way, inside the read-modify-write
loop of an `atomic` bitmap (ADR-049). Addition and subtraction clamp each
enum-typed field's own result, per field ([Usage](#usage)). A field its enum
fills from 0 is never clamped, and a bitmap with no other enum-typed field is
written as is:

```c
// c <- raw;  -- Mode's values, 0 to 2, in a [2] field at bit 0
c = cnx_clamp_enum_field_u8(raw, 0x3U, 0x0U, 0x2U);

// c |<- raw;  -- the result converted back to the backing type, then clamped
c = cnx_clamp_enum_field_u8((uint8_t)(c | raw), 0x3U, 0x0U, 0x2U);

/* ADR-034: a value known only at run time written to a whole bitmap passes
   through here once for each field typed by an enum it can hold a non-member of. */
static inline uint8_t cnx_clamp_enum_field_u8(uint8_t value, uint8_t mask, uint8_t lowest, uint8_t highest) {
    const uint8_t bits = value & mask;
    const uint8_t kept = value & (uint8_t)~mask;
    uint8_t clamped = value;
    if (bits < lowest) {
        clamped = (uint8_t)(kept | lowest);
    } else if (bits > highest) {
        clamped = (uint8_t)(kept | highest);
    } else {
        /* the field holds a member */
    }
    return clamped;
}
```

The read's shape is MISRA C:2012's:

- **Rule 10.8.** The bitmap is widened to `uint32_t` before it is shifted and
  masked, so no composite expression is cast to a wider type. The conversion
  to the enum takes the helper's call as its operand, so no composite
  expression is cast to another essential type category either.
- **Rule 10.1.** A bit or a bit range of the field is shifted and masked out
  of the helper's `uint32_t` result, not out of the enum, so no shift has an
  essentially enum operand.
- **Rule 10.5 (advisory), a deviation.** Where the field's value is read, the
  helper's `uint32_t` result is converted to the enum, a cast the rule calls
  inappropriate. It is how a
  register's bits become the enum the program reads, and it is safe. The
  enum has a member for every value from its lowest to its highest, which
  E0952 requires of every field that is read, and the helper returns a value
  in that range, so the result is always a member of the enum. The helper's
  generated comment records the deviation, and
  [MISRA compliance](../misra-compliance.md) lists it at Rule 10.5.

C++ spells each conversion to the enum, and the widening of the bitmap the
helper reads, `static_cast<…>(…)`, as it spells its other casts. A write's conversion of an
enum value to `uint32_t` is written `(uint32_t)` in both, as the masked write's
other widening casts are.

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

| Code  | Reported when                                                                                                             | Asserted by                                                                                                                                                                                                                                                                                   |
| ----- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E0857 | A compound operator such as `+<-` writes a bitmap field with no enum type (an enum-typed field is E0925) or a C bit-field | `tests/compound-assign/bitmap-field-compound.test.cnx`, `tests/adr-034/header-bit-field-compound-error.test.cnx`, `tests/adr-034/bitmap-compound-same-file-error.test.cnx`, `tests/adr-034/bitmap-compound-imported-transitive-error.test.cnx`                                                |
| E0881 | A value written to a bitmap field does not fit the field's declared width                                                 | `tests/adr-034/bitmap-error-overflow.test.cnx`, `tests/adr-034/header-bit-field-overflow-error.test.cnx`, `tests/adr-034/bitmap-codes-same-file-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-direct-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-transitive-error.test.cnx` |
| E0882 | A member access names something the bitmap does not declare                                                               | `tests/adr-034/bitmap-unknown-field-error.test.cnx`, `tests/adr-034/bitmap-codes-same-file-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-direct-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-transitive-error.test.cnx`                                                      |
| E0883 | A bitmap is addressed by bit index rather than by named field                                                             | `tests/adr-034/bitmap-bracket-indexing-error.test.cnx`, `tests/adr-034/bitmap-codes-same-file-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-direct-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-transitive-error.test.cnx`                                                   |
| E0893 | A bitmap's field widths do not add up to its size, at the bitmap                                                          | `tests/bitmap/bitmap-error-bits.test.cnx`, `tests/bugs/issue-1531-declaration-rejections/cross-file-bitmap.test.cnx`                                                                                                                                                                          |
| E0921 | A field is read or written on a bitmap array that names no whole element (#2186)                                          | `tests/bugs/issue-2186-bitmap-array-field/bitmap-array-field.test.cnx`, `tests/adr-034/bitmap-codes-same-file-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-direct-error.test.cnx`, `tests/adr-034/bitmap-codes-imported-transitive-error.test.cnx`                                   |
| E0944 | A C bit-field whose type says neither signed nor unsigned is read or written                                              | `tests/adr-034/header-bit-field-sign-error.test.cnx`                                                                                                                                                                                                                                          |
| E0946 | A C bit-field whose width cnx cannot read is read or written (#2494)                                                      | `tests/adr-034/header-bit-field-width-unread-error.test.cnx`                                                                                                                                                                                                                                  |
| E0950 | A bitmap field's type names a type that is not a cnx enum                                                                 | `tests/adr-034/enum-typed-fields/enum-field-not-enum-error.test.cnx`                                                                                                                                                                                                                          |
| E0951 | A bitmap field's enum has a value too wide for the field, at the field                                                    | `tests/adr-034/enum-typed-fields/enum-field-too-wide-error.test.cnx`                                                                                                                                                                                                                          |
| E0952 | A field whose enum has a gap between its lowest and highest values is read                                                | `tests/adr-034/enum-typed-fields/enum-field-gap-read-error.test.cnx`                                                                                                                                                                                                                          |

An enum-typed field reuses three codes rather than adding them: a value
that is not of the field's enum is ADR-017's E0428
(`tests/adr-034/enum-typed-fields/enum-field-wrong-value-error.test.cnx`,
`tests/adr-034/enum-typed-fields/enum-field-bit-write-error.test.cnx`,
`tests/adr-034/enum-typed-fields/enum-field-whole-write-error.test.cnx`,
`tests/adr-034/enum-typed-fields/enum-field-flow-error.test.cnx`,
`tests/adr-034/enum-typed-fields/enum-field-compound-error.test.cnx`,
`tests/adr-034/enum-typed-fields/enum-field-gap-whole-write-error.test.cnx`), and the field's enum
assigned to an integer is ADR-024's E0945
(`tests/adr-034/enum-typed-fields/enum-field-read-integer-error.test.cnx`), and a compound
operator on the field is ADR-017's E0925
(`tests/adr-034/enum-typed-fields/enum-field-compound-on-field-error.test.cnx`). Each is the rule an
enum variable already takes, so a typed field is one more place it applies, not
a new rule.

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

<!-- MATRIX-SEVERITY code: E0952 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | error    |
| global variable    | same file               | off      |
| scope member       | same file               | off      |
| for header         | same file               | warn     |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | warn     |
| global variable    | imported direct         | off      |
| scope member       | imported direct         | off      |
| for header         | imported direct         | warn     |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | warn     |
| global variable    | imported transitive     | off      |
| scope member       | imported transitive     | off      |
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

off: a field read in a file-scope or scope variable's initializer is E0909, since an initializer is fixed at compile time and a field's bits are not (`u8 g <- p.MODE1;`). The imported cells measure to the enum, which an included file may declare; every context reads the same fact about it, so the `warn` cells are the same decision as the `error` ones.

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
