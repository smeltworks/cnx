# ADR-072: Safe Hardware Abstraction Primitives

> **Formerly ADR-111.** Renumbered 2026-11-18 into the `0xx` band — its target release moved
> from v2 to v1. See [`README.md`](README.md) for the numbering rule and the full mapping
> table.

**Status:** WIP — Accepted design, implementation in progress (Part 1 register types and instances landed in #2461, register parameters in #2467; Parts 2–4 to follow)
**Date:** 2026-02-20 (revised 2026-07-04: simplified register syntax; added Parts 4–5. 2026-11-19: Part 5, scaled fields, moved to ADR-073; contradictions settled in rulings 1–10 on #2449; Accepted)
**Decision Makers:** Language Design Team
**Supersedes:** ADR-004 (Register Bindings — takes effect when Part 1 is implemented; this ADR removes the `register Name @ address { }` form ADR-004 defines)
**Amends:** ADR-016 (`### Scoped Registers` — takes effect when Part 1 is implemented; that section's `@ address` examples go with it)
**Related ADRs:** ADR-034 (Bitmap Types), ADR-033 (Packed Structs — Rejected; Part 4 is the safe alternative), ADR-073 (Scaled Fields — formerly Part 5), ADR-074 (Byte-Order Reversal)

> **Part 1 is implemented.** Register types, fixed-address instances,
> compile-time addresses and reserved member names compile (#2461), and the
> `@ address` form is gone. A register parameter is bound to an instance at
> each call; offset groups and the overlap rule (E0938) hold for every
> register, and the alignment rule (E0939) for every register that maps
> hardware. A register type in any position but a
> one-address instance or a parameter (E0936) is rejected until Part 4 lands.
> Parts 2–4 are not implemented.

## Context

cnx's register and bitmap primitives (ADR-004, ADR-034) provide the foundation for type-safe hardware access. However, several gaps prevent achieving **100% statically typed, memory-safe hardware access**:

1. **No parameterized register blocks** — MCUs have multiple instances of identical peripherals (9 GPIO ports, 8 UARTs, etc.). Currently requires copy-pasting definitions.

2. **Incomplete w1c/w1s enforcement** — The compiler prevents reads from write-only registers but doesn't prevent read-modify-write (RMW) patterns that violate w1c semantics.

3. **No SVD import tooling** — Every Cortex-M chip has an SVD file describing its peripherals. Manual transcription is error-prone and tedious.

4. **Missing safety guarantees** — No compile-time enforcement of peripheral initialization order, clock gating, or pin multiplexing conflicts.

### The Goal

Enable writing MCU libraries where **invalid hardware access is a compile error**, not a runtime bug:

```cnx
// Ideal: compiler prevents all these mistakes
GPIO1.ISR <- GPIO1.ISR; // ERROR: RMW on w1c register
UART1.send("hello"); // ERROR: UART1 clock not enabled
GPIO1.Pin13 <- output; // ERROR: Pin13 muxed to SPI
DMA.transfer(src, dst, 1000); // ERROR: DMA not initialized
```

---

## Part 1: Parameterized Register Blocks

### Problem

The i.MX RT1062 (Teensy 4.x) has 9 GPIO ports with identical register layouts at different base addresses. Current syntax requires 9 separate definitions:

```cnx
// Current: repetitive and error-prone
register GPIO1 @ 0x401B8000 {
    DR: GpioDirection rw @ 0x00,
    GDIR: GpioDirection rw @ 0x04,
    PSR: GpioDirection ro @ 0x08,
    // ... 10 more fields
}

register GPIO2 @ 0x401BC000 {
    // ... exact same fields repeated
}

// ... 7 more times
```

### Research: How Other Languages Solve This

#### Rust (svd2rust)

Uses generics with marker types:

```rust
pub struct GPIO<const BASE: u32> {
    dr: Reg<DR_SPEC>,
    gdir: Reg<GDIR_SPEC>,
}

const GPIO1: GPIO<0x401B8000> = GPIO::new();
const GPIO2: GPIO<0x401BC000> = GPIO::new();
```

#### Zig

Uses comptime parameters:

```zig
fn GPIO(comptime base: u32) type {
    return struct {
        const DR = @intToPtr(*volatile u32, base + 0x00);
        const GDIR = @intToPtr(*volatile u32, base + 0x04);
    };
}

const GPIO1 = GPIO(0x401B8000);
```

#### C (CMSIS)

Uses macros and base address offsets:

```c
#define GPIO_DR_OFFSET   0x00
#define GPIO_GDIR_OFFSET 0x04

#define GPIO1_BASE 0x401B8000
#define GPIO1_DR   (*(volatile uint32_t*)(GPIO1_BASE + GPIO_DR_OFFSET))
```

### Decision Drivers

1. **Minimize repetition** — Define peripheral layout once, instantiate many times
2. **Type safety** — Each instance should be a distinct type (GPIO1 ≠ GPIO2)
3. **Type safety** — The register is the type and each instantiation is an instance of it with its own address: `GPIO1` and `GPIO2` are distinct instances of one type `GpioPort`, and passing a `UartPort` instance where a `GpioPort` is expected is a type error (ruling 1 on #2449)
4. **MISRA compliance** — Generated C must pass static analysis
5. **SVD compatibility** — Syntax should map cleanly from SVD peripheral definitions

### Recommendation: Parameterized Register Blocks

Parameterized registers follow cnx's function-like patterns and are straightforward to implement — the base address is just a compile-time constant parameter.

### Specification: Parameterized Registers

#### Grammar (Breaking Change)

The base address is **not** a parameter. A register defines its fields at plain byte
offsets from an implicit base; the base is supplied at instantiation. A field is
`byteOffset access type name`. Both the old
`register Name @ address { }` form and an explicit `(u32 baseAddress)` parameter are
removed — the base ceremony was pure boilerplate the transpiler can supply.

```antlr
registerDefinition
    : 'register' IDENTIFIER '{' registerEntry (',' registerEntry)* ','? '}'
    ;

registerEntry
    : byteOffset access type memberName                          // one member
    | byteOffset '{' groupMember (',' groupMember)* ','? '}'     // members sharing an offset
    ;

groupMember
    : access type memberName
    ;

memberName
    : IDENTIFIER | keyword   // any reserved word may name a member (ruling 2 on #2449)
    ;

registerInstantiation
    : type IDENTIFIER ( '(' address ')' )? ';'   // address -> MMIO; omitted -> data register (Part 4)
    ;

byteOffset : constantExpression ;
address    : constantExpression ;
```

A field offset and an instance address are compile-time constant expressions: literals,
named constants and arithmetic on them (ruling 5 on #2449). The compiler evaluates each one
and emits the value as a plain number, so no address is computed at runtime. An expression
the compiler cannot evaluate is an error, as is an address that does not fit the target's
pointer width.

```cnx
u32 GPIO_BASE <- 0x401B8000;

GpioPort GPIO1(GPIO_BASE); // 0x401B8000
GpioPort GPIO2(GPIO_BASE + 0x4000); // 0x401BC000
```

Single-instance peripherals simply have one instantiation:

```cnx
// Single-instance peripheral (e.g., system control block)
register SystemControl {
    0x00 ro u32 CPUID,
    0x04 rw u32 ICSR,
}

SystemControl SCB(0xE000ED00); // Only one instance
```

#### Syntax

```cnx
// Register definition — plain byte offsets, no base ceremony
register GpioPort {
    0x00 rw GpioDirection DR,
    0x04 rw GpioDirection GDIR,
    0x08 ro GpioDirection PSR,
    0x0C rw u32 ICR1,
    0x10 rw u32 ICR2,
    0x14 rw GpioDirection IMR,
    0x18 w1c GpioDirection ISR,
    0x1C rw u32 EDGE,
    0x84 wo GpioDirection DR_SET,
    0x88 wo GpioDirection DR_CLR,
    0x8C wo GpioDirection DR_TOG,
}

// Instantiate at specific addresses
GpioPort GPIO1(0x401B8000);
GpioPort GPIO2(0x401BC000);
GpioPort GPIO3(0x401C0000);
GpioPort GPIO4(0x401C4000);
GpioPort GPIO5(0x400C0000);
GpioPort GPIO6(0x42000000);
GpioPort GPIO7(0x42004000);
GpioPort GPIO8(0x42008000);
GpioPort GPIO9(0x4200C000);
```

A member may be named with any reserved word, so the datasheet's `ISR` is used as
written. A member is declared only in member position and reached only after a `.`,
so `GPIO1.ISR` cannot be read as the `ISR` type (ADR-040). The same rule covers bitmap
fields and struct fields: a keyword restricts naming only where it would make the
program ambiguous (ruling 2 on #2449, #2029). Names that are C keywords are a separate
question (#2222).

#### Layout Rules

A register's members match the hardware's map exactly, so the compiler rejects a layout
that cannot be one.

**Members that share an offset are written as one group.** Some hardware reaches more
than one register through one address. A 16550 UART reads received data, writes data
to send and, while a control bit is set, reads and writes the baud divisor, all at
`0x00`:

```cnx
register Uart {
    0x00 {
        ro u8 RBR,
        wo u8 THR,
        rw u8 DLL,
    },
    0x05 ro u8 LSR,
}
```

Every member of a group starts at the group's offset, and each keeps its own access
mode, so reading `THR` is still an error. Any other overlap is a compile error: two
separate members at one offset (the copy-pasted offset is the common register-map typo),
or a member that starts inside another. A gap needs no declaration; the offsets show it.

**A member is aligned to its size.** A member's offset is a multiple of its size: a
`u16` on 2, a `u32` on 4, a `u64` on 8, and a group's offset suits every member in it.
Cortex-M faults on an unaligned access to device memory, so an unaligned member is a
runtime fault the compiler can rule out. A 32-bit value that a datasheet places at
`0x02` is declared as the two halves the hardware can reach:

```cnx
register Odd {
    0x00 rw u8 CTRL,
    0x02 rw u16 DATA_LO,
    0x04 rw u16 DATA_HI,
}
```

Alignment is a rule for a register that maps hardware: a type with a fixed-address
instance, or one a parameter takes (ruling 13 on #2449). A declaration alone may place a
`u16` at an odd offset, as Part 4's J1939 frame does; Part 4 decides how such a field in
normal memory is read.

**A member is as wide as its type is on the target.** An enum member is as wide as the
target's C compiler makes the enum (ruling 14). With short enums, a fact each target
records and the toolchain probe checks, that is the narrowest of 8, 16 or 32 bits that
holds every enumerator; otherwise it is the target's C `int`. The same register map can
therefore be legal on one target and break the overlap (E0938) or alignment (E0939) rule on another:

```cnx
enum Mode { IDLE, RUN }

register Blk {
    0x00 rw Mode MODE,   // cortex-m7 (short enums): 1 byte
    0x01 rw u8 FLAG,     // legal on cortex-m7; E0938 on atmega328p, a 2-byte int
}
```

#### Transpilation

```cnx
register GpioPort {
    0x00 rw u32 DR,
    0x04 rw u32 GDIR,
}

GpioPort GPIO1(0x401B8000);
GpioPort GPIO2(0x401BC000);
```

Transpiles to:

```c
// Each instance gets its own macro set with computed addresses
#define GPIO1__DR   (*(volatile uint32_t*)(0x401B8000U))
#define GPIO1__GDIR (*(volatile uint32_t*)(0x401B8004U))

#define GPIO2__DR   (*(volatile uint32_t*)(0x401BC000U))
#define GPIO2__GDIR (*(volatile uint32_t*)(0x401BC004U))
```

#### Implementation Notes

This is straightforward to implement:

1. **Parser**: `registerDeclaration` takes no parameter list; a field is `offset access type name`
2. **Symbol Collection**: Store the register's fields (offset, access, type) with the definition
3. **Instantiation**: When processing `GpioPort GPIO1(0x401B8000)`:
   - Look up `GpioPort` definition
   - Add the instance address `0x401B8000` to each field's byte offset
   - Evaluate constant expressions at compile time
   - Generate macros with resolved addresses

The key insight: **every instance address and member offset is a compile-time constant**, folded during transpilation.

#### Type Identity and Generic Peripheral Code

Register instances can be used in two ways:

**Specific instance** — when you need a particular peripheral:

```cnx
void debugGpio1() {
    GPIO1.DR[13] <- true; // Only works with GPIO1
}
```

**Any instance of a template** — when you want generic code:

```cnx
void setPin(GpioPort port, u8 pin) {
    port.DR[pin] <- true;
}

void clearPin(GpioPort port, u8 pin) {
    port.DR[pin] <- false;
}

setPin(GPIO1, 13); // OK — GPIO1 is a GpioPort
setPin(GPIO2, 0); // OK — GPIO2 is a GpioPort
setPin(UART1, 0); // ERROR: UART1 is not a GpioPort
```

#### Register Parameters

A register parameter is resolved at compile time. Each call names an instance, never
a runtime value, so the compiler knows which instance every call reaches. This ADR
defines that cnx rule only; the C a register parameter compiles to is the
transpiler's choice (ruling 11 on #2449).

```cnx
setPin(GPIO1, 13); // port.DR is GPIO1's DR
setPin(GPIO2, 0); // port.DR is GPIO2's DR
```

This enables reusable HAL code without duplicating source code per instance.

A register parameter is never `mut` (ruling 12, E0943). A member's own access mode
(`rw`, `ro`, `wo`, `w1c`, `w0c`, `w1s`) decides whether it can be written, through a parameter
as through a fixed instance:

```cnx
void drive(GpioPort port) { port.DR <- 0xFF; } // DR is rw: written without mut
void bad(mut GpioPort port) { }                // E0943: mut does not apply to a register
```

The C a register parameter compiles to is the transpiler's, with two consequences a
user sees. A member named with a C or C++ keyword (`default`, `this`) keeps its cnx
name, and its field in the generated C layout is spelled `cnx__default` (ruling 15;
ADR-063 reserves `cnx__`). The layout's offsets and widths are checked by C11
`_Static_assert` (C++11 `static_assert`), so a file with a register parameter requires
C11, as float bit indexing already does (ruling 16).

#### Compile-Time-Only Constraint

Register template types (`GpioPort`) are **compile-time-only identifiers**, not runtime values. They cannot be assigned to variables or stored in data structures:

```cnx
GpioPort activePort <- GPIO1; // ERROR: register types are not assignable
activePort <- GPIO2; // ERROR: cannot reassign register type
setPin(activePort, 13); // ERROR: activePort is not an instance

GpioPort[2] ports <- [GPIO1, GPIO2]; // ERROR: cannot store registers in arrays
```

The same holds for a function with a register parameter. Its register is bound to an
instance at each call, so it can be called but never used as a callback (ADR-029): not
passed, stored or named as a callback type (E0941).

```cnx
struct Hal {
    setPin handler; // ERROR: setPin takes a register parameter
}
```

This is intentional — a register is bound at compile time, so cnx has no register value chosen at runtime. If you need dynamic port selection, use explicit branching:

```cnx
void setPinOnPort(u8 portNum, u8 pin) {
    switch (portNum) {
        case 1 {
            setPin(GPIO1, pin);
        }
        case 2 {
            setPin(GPIO2, pin);
        }
        // ...
    }
}
```

Each branch passes a fixed instance, so every register parameter is still bound at compile time.

---

## Part 2: w1c/wo/w1s Codegen Fix

### Problem

Current implementation generates read-modify-write for bit-field assignments, which is incorrect for w1c registers:

```cnx
INT.STATUS[3] <- true;
// Read-modify-write: INT__STATUS = (INT__STATUS & ~mask) | value;  // BUG!
// Direct write:      INT__STATUS = (1 << 3);
```

### Fix

Bit-field and bitmap-field writes to w1c/wo/w1s registers must generate **direct writes**, not RMW.

#### Correct Codegen for w1c

| cnx                        | Generated C               |
| -------------------------- | ------------------------- |
| `INT.STATUS <- 0x0F`       | `INT__STATUS = 0x0F;`     |
| `INT.STATUS[3] <- true`    | `INT__STATUS = (1 << 3);` |
| `INT.STATUS.Pin3 <- true`  | `INT__STATUS = (1 << 3);` |
| `DMA.ERR.Chan0Err <- 0xF`  | `DMA__ERR = (0xF << 0);`  |
| `INT.STATUS[3] <- false`   | **Compiler error**        |
| `INT.STATUS.Pin3 <- false` | **Compiler error**        |
| `DMA.ERR.Chan0Err <- 0`    | **Compiler error**        |

Writing `false` or `0` to a w1c field is an error — it has no effect (w1c bits are cleared by writing `1`, not `0`).

Multi-bit w1c fields (rare but they exist — some DMA error status registers) work the same way: the value is shifted to the field position and written directly.

#### Width Safety for Multi-Bit Fields

Assigning a wider type to a narrower bitmap field requires explicit bit extraction — no implicit truncation:

```cnx
bitmap32 DmaErrors {
    Chan0Err[4], // 4 bits wide
    Chan1Err[4],
    Reserved[24]
}

u8 error <- 0xFF;

DMA.ERR.Chan0Err <- error; // ERROR: u8 (8 bits) doesn't fit in 4-bit field
DMA.ERR.Chan0Err <- error[0, 4]; // OK: explicitly extract 4 bits
DMA.ERR.Chan0Err <- 0xF; // OK: literal fits in 4 bits
DMA.ERR.Chan0Err <- 0x1F; // ERROR: literal exceeds 4 bits
```

This follows cnx's philosophy of explicit bit extraction (`value[start, width]`) rather than C's implicit truncating casts.

The rule is ADR-024's narrowing rule, E0869, judged against the field's own bit width
rather than the `u8` that holds it, and it covers every bitmap field, in a register or not
(ruling 17 on #2449). A typed value is judged by its type, a constant included, as it is
for a variable: with `u8 FITS <- 7`, `field3 <- FITS` is E0869, and `7` or `FITS[0, 3]`
is the fix. For width, only an untyped value, a literal or a header macro, is judged by its
value, E0881. A field's bounds are a separate check, which
[ADR-034](adr-034-bit-fields.md#field-bounds-and-initializers) sets out.

#### Generated C

A `w1c` / `wo` / `w1s` bit assignment emits a **direct write**, never the
read-modify-write an `rw` field gets:

```cnx
STATUS.OVERFLOW <- true; // STATUS declared w1c
CTRL.ENABLE <- true; // CTRL declared rw
```

```c
STATUS = (1 << 3);
CTRL = (CTRL & ~(1 << 0)) | (1 << 0);
```

The distinction is not an optimization. Reading a `w1c` register to modify it
clears every bit that happens to be set, so the RMW form silently acknowledges
interrupts the program never handled -- which is the class of defect this ADR
exists to remove.

Assigning `false` to a `w1c` / `wo` / `w1s` bit is a **compile error**. In those
registers a zero write is defined to have no effect, so the statement cannot do
what it appears to do, and rejecting it is better than emitting a write the
hardware ignores.

#### `w0c`: Write-0-to-Clear

Many status registers clear a flag when software writes **0** to it and ignore a
written 1: every STM32 timer `SR`, WWDG `SR`, RNG `SR`, RTC `ISR` (CMSIS-SVD
`modifiedWriteValues = zeroToClear`; ST's manuals call it `rc_w0`). `w0c` is the
access mode for them, and it is the exact mirror of `w1c`: the bit value that acts
and the bit value the hardware ignores trade places, and nothing else changes.

```cnx
bitmap32 TimStatus {
    UIF,
    CC1IF,
    CC2IF,
    CC3IF,
    ERR[4],
    Reserved[24]
}

register Tim {
    0x10 w0c TimStatus SR,
}

Tim TIM2(0x40000000);
```

| cnx (`SR` declared `w0c`; `ERR` is bits 4-7) | Generated C                                                               |
| -------------------------------------------- | ------------------------------------------------------------------------- |
| `TIM2.SR <- 0xFFFFFFFE`                      | `TIM2__SR = 0xFFFFFFFE;`                                                  |
| `TIM2.SR.UIF <- false`                       | `TIM2__SR = ~(1 << 0);`                                                   |
| `TIM2.SR[3] <- false`                        | `TIM2__SR = ~(1 << 3);`                                                   |
| `TIM2.SR.ERR <- 0x5`                         | `TIM2__SR = ~(0xA << 4);` (`0x5` in the field, 1 in every other bit)      |
| reading `TIM2.SR.UIF`                        | a normal read                                                             |
| `TIM2.SR.UIF <- true`                        | **Compiler error**                                                        |
| `TIM2.SR[3] <- true` or `<- 2`               | **Compiler error** (one bit stores 1 for any nonzero value)               |
| `TIM2.SR.ERR <- 0xF`                         | **Compiler error** (every bit of the field is 1, which the field ignores) |
| `TIM2.SR.ERR <- ~0`                          | **Compiler error** (the field stores `0xF`, every bit 1)                  |

The rules, each the mirror of the `w1c` rule above:

- **A bit, bit-range or bitmap-field write is a direct store, never a
  read-modify-write.** The written bits take the value; a source narrower than
  the bits written is masked at its own width, so the bits it does not have are
  written 0. Every bit outside them is written as **1**, which the hardware
  ignores. A `w1c` direct write fills the same bits with 0 for the same reason.
- **The store is the whole member, every time.** Writing 1 to the bits outside
  the write is what leaves them alone, so a `w0c` member is never written through
  a narrower access, a byte-aligned bit range included.
- **A whole-member write is a plain store** of the value, as for `w1c`
  (`INT.STATUS <- 0x0F` above): each 0 in it clears that flag.
- **Writing a value that is 1 in every bit written is a compile error** —
  `true`, or any other nonzero value, to one bit (one bit stores C's truth of
  its value, so `2` stores 1), `0xF` or `~0` to a 4-bit field (an untyped `~0`
  takes the field's width, ADR-044). The bits the write stores are judged, not
  the value's spelling; over a width known only at run time they are judged
  across the member, so `TIM2.SR[0, w] <- ~0` is an error too. It has no
  effect, so the statement cannot do what it appears to do. This is the same
  rule, and the same diagnostic, as a zero written to a `w1c` bit: a bit write
  of the one value the member's hardware ignores. A value known only at run time is written as it
  is, as a runtime zero is to a `w1c` bit.
- **A read is a normal read.** A status register is read to see which flags
  are set, then written with 0s to clear them.
- **`w0c` is a reserved word**, as every access mode is, so a program cannot
  name a variable, parameter, function or scope `w0c`.

The read-modify-write an `rw` field gets is wrong here, and the reason is the
mirror of `w1c`'s. Reading `SR` and writing it back puts back the 0 the read
saw in every other flag. If `CC1IF` sets between the read and the write, the
write clears it, and the capture interrupt is lost. The generated C says so
beside each `w0c` bit write, naming this Part, because the expression is not
the one an `rw` field gets and an auditor must be able to tell why.

---

## Part 3: SVD Import Tool

### Problem

Every Cortex-M microcontroller ships with an SVD (System View Description) file that describes all peripherals, registers, fields, and access types. Manual transcription to cnx is:

- **Error-prone** — Typos in addresses, field widths, access types
- **Tedious** — Thousands of registers per chip
- **Maintenance burden** — SVD files get updated with errata

### Research: SVD Format

SVD is an XML format standardized by ARM (CMSIS-SVD). Example:

<!-- survives-rewrite: CMSIS-SVD, an ARM-standard part description read identically by any implementation -->

```xml
<peripheral>
  <name>GPIO1</name>
  <baseAddress>0x401B8000</baseAddress>
  <registers>
    <register>
      <name>DR</name>
      <addressOffset>0x00</addressOffset>
      <access>read-write</access>
      <fields>
        <field>
          <name>PIN0</name>
          <bitOffset>0</bitOffset>
          <bitWidth>1</bitWidth>
        </field>
        <!-- ... -->
      </fields>
    </register>
  </registers>
</peripheral>
```

### Specification: svd2cnx Tool

_Revised 2026-12-04 (#2589): the mapping is driven by fields, not registers. A register whose fields
behave differently becomes a read view plus write views (#2586). Named values become enums (#2583),
the importer reports SVD defects for upstream fixing, and generated names depend on the part
description alone._

#### Contract

The importer takes one SVD file and an output directory, and writes cnx register
definitions. It selects which peripherals to emit -- an SVD for a full part
describes hundreds, and a project uses a handful:

| Input                     | Effect                                                               |
| ------------------------- | -------------------------------------------------------------------- |
| an SVD file               | the source of record for the part                                    |
| an output directory       | where the generated definitions and the report are written           |
| a peripheral include list | emit only those peripherals, and the types they use                  |
| a peripheral exclude list | emit everything except those                                         |
| a split flag              | one file per register template, plus one file that includes them all |
| a target                  | the cnx target, when the SVD names no CPU or one with no cnx target  |

Generation is offline and its output is committed: the definitions are read by
every later build, so a part's register map must not depend on a tool being
present at build time.

The output is a function of the SVD alone:

- Rerunning on the same file gives byte-identical output, formatted by cnx's canonical
  formatter.
- A generated type's name never depends on the order of the SVD or on the include and
  exclude lists. Adding a peripheral to the selection renames nothing already emitted.
- Every emitted file names its SVD by file name, part name, version and content hash, so
  "which part description produced this" can be checked.

The importer transpiles its own output before it reports success. Output that does not
transpile is an importer defect, never the user's to fix.

#### Where fixes go

Vendor SVDs contain errors, which is why community-patched SVDs exist (for STM32 parts,
stm32-rs). The importer reads an SVD that is already patched. It does not apply patches,
and cnx keeps no patch collection of its own: a fix to a part description belongs where
every user of that part receives it, in Rust or cnx.

So the importer **reports** what it finds, in two kinds:

1. **SVD defects**: what the file gets wrong or leaves contradictory. Each comes with a
   fix in the community patch format, where the fix is expressible, ready to send
   upstream. Examples:
   - overlapping fields with no alternate register to explain them
   - a value list that cannot fit its field, or one value with two names
   - a sparse value list on a field too wide for it to describe
   - a field past its register's size
   - a field whose access contradicts its register's
   - a register whose every store writes all its bits (`wo`, `w1c`, `w1s` or `w0c`) and that
     has gaps: no store can leave bits the part does not define alone
     ([ADR-034](adr-034-bit-fields.md#field-bounds-and-initializers))
2. **Importer decisions**: what the output means beyond the SVD's literal text. Examples:
   - layout merges, value fills, read/write views, dropped value lists
   - name clashes resolved, and registers dropped as unrepresentable

A finding never fails the run. The developer's loop is:

1. Read the report.
2. Apply a defect's fix to a local checkout of the patch project and regenerate the
   patched SVD.
3. Rerun the importer to confirm.
4. Send the fix upstream.

#### Stages

The importer has five stages, whatever it is written in:

1. **Read** the SVD.
   - Apply CMSIS-SVD inheritance (device → peripheral → cluster → register → field) to
     `size`, `access`, `resetValue`, `modifiedWriteValues` and `readAction`.
   - Expand every `derivedFrom`.
   - Fetch no external entity, and bound entity expansion.
2. **Resolve** the **whole** part into the register model this ADR defines, whatever the
   selection. This is where the work is -- an SVD describes memory, and a cnx register
   declares intent, so the mapping is a decision rather than a transcription. It carries
   the part's own type definitions (field layouts and named values) through as bitmaps and
   enums. Every decision, and every report finding, is made here once.
3. **Emit** the selected peripherals and every type they use, from the resolved model.
4. **Verify** that the output transpiles.
5. **Report** the findings Resolve recorded.

Resolving before selecting is what makes names independent of the selection.

#### SVD to cnx Mapping

| SVD                                                                                | cnx                                                                                              |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `<peripheral>`                                                                     | A register template plus an instance                                                             |
| `<peripheral derivedFrom=…>`                                                       | Another instance of its base's template                                                          |
| peripherals identical but for `resetValue`, with no `derivedFrom`                  | One shared template (a report finding)                                                           |
| `<cluster>`, with or without `dim`                                                 | Its own template; each element an instance at its folded address, named `<PERIPHERAL>_<CLUSTER>` |
| `<register>` with `dim`                                                            | One member per element, `%s` substituted from `dimIndex` (or `0..dim-1`)                         |
| `<register>` with no fields                                                        | A `u8`/`u16`/`u32` member by `size`                                                              |
| `<alternateRegister>`                                                              | An offset group at that offset, each member keeping its own access                               |
| `<register>` with fields                                                           | A `bitmap8`/`16`/`32` of its `size`; gaps are `Reserved1`, `Reserved2`, … in bit order           |
| `<field>` with `dim`                                                               | One field per element                                                                            |
| `<enumeratedValues>`                                                               | An `enum` typing its field (below)                                                               |
| `<writeConstraint><range>` narrower than the field                                 | `clamp(min, max)` on the field ([ADR-034](adr-034-bit-fields.md#field-bounds-and-initializers))  |
| `modifiedWriteValues` toggle/set/clear kinds, any `readAction`, `writeOnce` access | Unrepresentable: the register is dropped and reported                                            |

**Access is decided from fields.** After inheritance, each field has a direction (`access`) and a
write behavior (`modifiedWriteValues`): none is plain, `oneToClear` is `w1c`, `oneToSet` is `w1s`,
`zeroToClear` is `w0c`. A field's access that contradicts its register's follows the field, and is
an SVD defect.

- **When every field agrees**, the register is one member. That means one write behavior, no
  read-only field beside a writable one, and no separate read and write value lists. The member's
  access is `rw`, `ro` or `wo` for plain fields, or `w1c`/`w1s`/`w0c`.
- **Otherwise the register becomes an offset group of views under its one vendor name:**
  - an `ro` read view holding every readable field
  - one write view per write behavior present (`wo` for plain, `w1c`, `w1s`, `w0c`), each holding
    only its own fields, every other bit a `Reserved` gap
  - a read uses the read view, and a field write goes to the view that holds the field
  - the write is composed from the group: plain fields keep their state through one read, and
    special bits get their no-effect value
  - so a read-only field can never be written, and a write never re-issues a command or loses a flag

**Named values.** Each `<enumeratedValues>` list becomes an `enum` typing its field. Value names are
copied unchanged.

- **Fill, where the field can be read.** On a field of at most 8 bits, every value the list does not
  name becomes `Reserved<N>`, N being the value. The enum then covers every pattern the hardware can
  return, so a read never clamps. A `Reserved<N>` value can be read and compared but not written.
- **Sparse wide fields.** A sparse list on a wider readable field does not describe the field's
  value space. It is an SVD defect, and the field stays an integer.
- **Write-only fields.** A field that is only written keeps its list unfilled.
- **Restating write lists.** A write list that only names a field's active value (`{1: …}` on `w1c`
  or `w1s`, `{0: …}` on `w0c`) restates its access. It is dropped, and the field is written as
  `true` or `false`.
- **No-effect values.** A field written by a direct store gets no value naming its no-effect
  encoding, which Part 2 already rejects.
- **`isDefault`.** A list with an `isDefault` entry fills its unnamed values with the default's
  name: the lowest gets the name itself, and the others get `<Default>_<N>`. They mean the default;
  they are not reserved.

#### Names

Vendor register, field and value names are copied unchanged -- a cnx reserved word may name a
register member or bitmap field (Part 1), so no rename table is needed (ruling 2 on #2449).

The importer names only the types it creates. A vendor name inside one is split on `_`, and each
part keeps its first letter and lowercases the rest (`TIMER_CONTROL` → `TimerControl`).

| Type              | Name                                                                                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| register template | `headerStructName`; else the `groupName` when its whole group shares one layout; else the lowest of the layout's peripheral names in natural order |
| cluster template  | `<Template><Cluster>`, without `%s`                                                                                                                |
| bitmap            | `<Template><Register>`; a register's views add `Read`, `Plain`, `Clear`, `Set` or `ClearOnZero`                                                    |
| enum              | `<Template><ListName>`, from the list's own name or the name of the list it derives from; with neither, `<Template><Register><Field>`              |

- A type shared by several registers or peripherals takes the lowest of their names in natural order.
- Two different types that would get one name are both disambiguated by adding their register, and
  each clash is reported. There are no ordinal suffixes, which SVD order would decide.

#### Output Structure

By default the importer writes one file. With the split flag:

<!-- survives-rewrite: a user's generated project tree -- the layout any implementation emits, not this repo's source -->

```
src/hal/stm32h725/
├── gpio.cnx           # Gpio template + every GPIO port instance, its bitmaps and enums
├── tim2.cnx           # Tim2 template + every TIM sharing its layout
├── dma.cnx            # Dma and DmaSt templates + DMA1/DMA2 and their stream instances
├── peripherals.cnx    # includes every file above
└── svd2cnx-report.md  # SVD defects and importer decisions
```

A type two templates share is written in the file of the template with the lowest name, and the
other file includes it.

#### Example

A register whose mark is on the register is the default for its fields, so `ISR`'s
`oneToClear` makes every field write-1-to-clear:

<!-- survives-rewrite: CMSIS-SVD, an ARM-standard part description read identically by any implementation -->

```xml
<peripheral>
  <name>GPIO1</name>
  <groupName>GPIO</groupName>
  <baseAddress>0x401B8000</baseAddress>
  <registers>
    <register>
      <name>DR</name>
      <addressOffset>0x0</addressOffset>
      <size>32</size>
      <access>read-write</access>
      <fields>
        <field><name>PIN0</name><bitOffset>0</bitOffset><bitWidth>1</bitWidth></field>
        <field><name>PIN1</name><bitOffset>1</bitOffset><bitWidth>1</bitWidth></field>
        <!-- ... PIN2-PIN31 ... -->
      </fields>
    </register>
    <register>
      <name>ISR</name>
      <addressOffset>0x18</addressOffset>
      <size>32</size>
      <access>read-write</access>
      <modifiedWriteValues>oneToClear</modifiedWriteValues>
      <fields>
        <field><name>PIN0</name><bitOffset>0</bitOffset><bitWidth>1</bitWidth></field>
        <!-- ... same fields ... -->
      </fields>
    </register>
  </registers>
</peripheral>

<peripheral derivedFrom="GPIO1">
  <name>GPIO2</name>
  <baseAddress>0x401BC000</baseAddress>
</peripheral>
```

Generated cnx:

```cnx
// Generated by svd2cnx from MIMXRT1062.svd (MIMXRT1062 1.0, sha256 …). Do not edit.

bitmap32 GpioDr {
    PIN0, PIN1, PIN2, PIN3, PIN4, PIN5, PIN6, PIN7,
    PIN8, PIN9, PIN10, PIN11, PIN12, PIN13, PIN14, PIN15,
    PIN16, PIN17, PIN18, PIN19, PIN20, PIN21, PIN22, PIN23,
    PIN24, PIN25, PIN26, PIN27, PIN28, PIN29, PIN30, PIN31
}

register Gpio {
    0x00 rw GpioDr DR,
    0x18 w1c GpioDr ISR,
}

Gpio GPIO1(0x401B8000);
Gpio GPIO2(0x401BC000);
```

`DR` and `ISR` have identical fields, so they share one bitmap, named for the lower of
`GpioDr` and `GpioIsr`. The field names are the vendor's. `ISR` is `w1c` because its fields
inherit the register's mark. Had a field been read-only, `ISR` would instead have been a read
view plus a `w1c` write view.

#### Identical Layouts

Two register definitions are two types, even when their layouts match exactly. A register
is a named type like a struct, so the compiler does not compare layouts (ruling 6 on #2449):

```cnx
register Watchdog {
    0x00 rw u32 CTRL,
    0x04 wo u32 KEY,
}

register Timer {
    0x00 rw u32 CTRL,
    0x04 wo u32 KEY,
}

Timer TMR1(0x40038000);

void kick(Watchdog w) {
    w.KEY <- 0xB480A602;
}

kick(TMR1); // ERROR: TMR1 is a Timer, not a Watchdog
```

Merging layout-identical peripherals into one template is svd2cnx's job (the mapping table above),
not a language rule.

---

## Part 4: Data Registers (registers in normal memory)

_Added 2026-07-04._

### Problem

Wire formats — a received CAN/J1939 frame, a network packet, an EEPROM record — are byte
buffers with typed fields at known offsets. That is exactly what a register describes,
except the bytes live in normal memory rather than at a hardware address. The obvious
tool, a packed struct overlaid on the bytes, was **rejected in ADR-033** (unaligned
access faults on Cortex-M0, unstandardized endianness, MISRA deviations). But a register
is _not_ an overlay — it generates explicit field access — so a register pointed at
normal memory gets the same typed ergonomics without the packed-struct hazards.

### Decision

A register instantiated **without an address** is backed by normal memory instead of
MMIO. Typed fields, bitmap-typed fields and template-as-interface are unchanged.

```cnx
GpioPort GPIO1(0x401B8000); // MMIO — address given
GpioPort scratch; // data register — no address, normal memory
```

**A data register's members are `rw` or `ro` only.** `wo`, `w1s`, `w1c` and `w0c` describe how hardware treats a write: Part 2
stores the whole member and fills every bit outside the write with the bit the hardware
ignores. Normal memory ignores nothing, so that fill would overwrite the other fields.
Instantiating, without an address, a register that has a member of any other mode is a
compile error; the same register instantiated at an address is MMIO and keeps its modes.

```cnx
register Status {
    0x00 w0c u32 SR,
    0x04 w1c u32 IC,
    0x08 rw u32 CTRL,
}

Status live(0x40000010); // MMIO: SR and IC keep their modes
Status saved; // ERROR: a data register's members may only be rw or ro (SR is w0c, IC is w1c)
```

Bit-packed bytes use a bitmap field; byte-aligned scalars use a scalar type. Scaling a raw
value to an engineering unit is ADR-073. A J1939 PGN is a data register:

```cnx
bitmap8 Etc1Control {
    drivelineEngaged[2],
    tccLockup[2],
    shiftInProcess[2],
    transition[2]
}

register Etc1 {
    0 ro Etc1Control control, // byte 0 — bit-packed, via bitmap
    1 ro u16 outputShaft, // bytes 1-2 — raw, 0.125 rpm/bit
    3 ro u8 clutchSlip, // byte 3 — raw, 0.4 %/bit
    5 ro u16 inputShaft, // bytes 5-6 — raw, 0.125 rpm/bit
}

Etc1 etc1; // in normal memory
```

Because J1939 fields are either byte-aligned or bit-fields within a single byte (never a
field that starts mid-byte and crosses a byte boundary), byte-offset registers plus
bitmaps cover the format completely.

### Open questions

- **Backing model: owned (ruling 7 on #2449).** A data register is a variable of the
  register's type with its own bytes, like any other variable: `Etc1 etc1;`. There is no
  view over another buffer, so no runtime pointer, lifetime or aliasing question. A
  received frame is copied in before it is read. A global data register has a
  compile-time address, so generic register functions take it as they take a fixed instance.
- **How bytes get in: whole-register assignment (ruling 8 on #2449).** A data register is
  assigned from a `u8` array of exactly its size, and a `u8` array of that size is assigned
  from it. A size mismatch is a compile error. Field access modes still apply to field
  writes, and Part 1's rule that a register cannot be assigned covers MMIO instances only.

  ```cnx
  etc1 <- rxFrame; // copy a received frame in
  txFrame <- etc1; // copy out for sending
  etc1.clutchSlip <- 5; // ERROR: clutchSlip is ro
  ```

- **Size: the end of the last field (ruling 9 on #2449).** A register's size is the byte
  just past its last field. There is no declared size; to match an 8-byte frame, name the
  unused bytes as fields (`7 ro u8 reserved7,`). The editor shows a register's size on hover.
  A data register is written either one member at a time (`etc1.outputShaft <- 23;`, which
  needs a writable field) or whole, from a value of exactly its size.

- **Byte order: little-endian (ruling 10 on #2449).** A data register's multi-byte fields
  are little-endian: `u8[2] [1, 2]` assigned to a register with one `u16` field reads as
  `0x0201`. A big-endian source is reversed explicitly at the assignment; that syntax is
  ADR-074. An MMIO register uses the hardware's order.

---

## Summary

This ADR covers four features for safe hardware abstraction in cnx:

1. **Registers** — Define layouts once (byte offsets, implicit base), instantiate at multiple addresses
2. **Data registers** — Instantiate a register in normal memory (no address) for wire/buffer formats
3. **w1c/wo/w1s codegen fix** — Generate direct writes instead of RMW for write-only registers
4. **svd2cnx tool** — Import register definitions from ARM SVD files

### Out of Scope (Future ADRs if needed)

- **Peripheral initialization ordering** — Developer responsibility; easy to catch during testing
- **Pin multiplexing conflicts** — HAL concern, not a language concern
- **Scaled fields** — mapping a raw field to an engineering value with a unit; ADR-073 (ruling 4 on #2449)

---

## Decision

1. **Registers** — `register Name { byteOffset access type field, ... }` with `Name Instance(address);` instantiation. The base is implicit (not a parameter); fields are plain byte offsets. All registers use this syntax (breaking change). Template type serves as interface for generic peripheral code. Two definitions are two types even when their layouts match.

2. **w1c/wo/w1s codegen fix** — Bit-field and bitmap-field writes generate direct writes, not RMW. Writing `false` to a w1c bit is a compiler error.

3. **svd2cnx tool** — An importer that generates cnx register definitions from a vendor SVD (Part 3). It turns the part's own field layouts and named values into bitmaps and enums, names generated types from the part description alone, and reports the SVD's defects so they are fixed upstream.

4. **Data registers** — A register instantiated without an address (`Name Instance;`) is backed by normal memory, giving typed field access to wire/buffer formats (CAN/J1939, packets) without ADR-033's packed-struct overlay hazards. The instance owns its bytes and is assigned whole from a `u8` array of its size. Its size is the end of its last field. Its multi-byte fields are little-endian; reversing a big-endian source is ADR-074. Its members are `rw` or `ro` only.

---

## Diagnostics

Part 1 (register types and fixed instances):

| Code  | Meaning                                                                                                                                     | Asserted by                                                                                                                                             |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E0937 | A register instance in a type position (`GPIO1 x;`); its register type is the type                                                          | `tests/bugs/issue-1336-register-in-type-position/`                                                                                                      |
| E0931 | A register instance's address cannot be used: not a compile-time constant, negative, or a member past the target's pointer range (ruling 5) | `tests/adr-072/register-address-not-constant-error.test.cnx`, `register-negative-offset-error.test.cnx`, `register-address-past-pointer-error.test.cnx` |
| E0932 | A register member's offset is not a compile-time constant                                                                                   | `tests/adr-072/register-offset-not-constant-error.test.cnx`                                                                                             |
| E0934 | A register instance is declared inside a function                                                                                           | `tests/adr-072/register-local-instance-error.test.cnx`                                                                                                  |
| E0935 | `Type name(expr);` whose type is not a register type (a C++ constructor takes named constants, #375)                                        | `tests/adr-072/constructor-expression-not-register-error.test.cnx`                                                                                      |
| E0936 | A register type anywhere but a one-address file- or scope-level instance (data registers are Part 4)                                        | `tests/adr-072/register-type-position-error.test.cnx`                                                                                                   |
| E0938 | Two register members overlap outside an offset group (Layout Rules)                                                                         | `tests/adr-072/register-overlap-error.test.cnx`                                                                                                         |
| E0939 | A register member's offset is not a multiple of its size (Layout Rules)                                                                     | `tests/adr-072/register-misaligned-error.test.cnx`                                                                                                      |
| E0940 | The argument to a register parameter is not an instance of its register type, nor a register parameter of that type                         | `tests/adr-072/register-parameter-error.test.cnx`                                                                                                       |
| E0941 | A function with a register parameter is used as a callback type (ADR-029)                                                                   | `tests/adr-072/register-callback-type-error.test.cnx`                                                                                                   |
| E0942 | A register instance or register parameter is read, assigned or stored whole, where a value goes                                             | `tests/adr-072/register-as-value-error.test.cnx`                                                                                                        |
| E0943 | A register parameter is declared `mut`; a member's access mode governs its writes (ruling 12)                                               | `tests/adr-072/register-mut-parameter-error.test.cnx`                                                                                                   |

Part 2 (access modes):

| Code  | Meaning                                                                                                                                                                                                                                                                                                | Asserted by                                                                                                                                                                               |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E0872 | A bit, a bit range or a bitmap field of a register member is assigned a compile-time value its hardware ignores: 0 on a `wo` / `w1s` / `w1c` member, 1 in every bit written on a `w0c` member. ADR-004 defines it for the write-1 modes and holds their matrix; the table below is the `w0c` fixtures' | `tests/adr-072/register-w0c-write-one-error.test.cnx`, `register-w0c-imported-direct-error.test.cnx`, `register-w0c-imported-transitive-error.test.cnx`; for the write-1 modes, ADR-004's |

<!-- MATRIX-SEVERITY code: E0872 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| scope member       | same file               | off      |
| scope method       | same file               | error    |
| global variable    | same file               | off      |
| top-level function | same file               | error    |
| for header         | same file               | off      |
| scope member       | imported direct         | off      |
| scope method       | imported direct         | error    |
| global variable    | imported direct         | off      |
| top-level function | imported direct         | error    |
| for header         | imported direct         | off      |
| scope member       | imported transitive     | off      |
| scope method       | imported transitive     | error    |
| global variable    | imported transitive     | off      |
| top-level function | imported transitive     | error    |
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

off: an assignment is a statement, so it cannot stand in a global or scope member initializer or in a `for` header's declaration (`bool g <- (TIM2.SR.UIF <- true);` is a parse error); a `for` header's update written as an assignment, `for (...; ...; TIM2.SR.UIF <- true)`, is the enclosing function's.

The same severities as ADR-004's table for the write-1 modes: the rule reads the member's access mode where the register is declared, so an imported register's `w0c` member is checked as a local one is.

<!-- MATRIX-SEVERITY code: E0931 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | error    |
| top-level function | same file               | off      |
| scope member       | same file               | error    |
| scope method       | same file               | off      |
| for header         | same file               | off      |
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
| top-level function | exercised from one away | off      |
| scope member       | exercised from one away | warn     |
| scope method       | exercised from one away | off      |
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | warn     |
| top-level function | exercised through chain | off      |
| scope member       | exercised through chain | warn     |
| scope method       | exercised through chain | off      |
| for header         | exercised through chain | off      |

An instance is declared at file or scope level only (E0934), so the function rows are off. The imported rows are off because E0931 is about the instance in the file being transpiled; an included file's instance is checked when that file is.

<!-- MATRIX-SEVERITY code: E0932 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | warn     |
| top-level function | same file               | off      |
| scope member       | same file               | warn     |
| scope method       | same file               | off      |
| for header         | same file               | off      |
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
| top-level function | exercised from one away | off      |
| scope member       | exercised from one away | warn     |
| scope method       | exercised from one away | off      |
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | warn     |
| top-level function | exercised through chain | off      |
| scope member       | exercised through chain | warn     |
| scope method       | exercised through chain | off      |
| for header         | exercised through chain | off      |

A register type is declared at file or scope level only, so the function rows are off. The imported rows are off for the same reason as E0931. The two same-file rows are `warn`, not `error`: E0932 is reported on the member inside the register body, a position the matrix derives no context for, so `register-negative-offset-error` and `register-offset-not-constant-error` assert it without occupying a cell.

<!-- MATRIX-SEVERITY code: E0938 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | warn     |
| top-level function | same file               | off      |
| scope member       | same file               | warn     |
| scope method       | same file               | off      |
| for header         | same file               | off      |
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
| top-level function | exercised from one away | off      |
| scope member       | exercised from one away | warn     |
| scope method       | exercised from one away | off      |
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | warn     |
| top-level function | exercised through chain | off      |
| scope member       | exercised through chain | warn     |
| scope method       | exercised through chain | off      |
| for header         | exercised through chain | off      |

As for E0932: a register type is declared at file or scope level only, so the function and imported rows are off, and E0938 is reported on the member inside the register body, a position the matrix derives no context for, so `register-overlap-error` asserts it without occupying a cell.

<!-- MATRIX-SEVERITY code: E0939 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | warn     |
| top-level function | same file               | off      |
| scope member       | same file               | warn     |
| scope method       | same file               | off      |
| for header         | same file               | off      |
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
| top-level function | exercised from one away | off      |
| scope member       | exercised from one away | warn     |
| scope method       | exercised from one away | off      |
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | warn     |
| top-level function | exercised through chain | off      |
| scope member       | exercised through chain | warn     |
| scope method       | exercised through chain | off      |
| for header         | exercised through chain | off      |

As for E0932: a register type is declared at file or scope level only, so the function and imported rows are off, and E0939 is reported on the member inside the register body, a position the matrix derives no context for, so `register-misaligned-error` asserts it without occupying a cell.

<!-- MATRIX-SEVERITY code: E0940 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | off      |
| top-level function | same file               | error    |
| scope member       | same file               | off      |
| scope method       | same file               | error    |
| for header         | same file               | off      |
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

An argument is written in a call, which only a function body holds, so the variable rows are off. The imported rows are off: the diagnostic is about the argument at the call, wherever the function is declared.

<!-- MATRIX-SEVERITY code: E0941 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | off      |
| top-level function | same file               | error    |
| scope member       | same file               | off      |
| scope method       | same file               | off      |
| for header         | same file               | off      |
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

E0941 is reported at the callback type's position. A parameter's type is a function's own, so that row is an error; a struct field's type is written in the struct body, a position the matrix derives no context for, so `register-callback-type-error` asserts it without occupying a cell.

<!-- MATRIX-SEVERITY code: E0942 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | off      |
| top-level function | same file               | error    |
| scope member       | same file               | off      |
| scope method       | same file               | off      |
| for header         | same file               | off      |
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

E0942 is reported where a register stands as a value: a read, an assignment's target or value. The fixture's are in function bodies. The imported rows are off: the diagnostic is about the expression, wherever the register is declared.

<!-- MATRIX-SEVERITY code: E0943 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | off      |
| top-level function | same file               | error    |
| scope member       | same file               | off      |
| scope method       | same file               | error    |
| for header         | same file               | off      |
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

E0943 is reported on a function's parameter, so it applies wherever a function is declared: a top-level function and a scope method. A variable and a `for` header declare no parameters, and the imported rows are off: the diagnostic is about the declaration, not a use of the register.

<!-- MATRIX-SEVERITY code: E0934 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | off      |
| top-level function | same file               | error    |
| scope member       | same file               | off      |
| scope method       | same file               | error    |
| for header         | same file               | off      |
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

E0934 is the local instance, so only the function rows can hold it.

<!-- MATRIX-SEVERITY code: E0935 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | error    |
| top-level function | same file               | error    |
| scope member       | same file               | error    |
| scope method       | same file               | error    |
| for header         | same file               | off      |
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
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | warn     |
| top-level function | exercised through chain | warn     |
| scope member       | exercised through chain | warn     |
| scope method       | exercised through chain | warn     |
| for header         | exercised through chain | off      |

The imported rows are off: the diagnostic is about the declaration it is written on.

<!-- MATRIX-SEVERITY code: E0936 -->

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
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | warn     |
| top-level function | exercised through chain | warn     |
| scope member       | exercised through chain | warn     |
| scope method       | exercised through chain | warn     |
| for header         | exercised through chain | off      |

The imported rows are off: the diagnostic is about the declaration it is written on, even when its register type is imported.

<!-- MATRIX-SEVERITY code: E0937 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| global variable    | same file               | error    |
| top-level function | same file               | error    |
| scope member       | same file               | error    |
| scope method       | same file               | error    |
| for header         | same file               | off      |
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
| for header         | exercised from one away | off      |
| global variable    | exercised through chain | warn     |
| top-level function | exercised through chain | warn     |
| scope member       | exercised through chain | warn     |
| scope method       | exercised through chain | warn     |
| for header         | exercised through chain | off      |

The imported rows are off: the diagnostic is about the type position it is written in, even when the instance is imported.

## References

- [CMSIS-SVD Format](https://arm-software.github.io/CMSIS_5/SVD/html/index.html)
- [svd2rust](https://docs.rs/svd2rust/latest/svd2rust/) — Rust SVD tool
- [Embedded HAL](https://docs.rs/embedded-hal/latest/embedded_hal/) — Rust embedded traits
- [i.MX RT1060 Reference Manual](https://www.nxp.com/docs/en/reference-manual/IMXRT1060RM.pdf)
- ADR-004: Register Bindings
- ADR-034: Bitmap Types for Bit-Packed Data
