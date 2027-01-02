# ADR-029: Callbacks (Function-as-Type Pattern)

## Status

**Implemented**

## Context

Callbacks are essential in embedded C for event handling, driver interfaces, and library extensibility. However, C's function pointer syntax is confusing and error-prone:

```c
void (*callback)(int, int);           // What does this even mean?
int (*compare)(const void*, const void*);  // Worse with void pointers
```

Common bugs include null dereference, signature mismatches, and uninitialized pointers.

**Note:** For ISR vector tables and interrupt handlers, see ADR-040 (ISR Declaration).

## Decision Drivers

1. **Null Safety** - Calling a null function pointer crashes
2. **Type Safety** - Signature mismatches cause undefined behavior
3. **Clarity** - C syntax is notoriously confusing
4. **Simplicity** - Keep it stupid simple (KISS)

## Recommended Decision

**Function-as-Type Pattern** with nominal typing.

A function definition serves as both the **type definition** and the **default value**. Type identity is the function name, not just the signature. Callbacks are never null - they always have a valid default.

## Design Principles

### 1. Function-as-Type

A function definition creates both a callable function AND a type:

```cnx
void onReceive(CAN_Message_T msg) {
    // default: no-op
}
```

This single declaration:

- Defines a callable function `onReceive`
- Creates a type `onReceive` for callback fields/parameters
- Provides the default value (the function itself)

### 2. Nominal Typing

Type identity is the **function name**, not the signature. Two callbacks with identical signatures are distinct types:

```cnx
void onMouseDown(Point p) { }
void onMouseUp(Point p) { }

// These are DIFFERENT types, even with matching signatures
handler.down <- onMouseUp;  // COMPILE ERROR - type mismatch
```

This prevents accidentally swapping handlers that happen to have the same signature.

### 3. Never Null

