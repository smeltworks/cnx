# ADR-040: ISR Declaration

## Status

**Accepted** (was Implemented; it declares no test matrix yet, which #1406 tracks. Owner ruling on #1933, 2026-10-17)

## Context

Interrupt Service Routines (ISRs) are critical for embedded:

- Hardware interrupts (GPIO, timer, UART)
- Exception handlers (HardFault, NMI)
- System tick handlers

C uses platform-specific syntax and attributes. cnx needs a simple, portable way to declare and pass ISRs.

## Decision Drivers

1. **Simplicity** - ISRs are just `void(void)` functions
2. **Type Safety** - Ensure only valid ISRs are passed where expected
3. **No New Syntax** - Leverage existing function declaration
4. **Platform Agnostic** - Vector table setup is platform-specific (linker/startup)

## Decision

**Built-in `ISR` type** - A primitive type representing `void(void)` function pointers.

### Key Points

1. ISRs are defined as regular `void()` functions
2. `ISR` is a built-in type (like `u8`, `i32`) for `void(void)` function pointers
3. Any `void()` function is compatible with `ISR` (structural typing)
4. Vector table setup is handled by platform startup code, not cnx syntax

## Syntax

### Defining an ISR

```cnx
// ISRs are just regular void() functions
void timerHandler() {
    clearInterrupt();
    count +<- 1;
}

void uartHandler() {
    u8 data <- readRegister();
    buffer[idx] <- data;
    idx +<- 1;
}
```

### Using the ISR Type

```cnx
// Accept any void() function as an ISR
void registerHandler(ISR handler) {
    _handler <- handler;
}

// Store ISRs
struct InterruptController {
    ISR timerCallback;
    ISR uartCallback;
}

// Pass any void() function
registerHandler(timerHandler);  // OK
registerHandler(uartHandler);   // OK
```

### ISR Arrays (Vector Tables)

```cnx
// Array of ISRs
ISR[4] handlers;

// Initialize
handlers[0] <- timerHandler;
handlers[1] <- uartHandler;
```

## Transpilation

```cnx
void timerHandler() {
    count +<- 1;
}

void registerHandler(ISR handler) {
    _handler <- handler;
}

registerHandler(timerHandler);
```

Generates:

```c
typedef void (*ISR)(void);

void timerHandler(void) {
    count += 1;
}

void registerHandler(ISR handler) {
    _handler = handler;
}

registerHandler(timerHandler);
```

## Comparison with ADR-029 Callbacks

| Feature     | ADR-029 Callbacks               | ISR Type                     |
| ----------- | ------------------------------- | ---------------------------- |
| Typing      | Nominal (function name is type) | Structural (signature match) |
| Null safety | Never null (has default)        | Can be null                  |
| Use case    | Event handlers, plugins         | Interrupt vectors            |
| Signature   | Any signature                   | Always `void(void)`          |

## Platform Notes

Vector table placement is handled by:

- Linker scripts (`.isr_vector` section)
- Platform startup code (weak handlers)
- Vendor HALs

cnx does not provide `@section` attributes. Placement is the linker script's job, and the `ISR` type enables passing handlers to platform setup code.

## ISR Constraints

ISRs have special runtime constraints (see ADR-009 for safety research):

- No blocking calls
- Minimal execution time
- Volatile access for shared data
- No dynamic allocation

These are not enforced by the type system but are documented best practices.

## Implementation Notes

### Priority

**Low** - Simple addition of a built-in typedef.

### Implementation

1. Add `ISR` to the list of primitive types
2. Generate `typedef void (*ISR)(void);` in C output
3. Allow any `void()` function to be assigned to `ISR`

## Scope-Context Matrix

`ISR` is a name a C or C++ header can declare too. A file that writes `ISR` and
sees such a header cannot say which of the two it means, and cnx's own typedef
then conflicts with the header's in C, so each place the file writes `ISR` is
an error (E0979). A header that declares the name in a file that never writes
it is not an error.

<!-- MATRIX-SEVERITY code: E0979 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | off      |
| scope method       | same file               | off      |
| global variable    | same file               | off      |
| scope member       | same file               | off      |
| for header         | same file               | off      |
| top-level function | imported direct         | error    |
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

The position is about the header's declaration, which is never in the file
itself, so no `same file` cell can exist: each is `off`. `ISR` is a type,
so it can be written wherever a declaration is: a global, a scope member, a
function's or a method's local, parameter or result, and a `for` header's loop
variable. The header can be included directly or through a cnx file, and the
file writing `ISR` can itself be included, so every other cell is reachable.
The direct `top-level function` cell has a fixture; each `warn` cell is an
obligation not yet asserted.

## References

- ADR-009: ISR Safety (shared state patterns)
- ADR-029: Callbacks (nominal typing for event handlers)
- Cortex-M vector table conventions
- AVR interrupt handling