A callback field's storage always holds a function: its default until the program writes it, so
the generated C never holds a null function pointer. The default is storage, not a value the
program chose, so it does not define the field ([ADR-015](adr-015-null-state.md#structs)): a
struct is used, and its callback called, only once every field is written, and a struct
initializer names the callback like any other field.

```cnx
struct Controller {
    onReceive _handler; // storage holds onReceive, the default
}

mut Controller controller;
controller._handler(msg); // ERROR E0381: 'controller._handler' is not written
controller._handler <- handleFrame;
controller._handler(msg); // OK: calls handleFrame
```

A call through a callback value is a call of each function it may hold: what it reads and
writes are those functions' ([ADR-015](adr-015-null-state.md#across-function-calls)).

### 4. Explicit "Is Set" Tracking

If you need to know whether a callback was explicitly set (vs using the default), use a boolean flag - this is user code, not compiler magic:

```cnx
void onReceive(CAN_Message_T msg) { /* NO-OP */ }

struct Controller {
    onReceive _handler;
    bool _handlerIsSet;
}

void Controller_setHandler(Controller self, onReceive handler) {
    self._handler <- handler;
    self._handlerIsSet <- true;
}

void Controller_process(Controller self, CAN_Message_T msg) {
    if (self._handlerIsSet) {
        self._handler(msg);
    }
}
```

## Syntax Examples

### Define Callback Type with Default

```cnx
// The function IS the type AND the default value
void defaultCallback(CAN_Message_T msg) {
    // no-op - this is what happens if no callback set
}

void onError(CAN_Message_T msg) {
    // default: log and continue
    log("Unhandled CAN error");
}
```

### Use in Struct

```cnx
struct CANController {
    defaultCallback _receiveHandler;  // Type is defaultCallback
    onError _errorHandler;            // Type is onError
    bool _receiveHandlerSet;
}
```

### Use as Parameter

```cnx
void setReceiveHandler(defaultCallback handler) {
    _receiveHandler <- handler;
    _receiveHandlerSet <- true;
}
```

### User Implementation

```cnx
// User's handler - must match defaultCallback signature exactly
void myReceiver(CAN_Message_T msg) {
    Serial.print("Received: ");
    Serial.println(msg.id);
}

// OK - signature matches defaultCallback
controller.setReceiveHandler(myReceiver);

// COMPILE ERROR - wrong type (onError vs defaultCallback)
controller.setReceiveHandler(myErrorHandler);
```

### Use as Return Type

```cnx
// A function may return a callback type: what it returns is a function of
// that type, which the caller holds or calls like any other value of it
defaultCallback receiverFor(bool quiet) {
    if (quiet = true) {
        return defaultCallback;
    }
    return myReceiver;
}
```

## Recommended Patterns

### State Machines: Use Enum + Switch

State machines should use enums, not callback swapping. This is simpler, safer, and preferred by MISRA:

```cnx
enum RobotMood {
    Sleepy,
    Happy,
    Grumpy
}

struct Robot {
    RobotMood currentMood;
}

void Robot_poke(Robot self) {
    switch (self.currentMood) {
        case RobotMood.Sleepy {
            yawn();
        }
        case RobotMood.Happy {
            giggle();
        }
        case RobotMood.Grumpy {
            growl();
        }
    }
}

void Robot_wake(Robot self) {
    self.currentMood <- RobotMood.Happy;
}
```

**Why enum + switch is better:**

- No function pointers = no null dereference risk
- Exhaustive switch = compiler catches missing states
- Direct calls = easier static analysis and debugging
- Simpler mental model

### Plugins: Still Type-Safe

Even plugin systems maintain type safety. Plugins provide typed handler overrides:

```cnx
void yawn() { /* default */ }
void giggle() { /* default */ }
void growl() { /* default */ }

struct Robot {
    yawn _yawnHandler;
    giggle _giggleHandler;
    growl _growlHandler;
}

struct MoodOverride {
    RobotMood mood;
    yawn sleepyHandler;      // Must match yawn's signature
    giggle happyHandler;     // Must match giggle's signature
    growl grumpyHandler;     // Must match growl's signature
}

void Robot_loadPlugin(Robot self, MoodOverride override) {
    switch (override.mood) {
        case RobotMood.Sleepy {
            self._yawnHandler <- override.sleepyHandler;
        }
        case RobotMood.Happy {
            self._giggleHandler <- override.happyHandler;
        }
        case RobotMood.Grumpy {
            self._growlHandler <- override.grumpyHandler;
        }
    }
}
```

### Multiple Handlers: Use Named Fields

Arrays of same-type callbacks are rarely needed in embedded. Use explicit named fields instead:

```cnx
// Instead of: callback[3] handlers;
// Use:
struct EventSystem {
    onEvent preHandler;
    onEvent mainHandler;
    onEvent postHandler;
}

void EventSystem_fire(EventSystem self, Event e) {
    self.preHandler(e);
    self.mainHandler(e);
    self.postHandler(e);
}
```

**Why named fields are better:**

- Self-documenting (what does handlers[2] mean?)
- Fixed at compile time (embedded rarely needs dynamic arrays)
- Each can have different defaults if needed
- Easier to reason about and debug

## Implementation Notes

### Transpilation to C

```cnx
// Cnx source:
void defaultHandler(CAN_Message_T msg) {}

struct Controller {
    defaultHandler _handler;
}
```

```c
// Generated C:
void defaultHandler(const CAN_Message_T msg) { }

typedef void (*defaultHandler_fp)(const CAN_Message_T);

struct Controller {
    defaultHandler_fp _handler;
};

// Initialization always sets to default
Controller Controller_init(void) {
    Controller value = { ._handler = defaultHandler };
    return value;
}

// Every declaration without an initializer holds the same default (#1283),
// at file scope, in a scope, as a local, and in every array element:
Controller ctrl = { ._handler = defaultHandler };
Controller controllers[2] = { { ._handler = defaultHandler }, { ._handler = defaultHandler } };
```

A function that returns a callback type returns its `_fp` typedef, in the
header and in the source alike, and the header declares the typedef ahead of
the prototype: `defaultHandler_fp chooseHandler(void);`. A callback typedef
whose own function returns a callback type names that type's typedef as its
return type.

The default is a constant brace rather than a call to `Controller_init()`
because C forbids a function call in a file-scope or `static` initializer.
C++14 has no designated initializers, so there every field is listed in
declaration order and a zero field is `{}`: `Controller ctrl = { defaultHandler };`.
The default is recursive (#1570): a field whose type is a struct with
callbacks holds that struct's default, and a callback array field holds the
default in every element (#1565). Spelling every element needs the count, so
a dimension written as a macro from an included C header is read for its
value (cnx reads a macro whose C replacement is plain integer arithmetic,
evaluated from the preprocessor's own macro dump) while the declaration keeps
the macro as its size. A dimension whose value cnx cannot read (a `sizeof`,
a cast, a macro it cannot see) is E0359 on an array whose elements have a
default; every other array is still sized by C as written. A struct gets `<Struct>_init()` when its
default is not all zero; a scope-nested struct is initialized the same way at
its declarations.

### Type Checking

The compiler:

1. Sees a function definition -> creates matching typedef with `_fp` suffix
2. Tracks which functions match which callback types
3. Only allows assignment of functions explicitly marked as compatible
4. Initializes all callback fields to the default function

### No Conversions (MISRA 11.1)

Following MISRA C Rule 11.1:

- No casting function pointers to/from `void*`
- No casting between incompatible function pointer types
- No pointer arithmetic on function pointers

---

## Diagnostics

| Code  | Reported when                                                                                                                                                                                                                                                                                                                                  | Asserted by                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E0879 | A value's function type differs from the function type of the place it lands in, or of the value it is compared with                                                                                                                                                                                                                           | `tests/adr-029/callback-signature-error.test.cnx`, `tests/adr-029/callback-signature-*-error.test.cnx`, `tests/adr-029/callback-imported-*-error.test.cnx`, `tests/adr-029/callback-scope-type-imported-error.test.cnx`, `tests/adr-029/callback-c-header-*-error.test.cnx`, `tests/adr-029/callback-same-number-limits-error.test.cnx`, `tests/adr-029/callback-landings-error.test.cnx`, `tests/adr-029/callback-c-landings-error.test.cnx`, `tests/adr-029/callback-cpp-landings-error.test.cnx`, `tests/adr-029/callback-compared-error.test.cnx`, `tests/adr-029/callback-compared-*-error.test.cnx` |
| E0880 | A function that is itself used as a struct field's type, or a value of its type, lands in a place of another callback type; or such a function is named in a comparison beside a value of another callback type                                                                                                                                | `tests/adr-029/callback-error-nominal.test.cnx`, `tests/adr-029/callback-uncovered-arms-error.test.cnx`, `tests/adr-029/callback-landings-error.test.cnx`, `tests/adr-029/callback-compared-error.test.cnx`, `tests/adr-029/callback-compared-*-error.test.cnx`                                                                                                                                                                                                                                                                                                                                           |
| E0978 | A number is compared with a function or a value of a function type; or a name a C++ run's overloads share is compared where no arm has one function type that picks a function of it, or stands in an arm of a ternary that lands in a place cnx reads no function type of (the landing's other E0978 is [ADR-024](adr-024-type-casting.md)'s) | `tests/adr-029/callback-compared-error.test.cnx`, `tests/adr-029/callback-compared-*-error.test.cnx`, `tests/adr-029/callback-overloads-unpicked-error.test.cnx`, `tests/adr-029/callback-overloads-unpicked-landing-error.test.cnx`                                                                                                                                                                                                                                                                                                                                                                      |

A value of a function type is held to the function type of the place it
lands in, wherever a value lands: a declaration's initializer, an
assignment, a struct initializer's field, a call argument -- the case the
"User Implementation" example above marks `COMPILE ERROR` -- a return value,
and an array element. The value is a function's name, a value of a callback
type, a C function, or a C function pointer. The place's function type is a
callback type, `ISR` ([ADR-040](adr-040-isr-declaration.md)), or a C
function-pointer type, whether a typedef spells it or it is written inline.
Each is reported at the value's own position, and every offense in a file is
reported rather than only the first.

A comparison (`=`, `!=`) holds a function to what a landing does, in three
parts. Every arm of both operands is judged, a ternary's arms and a
parenthesized value included, since C compares them all as one type: each
against the first arm that is a value of a function type, or where every
arm names a function, against the first that names one function.

- **E0879**: an arm of another signature. `clock.ticks = sinkFunction` is
  E0879 where `clock.ticks` is of another signature, at the arm that names a
  function, or the later of two names or two values. C would compare two
  pointer types there, which C++ rejects and C only warns of.
- **E0978**: an arm that is a number: a literal, a value of an integer,
  floating, Boolean or character type, a bitmap, or a constant such as a
  header's `#define NONE 0`. `clock.ticks = 5` is C's comparison of a pointer
  with an integer. `C_NULL` is ADR-046's null check and is not a number. An
  enum, a struct and a string each have a rule of their own beside what they
  are not (E0434, E0971, E0929).
- **E0880**: an arm that names a callback type, beside a value of another
  callback type on the other side of the operator. `pair.first = tickB` is
  E0880 where `first` is a `tickA`: the field never holds `tickB` (§2), so
  the two are never equal. Two values of two callback types stay comparable,
  `pair.first = pair.second`, since both can hold one plain function; and
  two names are no value's, so they are held to the signature only. Owner
  ruling on #2942, 2027-01-01.

A name a C++ run's overloads share is one function only by a type. C++ takes
that type from the place the name lands in, and from nothing where the name
is an operand of `==` or `!=` or an arm of `?:` ([over.over]), so C++ rejects
the name written there as it is. The generated C++ casts the name there to
the function type that picks it: at a comparison, the type of the arm every
arm is judged against, and in an arm of a ternary, the type of the place the
ternary lands in. `clock.ticks = pick` is written
`clock.ticks == static_cast<uint64_t (*)(void)>(pick)`. Where the name lands
in a place itself, C++ picks, and the name is written as it is.

- The overloads of one name are counted over every header of the run
  together, those cnx reads as C and those it reads as C++. A name one
  header of each kind declares, each with another parameter list, is two
  functions; one parameter list declared in both is one.
- The name is E0879 where cnx reads its overloads' types and none is of the
  type that picks, as at a landing.
- A header cnx reads as C++ gives cnx no function type, only that two
  functions share a name. Such a name is cast the same way, and C++ judges
  whether an overload is of the type.
- **E0978**: no arm of the comparison has one function type cnx reads.
  `pick = choose`, two such names, has none; neither does such a name beside a
  function of a header cnx reads as C++. Nothing picks a function, so C++ has
  none to compare.
- **E0978**: an arm of a ternary is such a name, and cnx reads no function
  type of the place the ternary lands in: a variable, a parameter or a
  struct's field that a header cnx reads as C++ declares.
  `hook <- (early = true) ? pick : other;` has nothing to cast `pick` to, and
  C++ picks no function for an arm of `?:`. One place decides both errors, so
  a name cnx rejects beside `hook` in a comparison is rejected in an arm that
  lands in `hook`. `hook <- pick;` is written as it is: C++ picks by `hook`.

Asserted by `tests/adr-029/callback-overloads-picked*.test.cnx`,
`tests/adr-029/callback-overloads-unpicked-error.test.cnx` and
`tests/adr-029/callback-overloads-unpicked-landing-error.test.cnx`. The cast
has a matrix of its own, below.

A function a C header declares is held to the same rule (#1619). Its C
signature is compared with the callback type's `_fp` typedef, type by type,
under the compiler that read the run's headers, and so is any value in a place
of a C function-pointer type. The compiler's own predefined macros
(`__UINT32_TYPE__` and its siblings) say which C type each `uN`/`iN` is.

A number passed or returned by value is compared as the cnx number it is: its
width and its sign, or its floating width. So `unsigned long millis(void)`
fills a `u32 tickSource()` slot wherever `unsigned long` is 32 unsigned bits:
on stm32f4 and AVR, where `uint32_t` is `unsigned long`, and under an ESP32
toolchain that makes it `unsigned int`. It is E0879 on a 64-bit host, where `unsigned long` is
64 bits, and `int signedClock(void)` is E0879 everywhere. Where the compiler
takes the two spellings as two C types, the generated C does not put the
function's address in the slot. It writes a function of the slot's type that
calls the function, with each such number cast, and the slot holds that one:
no pointer to a function is converted (MISRA C:2012 Rule 11.1), and no
function is called through a pointer of another type (C11 6.3.2.3p8). The
written function stands for the one it calls, so a program has one of it, with
one address: what one file attaches, another detaches by naming the same
function. It is `static inline` where one C file of the run names it. Where
more than one does, the first of them the run reaches defines it and declares
it in its header (MISRA C:2012 Rule 8.4), and the others include that header.
A comparison of a place with the function it was given (`clock.ticks = millis`)
is written with that function as well, on either side of `=` and `!=`.

That takes a value that names one function. A value that holds a pointer (a
variable, a field or a parameter of a function type) names none, and neither
does a name a C++ run's overloads share: each is E0879 where the C types
differ. cnx writes the call, so it answers for each argument it passes on: a
part that is not such a number must be the place's own C type. One that cnx
cannot tell to be (a pointer to a function spelled another way, #2294) leaves
the value E0879. Asserted by `tests/adr-029/callback-same-number-*.test.cnx`.

Every other type is compared by C type identity: two C types match when that
compiler would take them as the same type. A number behind a pointer or in an
array is not passed by value, so `void fill(unsigned int *out)` does not fill
a `void sink(mut u32 out)` slot where `uint32_t` is `unsigned long`. A
variadic C function matches no callback type. A pointer typedef counts its own `*`s
(`typedef Sample *SampleRef` is `Sample*`), and every dimension of an array
parameter after the first is part of its type (`uint8_t g[4][8]` does not fill a
`u8[4][4]` slot). A `const` or `volatile` pointee is part of the type, whether
the parameter or a typedef spells it. Where a C type in the signature cannot be
determined from the headers the program includes, that part is not reported;
the C compiler remains the check. Asserted by
`tests/adr-029/callback-c-header-*.test.cnx`.

The signature compared is the one the author **declared**. A parameter may also
acquire `const` because no body modifies it, but that is a property of an
implementation rather than of the type, and a contract shared by several
implementations cannot promise it.

Nominal identity is a property of the **program**, not of a file: a function is
a callback type because some struct declares a field of it, and that stays true
in a file that imports the struct. The alternative would make the same
assignment legal or illegal depending on the include graph.

### Calling a C Header's Function-Pointer Variable (#1741)

A variable a C header declares as a function pointer is called like a C
function, whether a typedef spells its type (`getter_t h_getter`) or it is
written inline (`float (*h_inline)(void)`), the same as a struct field of that
type (`h_ops.get()`). An element of an array of them takes one subscript per
dimension (`g_ops[1](4)`); any other count is E0422. Each call is checked
against the C signature the way a call to a C function is: a `cstring` passed
where C may write is E0900, and a discarded non-void result is E0708. A name
no header or file declares is still E0422. Until #2509 the typedef'd form was
E0422 "called before definition", and only the inline form was callable,
because the header reader happened to collect it as a function. Owner ruling
on #1741, 2026-11-29.

Each of these can be NULL, so since #2559 a call through one needs a
`C_NULL` check first, or it is E0908 (ADR-046, _Calling Through a C Function
Pointer_). Until then none was checked, and an unset one compiled and the
program crashed. Asserted by `tests/bugs/issue-2559-c-fp-null-check/`,
`tests/bugs/issue-1741-c-fp-variable-call/` and
`tests/bugs/issue-2311-mut-cstring-const/inline-callback-*.test.cnx`.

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
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | error    |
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

This table holds what no diagnostic code carries: writing a parameter that
names a function-as-type as that type's function-pointer typedef. The
callback type can be declared in an included file, so both function contexts
are `error` at one hop and at two.

off: global variable and scope member -- a parameter only exists in a function
or scope method signature.

E0359 is stated in [Transpilation to C](#transpilation-to-c): an array whose every element has a default is sized by a value cnx can read. [ADR-017](adr-017-enums.md#default-value) gives an enum array the same default.

<!-- MATRIX-SEVERITY code: E0359 -->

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

No cell is `off`: this ADR claims none impossible, so each `warn` cell is an obligation. The `imported direct` and `imported transitive` cells are unmeasured: cnx@0.4.1 records no declaration for an E0359, so the matrix places no fixture in them, although such a program exists, for example a callback array sized by a macro, from an included header, whose value cnx cannot read.

<!-- MATRIX-SEVERITY code: E0879 -->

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
| global variable    | exercised from one away | error    |
| top-level function | exercised from one away | error    |
| scope member       | exercised from one away | error    |
| scope method       | exercised from one away | error    |
| for header         | exercised from one away | error    |
| global variable    | exercised through chain | error    |
| top-level function | exercised through chain | error    |
| scope member       | exercised through chain | error    |
| scope method       | exercised through chain | error    |
| for header         | exercised through chain | error    |

Every cell is `error`. An `exercised` cell is a landing reported in the file a
fixture includes, one include away
(`tests/adr-029/callback-signature-exercised-error.test.cnx`) or two
(`tests/adr-029/callback-signature-exercised-chain-error.test.cnx`).

<!-- MATRIX-SEVERITY code: E0880 -->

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

An assignment and a call are statements, so both rules occupy the two function
contexts; a declaration's initializer is where a callback-typed global or scope
member gets its value, which occupies the other two. Both the declared
signature and the fact that makes a function a type can be declared in an
included file, so every imported cell is `error` and is asserted at one hop and
at two. A `for` header's loop variable is a declaration too, so its
initializer, and any call argument inside it, is a callback slot: the
`for header` row is `error` in every column.

<!-- MATRIX-SEVERITY code: E0978 -->

| Context            | Relationship            | Severity |
| ------------------ | ----------------------- | -------- |
| top-level function | same file               | error    |
| scope method       | same file               | warn     |
| global variable    | same file               | error    |
| scope member       | same file               | error    |
| for header         | same file               | warn     |
| top-level function | imported direct         | error    |
| scope method       | imported direct         | error    |
| global variable    | imported direct         | warn     |
| scope member       | imported direct         | warn     |
| for header         | imported direct         | warn     |
| top-level function | imported transitive     | error    |
| scope method       | imported transitive     | warn     |
| global variable    | imported transitive     | warn     |
| scope member       | imported transitive     | warn     |
| for header         | imported transitive     | error    |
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

Each `error` cell has a fixture; each `warn` cell is reachable and is an
obligation not yet asserted.

E0978 is about the declaration of the function a value names, wherever a value
lands: a global's or a scope member's initializer, a function or a method, and
a `for` header's initializer. A function is a value of its own callback type
and of no other, and a callback type takes only a function, so the rule has no
context it cannot reach. A function is declared in an included file as readily
as in this one, so each context is reached one and two includes away.

A place cnx reads no type of is not judged. A field of a struct a header
declares, of a type cnx does not read, may point to a function, so a function
that lands in it is C's to judge: `holder.slot <- tick;` is written as it is.
Asserted by `tests/adr-029/callback-overloads-picked-cpp-header.test.cnx`.

The function cnx writes for a function whose C type spells a number another
way than its place's (see [Diagnostics](#diagnostics)) has its own matrix:
only a value that is written as such a function occupies it. The relationship
is to the file that declares the function the value names.

<!-- MATRIX-SEVERITY rule: forwarded-function -->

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
| top-level function | exercised from one away | error    |
| scope method       | exercised from one away | error    |
| global variable    | exercised from one away | error    |
| scope member       | exercised from one away | error    |
| for header         | exercised from one away | error    |
| top-level function | exercised through chain | error    |
| scope method       | exercised through chain | error    |
| global variable    | exercised through chain | error    |
| scope member       | exercised through chain | error    |
| for header         | exercised through chain | error    |

Every cell is `error` and has a fixture: a function is named wherever a
callback takes a value, and it is declared in the naming file, one include
away or two. A function a C header declares is outside the include graph of
cnx files, so a value that names one occupies no cell here; the fixtures that
name one assert what cnx writes for it.

A comparison that holds a function to those three parts (see
[Diagnostics](#diagnostics)) has its own matrix: only a comparison occupies
it, so a landing that is rejected does not stand in for one. The relationship
is to the file that declares what the arm is judged against: the function the
other arm names, or the callback type it is a value of.

<!-- MATRIX-SEVERITY rule: compared-function -->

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
| top-level function | exercised from one away | error    |
| scope method       | exercised from one away | error    |
| global variable    | exercised from one away | error    |
| scope member       | exercised from one away | error    |
| for header         | exercised from one away | error    |
| top-level function | exercised through chain | error    |
| scope method       | exercised through chain | error    |
| global variable    | exercised through chain | error    |
| scope member       | exercised through chain | error    |
| for header         | exercised through chain | error    |

Every cell is `error` and has a fixture,
`tests/adr-029/callback-compared-error.test.cnx` for the same file and
`tests/adr-029/callback-compared-*-error.test.cnx` for the rest: a comparison
is written wherever a value is, beside a function or a callback type declared
in its own file, one include away or two, and a file a fixture includes,
directly or through another, reports its own. Each fixture asserts all three
errors in each of its five contexts.

The cast that picks one function of a name a C++ run's overloads share (see
[Diagnostics](#diagnostics)) has its own matrix: only a name that is cast
occupies it. The relationship is to the file that declares the function type
that picks: the callback type the name is compared with, or the one of the
place its ternary lands in.

<!-- MATRIX-SEVERITY rule: picked-overload -->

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
| top-level function | exercised from one away | error    |
| scope method       | exercised from one away | error    |
| global variable    | exercised from one away | error    |
| scope member       | exercised from one away | error    |
| for header         | exercised from one away | error    |
| top-level function | exercised through chain | error    |
| scope method       | exercised through chain | error    |
| global variable    | exercised through chain | error    |
| scope member       | exercised through chain | error    |
| for header         | exercised through chain | error    |

Every cell is `error` and has a fixture: the cast spells the C function type
of a callback type, which is declared in the file that writes the cast, one
include away or two, and a file a fixture includes, directly or through
another, writes its own. `tests/adr-029/callback-overloads-picked.test.cnx`
is the same file, `callback-overloads-picked-imported-*.test.cnx` the
imported columns and `callback-overloads-picked-exercised*.test.cnx` the
exercised ones, each with a cast in each of the five contexts. The name that
is cast is always a header's, and a cnx file that does not include that
header does not see the name, so the name has one relationship to its use
and no column of its own.

## Research: MISRA C Guidelines

### Rule 11.1 - Function Pointer Conversions

"Conversions shall not be performed between a pointer to a function and any other type"

- Converting function pointers to `void*`, integers, or other pointer types is **prohibited**
- Converting between incompatible function pointer types causes undefined behavior
- Only exception: casting from `NULL`
- Rationale: Calling a function through an incompatible pointer type is undefined behavior

### Rule 18.4 - Pointer Arithmetic

- Pointer arithmetic to calculate function addresses is prohibited
- Prevents crafting function pointers at runtime from arbitrary memory
- Array subscript syntax `ptr[expr]` preferred over pointer manipulation

### Key MISRA Philosophy

"MISRA's focus on eliminating ambiguous, error-prone, or non-portable language constructs directly supports safety goals. In cybersecurity, this reduces the attack surface; in functional safety, it minimizes the risk of hazardous failures."

## Research: How Other Languages Handle Function Pointers

### Rust

```rust
// Non-null by default - cannot be null
fn handler(x: i32) -> i32 { x * 2 }
let fp: fn(i32) -> i32 = handler;

// Nullable version uses Option
let maybe_fp: Option<fn(i32) -> i32> = Some(handler);
// Option<fn()> has same ABI as nullable C function pointer (zero-cost)

// Safe vs unsafe function pointers
let safe_fp: fn(i32) = safe_function;
let unsafe_fp: unsafe fn(i32) = risky_function;  // Must call in unsafe block
```

**Safety features:**

- Function pointers are **never null** unless wrapped in `Option`
- `Option<fn()>` has zero-cost representation (uses null for `None`)
- Separate types for safe vs unsafe functions
- Compile-time signature matching prevents mismatches

### Ada

```ada
-- Null exclusion prevents null values
type Callback is not null access function (X : Integer) return Integer;

-- Accessibility rules prevent dangling references
-- Nested functions cannot escape their scope unsafely

-- Contracts on function pointer types (Ada 2022+)
type Comparator is access function (A, B : Integer) return Boolean
   with Pre => A /= B;  -- Verified at call time!
```

**Safety features:**

- **Null exclusion** (`not null access`) guarantees non-null at compile time
- **Accessibility rules** prevent dangling references from scope issues
- **Contracts** can be attached to function pointer types
- Original Ada 83 had no function pointers at all to preserve type safety

### Zig

```zig
// Functions are first-class, can be assigned to variables
const handler: *const fn(u32) void = myHandler;

// Null safety through explicit optionals
const maybe_handler: ?*const fn(u32) void = null;
```

**Safety features:**

- Null safety through explicit optionals
- Explicit casting required between pointer types
- Comptime verification of function types
- Proposal for "restricted function types" that limit indirect call targets

### Swift

```swift
// Non-escaping by default - closure cannot outlive function
func process(handler: (Int) -> Void) {
    handler(42)  // Must be called before function returns
}

// Escaping closures explicitly marked
func setCallback(handler: @escaping (Int) -> Void) {
    self.storedHandler = handler  // Can outlive function
}
```

**Safety features:**

- Non-escaping closures **cannot cause retain cycles** (compiler guarantees)
- `@escaping` forces awareness of memory/lifetime implications
- Optional closures are implicitly escaping
- Compiler manages closure memory more effectively with this distinction

### Go

Go largely avoids function pointers in favor of interfaces:

```go
type Handler interface {
    Handle(data int)
}
```

**Safety features:**

- Interfaces provide type-safe polymorphism without raw function pointers
- Static type system enforces strict signature matching
- Interface values are two pointers: type info + data (not raw function address)

## Research: Common Function Pointer Bugs

### 1. Null Dereference

Calling through uninitialized or null function pointer causes crash/segfault.

```c
void (*callback)(int) = NULL;
callback(42);  // Crash!
```

### 2. Signature Mismatch

Wrong parameter types lead to undefined behavior - stack corruption, wrong values.

```c
void (*handler)(int) = (void (*)(int))wrong_signature_func;
handler(42);  // UB - may appear to work, then fail mysteriously
```

### 3. Uninitialized (Wild Pointers)

Uninitialized function pointers contain garbage addresses.

```c
void (*handler)(int);  // Contains garbage!
handler(42);  // Jumps to random memory - crash or worse
```

### 4. Type Punning

Casting function pointer to `void*` and back is undefined behavior.

```c
void *ptr = (void*)my_function;  // UB per C standard
void (*fp)(void) = (void (*)(void))ptr;  // UB
```

### 5. Dangling Pointer

Function unloaded (dynamic library) but pointer retained.

```c
void (*fp)(void) = get_plugin_function();
unload_plugin();
fp();  // Dangling - jumps to unmapped memory
```

### 6. Unchecked Nullable Callbacks

Common pattern that crashes:

```c
if (config.on_complete)  // Check exists
    config.on_complete(result);
// But what if on_complete is set to invalid non-null garbage?
```

## Research: Bug Prevention Summary

| Bug Class              | How Cnx Prevents It                                      |
| ---------------------- | -------------------------------------------------------- |
| **Null dereference**   | Never null - always initialized to default function      |
| **Signature mismatch** | Nominal typing - function name IS the type               |
| **Type conversions**   | Prohibited (MISRA 11.1 compliance)                       |
| **Uninitialized**      | Always initialized to default at declaration             |
| **Accidental swap**    | Nominal typing prevents swapping same-signature handlers |

## Research: Summary Comparison Table

| Language  | Null Handling                    | Type Safety | Special Features                     |
| --------- | -------------------------------- | ----------- | ------------------------------------ |
| **C**     | Nullable, unchecked              | Structural  | Maximum flexibility, maximum danger  |
| **Rust**  | Non-null default; `Option<fn()>` | Structural  | `unsafe fn` distinction              |
| **Zig**   | Explicit optionals               | Structural  | Restricted function types (proposed) |
| **Ada**   | `not null` available             | Structural  | Contracts on types                   |
| **Swift** | Optionals                        | Structural  | `@escaping`/`@noescape`              |
| **Go**    | Interfaces instead               | Structural  | Avoids raw function pointers         |
| **Cnx**   | Never null (default function)    | **Nominal** | Function-as-type pattern             |

## References

- ADR-040: ISR Declaration (for interrupt vector tables)
- ADR-009: ISR Safety (for shared state and atomics)
- [MISRA C:2012 Rule 11.1 - Function Pointer Conversions](https://www.mathworks.com/help/bugfinder/ref/misrac2012rule11.1.html)
- [MISRA C:2023 Rule 18.4 - Pointer Arithmetic](https://www.mathworks.com/help/bugfinder/ref/misrac2023rule18.4.html)
- [Rust Function Pointer Types](https://doc.rust-lang.org/reference/types/function-pointer.html)
- [Ada Access Types](https://learn.adacore.com/courses/advanced-ada/parts/resource_management/access_types.html)
- [Swift Closures - Escaping](https://docs.swift.org/swift-book/documentation/the-swift-programming-language/closures/)
- [Common Pointer Mistakes in Embedded C](https://deepbluembedded.com/pointers-embedded-c/)
- [SPARK for MISRA-C Developer](https://learn.adacore.com/courses/SPARK_for_the_MISRA_C_Developer/chapters/04_strong_typing.html)
- [Zig Function Pointers](https://gencmurat.com/en/posts/mastering-functions-in-zig/)
- [MISRA C Guidelines Overview](https://www.perforce.com/resources/qac/misra-c-cpp)
- [FlexCAN_T4 Callback Pattern](https://github.com/tonton81/FlexCAN_T4/blob/master/FlexCAN_T4.h)
