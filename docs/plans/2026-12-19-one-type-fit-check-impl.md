# One Type-Fit Check (#1498) Implementation Plan

## Where this stands

Each line here is a dated fact with its evidence. #1498 is the live record.

- **2026-12-19: owner rulings on #1498.** Every assignment, in every scope, asks whether
  the value's type fits the place's type through **one pure function with 100% test
  coverage**. The function asks two questions, in this order: _is the value's type the
  same as the place's?_ and only if not, _is this conversion allowed?_ Keeping them apart
  separates the two concerns and keeps the common case cheap. An unknown type is a case
  the function decides, never a silent pass.
- **2026-12-19: owner ruling on the split with #1754.** #1498 owns every value-type →
  place-type pair, including integer → float (E0945) and `f64` → `f32` (E0959) for a value
  landing in a place. #1754 keeps evaluating an expression at its destination's type
  (`Evaluations`), and calls this check rather than copying it. Recorded on #1754:
  https://github.com/smeltworks/cnx/issues/1754#issuecomment-7873293042
- **2026-12-19: measured on `main` at `701842831` (v0.5.0).** The first round was posted
  on #1498 (https://github.com/smeltworks/cnx/issues/1498#issuecomment-7873254008).
  This plan carries the second round, which adds positions, spellings and C++ mode.

- **2026-12-19: where the code differs from the approved text below, and why.**
  - `ValidTypeAssignment.judge(value, place, landing)` takes a third argument, `"store"` or `"cast"`:
    a cast converts only a number (ADR-024 Nesting), so the same pair can differ by it.
  - The verdict has two kinds beyond `same` / `converts` / `noConversion`:
    `decidedElsewhere`, a pair a rule that has not moved into `ValidTypeAssignment` still decides
    (Step 3 drains it; the unit table lists every such row), and `untypedValue`.
  - An untyped cnx value is not an invariant failure at the moment it is judged. 2.1
    stops at the first failing step, so a value that names nothing (`f.NotAField`) is
    untyped in a file a later step rejects for exactly that. The invariant is asserted
    once every step has run and none rejected the file.
  - `TTypeAssignmentValue` has a `constant` kind, a compile-time number cnx gives no declared type:
    a length property and a header's integer macro, which the typer leaves untyped by
    design. It fills no callback slot and is otherwise judged as a literal is.
  - A function is rejected in every place but a slot of its own callback type, not only a
    number's: `Point p <- helper;` compiled with no diagnostic, a hole the matrix did not
    have a struct place for.
  - `safe_div`'s output decided "is a variable" twice, by name alone for its type and by
    binding for E0885. Typing function values made the two disagree, so the binding test
    is now the one decision (`SafeDivision.namesVariable`).
  - Step 2 closes D1, D2, D3 and D9 (E0978).
- **2026-12-20: Step 3's first family, `9b8427dc4` and `092985326`.** `ValidTypeAssignment` decides a
  lone value's category into a float or a bitmap, and a bitmap's into an integer, a bool
  or a float, cast included. That closes D4–D7 (E0945, E0959, E0891, E0869). D8 closed
  with the literal-form name (E0971). Evidence:
  `tests/bugs/issue-1498-category-conversion/`, with ten mutations of `ValidTypeAssignment` each
  reddening only the lines they target.
  - A value an operator computes (`a + b`, `x << 1`, `-i`) is left to #1754, which
    evaluates it at the destination's type operand by operand (ADR-024). So is a bit
    range's width. A compound assignment of another category (`x +<- i`) is already
    E0810.
  - A ternary arm is judged as a lone value, E0945 or E0959 at each arm, as the
    integer rule judges one today. ADR-024 makes an arm E0810, which #1754 lands for
    every arm at once.
  - `bitmap16` into `u8` was accepted on `main` too. ADR-034 makes a bitmap's value its
    backing unsigned integer, so it narrows as a `u16` does: E0869.
  - `float-int-conversion` kept compiling with casts written. The rejected pairs it
    could have asserted are in the new fixture, beside its controls.
- **2026-12-20: the struct family needs the pointer facts.** `StructConversion.structOf`
  excludes a variable C holds through a pointer, and names a value by
  `NumberPointerConversion`. So struct (E0971) and pointer (E0969) move together in the
  next commit.
- **2026-12-20: the owner's review of `ae431520e` (24 findings) is addressed**, each
  thread answered with its commit. Two fixes found double reports, now one error each:
  a cast to a struct landing in a number, and a `char[N]` into a number. #1910's four
  boxes are ticked with a full-suite mutation run (3042 passed, the 4 E0959 fixtures
  red) and a scan of every fixture and example on `main` (one affected,
  `atomic-host-wide-operand`, rewritten with `(f32)`).
- **2026-12-20: Step 3b's split, from reading what each fact is decided from.** A fact
  goes on `IOperandType` only where the typer can compute it from what it types:
  - **On the type** (the typer decides it once): which struct a value or place is,
    beside `enumTypeName` and `bitmapTypeName` in `namedFacts` and the header reading;
    and the C pointer a declared value is, a handle or a variable C holds through a
    pointer (`declaredPointer` reads the binding the typer already carries).
  - **Not on the type**, because the value has none: a C call that returns a pointer,
    and a header variable. The typer leaves both untyped (`leftToC`), so their facts
    stay in `TypeAssignmentInputs`, beside the facts of the expression's shape
    (`isString` for a concatenation or a substring, an enum member path, a folded
    constant) and of the landing (a whole string written, part of a target written).
  - Each moved fact is its own commit, and the families' fixtures are its evidence.
    The measurement runs once, at Step 5.
- **2026-12-20: Step 3b landed for the type's facts.** `structTypeName` (`e46f758a3`)
  and `handleTypeName` (`cc6576bb2`) are decided once, a cnx struct by `namedFacts`
  and a header's struct or handle by the walk that reads its type; E0971, E0969 and
  E0925 read them. Each move ran the full suite with the old and the new answer
  computed at every call: none disagreed, and a forced disagreement logged.
- **The C pointer a declared variable is, stays where it is.** It is a fact of the
  declaration, not the type: `FILE c_f` and `FILE f` have one type and differ in
  how C holds them (ADR-046). `DeclaredTypeInfo.of(binding)` is 1.3's one projection
  of it, which render reads too, and the assignment check reads it from the binding
  the operand carries. Copying it onto `IOperandType` would compose the same
  predicates a second time, per binding kind.
- **2026-12-21: Step 3c, E0891.** A float into a signed or unsigned integer place
  is `needsCast("floatToInteger")` in `ValidTypeAssignment`: a float value, a float
  literal, and an operation with a float operand. A cast stays the conversion
  (`ValidTypeCast` leaves it to the saturating cast). The integer analyzer's rule is
  deleted. The full suite ran with both rules logging: they agreed on every report
  but one, `implicit-rejected.test.cnx` line 16, where the ternary
  `(c = true) ? k : 1.0` was one report at the ternary and is now one per float
  arm. That is how every pair the check decides is reported, a string arm's E0914
  included. The message reads the float's name the typer stored, which the probe
  showed equal to the name the old rule recomputed from the leaves.
- **2026-12-21: Step 3c, E0945 into an integer.** A Boolean, a character or an enum
  value into an integer, a float or a bitmap is `needsCast("category")`, for a
  literal and an operation as for a variable; a bit extraction has no category, a
  bit range is ADR-007's, and an operation into a bitmap stays with the operation's
  rules (#2583, #2684). The integer analyzer's `checkCategory` is deleted. The full
  suite ran with both logging: all 25 integer-place reports agreed, message and
  help included. Deciding it once closed holes in the other places, each accepted
  before and C-converted silently: `f32 f <- true`, `f32 f <- 'a'`,
  `f32 f <- 'a' + 1` (E0945) and `Flags f <- 1.5` (E0891).
  `literal-category-rejected.test.cnx` holds them. An operation with a float
  operand into a bitmap is still #2684's: three execution fixtures pin its value.
- **2026-12-21: Step 3c, a bool's place.** Any value that is no Boolean into a bool is
  `needsCast("category")` (E0945): a number, a character, an enum, a bitmap, an
  integer literal, and an operation of integer literals. A one-bit extraction is a
  Boolean; a wider one is `needsCast("narrowing")` (E0869, named by its bits). A
  constant the typer gives no type, a length or a header's integer macro, is a number,
  and so is an operation of integer macros and literals. A write into one bit of an
  integer is the bit write's. The integer analyzer's `checkBoolean` and
  `checkBooleanExtraction` are deleted. The full suite ran with both logging: the
  first run disagreed on 23 reports, all of them writes into one bit (`x[3] <- 1`),
  which the new rule wrongly judged as a bool's place, and on `ON_FLAG + 1`, which it
  missed; the second run agreed on all 13, message and help included. Deciding it once
  closed one hole: `bool b <- table.type_element_count` was accepted and C-converted.
  `length-into-bool-rejected.test.cnx` holds it.
- **2026-12-21: Step 3c, E0869 into an integer.** An integer into an integer place
  narrower than it is `needsCast("narrowing")`, and one of the other sign
  `needsCast("signChange")`, in a cast as in an assignment. `IntegerConversion` is the
  one reading of which integer a value and a place are: a bit extraction by the bits it
  takes, with no sign; a field by its own width; an operation at the integer type it is
  evaluated at, except a cast's operation, which is evaluated at the cast's type. The
  integer analyzer's `checkConversion`, `checkCast` and `conversionSource` are deleted;
  it keeps E0868 and E0910, which judge a value known at compile time. The full suite
  ran with both logging: all 201 reports agreed, message and help included. The 7 cast
  reports now stand at the cast's operand, where the one check reports every cast. A
  `u8` value into a `u8` field of fewer bits had been judged the same type, since
  `isSame` read no width; a field's width is now part of its type.
- **2026-12-21: Step 3c, E0866 into an array.** A whole array lands only as an array of
  its place's shape and element type, since an array is never converted (ADR-014,
  ADR-035). `IPlaceFacts.wholeArray` names the place a whole array lands in. A parameter
  reads the caller's array, so a size that does not fold agrees with any other there;
  every other place copies, and its sizes are the same. The array rule compared an
  element only when it was a number, a bool, a string or a struct, so an enum's array
  passed, copied or returned into another enum's, and a bitmap's into another
  bitmap's, were accepted at exit 0 (`tests/bugs/issue-1498-array-elements/`). The
  full suite ran with both rules logging: all 72 reports agreed, message and help
  included. The one check's E0866 verdicts are reported in the whole-array step,
  beside ADR-035's rules for the rest of an array's value, so a shape error does not
  hide a list's count. A list, a string and a value that is no array stay with those
  rules.
- **2026-12-21: the review of `6dec36b03` and `7877f4745`.** Six findings, each reproduced
  on `main` and on the head before it was fixed:
  - An `ISR` takes any `void()` function by its signature (ADR-040), one a struct's field
    has as its type included. ADR-029's nominal rule had been applied to it (E0880).
  - A written `ISR` types as the keyword does at a chain's head, and the reserved name is
    decided before a header is asked. A declaration and a return of one were untyped, so
    `ISR h <- 5;` and `return 5;` were not judged where `h <- 5;` was (E0978).
  - A header's type has one decider for its operand, written or settled. The settled one
    read an array of a function-pointer typedef as untyped, and the written one left a
    pointer typedef with no type, so `IntPtr[2] d <- s;` with four pointers in `s` was
    accepted and its copy wrote past `d`. A whole array's shape is judged before the rule
    that leaves a header's unread type to C.
  - An element of a header's type cnx does not read, or of a C function-pointer type, is
    C's to tell apart, as one such value is. An alias of a C callback typedef was another
    type (E0866), and `int *slots[2]` passed for a `u32[2]` crashed while its message was
    built.
  - A call through an element of a header's array of function pointers gives its
    function's result, as a call through one does: `f32 x <- g_readers[0]();` was
    accepted.
  - Typing an array of a C function-pointer typedef by its name exposed two older
    readings, both fixed here. A whole array passed to a C function was read as one
    pointer passed by value, so `fill_slots(slots)` left `slots` undefined (E0381); C
    passes its first element's address, as 2.2 already wrote it. And a typedef of a
    pointer to a function, `uint8_t (*)(int32_t)`, never matched a pointer to the C
    function type it points to, `Handler*`: E0895 rejected the array, and on `main`
    `take_slot(handler)` for a `Handler **` passed the pointer rather than its address,
    which C rejects as an incompatible pointer.
  - A cnx array of a C function-pointer typedef is typed as an array of function
    pointers before a header's type is read any other way. Read as a type cnx does not
    read, its element went into a `u32` with no diagnostic, and a whole-array copy of
    one failed code generation on `main` ("a whole array's element type is named").
  - An array's element that C holds as a pointer cnx reads no target of, a header's
    `int *` or a pointer typedef's, is C's to compare only with another element C holds
    as a pointer: such a pointer, a handle, a function or a `cstring`. Against a number,
    a bool, an enum, a string or a struct, cnx reports it (E0866). Once the crash was
    fixed, `int *slots[2]` passed for a `u32[2]` was left to C, which rejected it. The
    walk of a header's type records that it stopped at a `*`, so an element of a type
    cnx reads nothing of, one a macro names (`typedef VENDOR_INT vendor_count_t`) or a
    C++ template's instance, is not taken for a pointer: it is C's against any element,
    once its shape is cnx's. Taken for one, `vendor_count_t counts[2]` passed for a
    `u16[2]` was E0866, and C accepts it.
  - C reads an array parameter as a pointer to its element, so the leading `const` of
    `const char *names[2]` is what each element points to. The callee writes the
    elements: its call defines a `mut cstring[2]`, where E0381 called it a read, and a
    read-only one is E0900, where it was accepted. An element that is itself a const
    pointer, `char *const names[2]`, is recorded with the parameter, since its type does
    not spell it, so the header cache's version moves to 47.
  - A C function's array parameter takes a whole array of its shape, as a cnx function's
    does (ADR-035: whether a parameter is an array is read from its function, which an
    include can declare). It was never a place an argument lands in, so a `u8`, a
    `u32[8]`, a `u8[4]`, a `u8[16]` and a `u8[2][8]` passed for `uint8_t data[8]` all
    compiled, and gcc rejected four of them under `-Werror`. Its sizes are folded where
    1.2 reads the declarator, as a header variable's are (`[0x10]` is 16), so the header
    cache's version moves to 48. A number passed for one is E0866, as `f(0)` is for a cnx
    `u8[4]` parameter; it was E0969, which ADR-024 decides for a pointer parameter. A
    `char` array parameter is the `char*` C passes it as (C11 6.7.6.3p7), which takes a
    string as ADR-045 says, so it is no whole-array place: taken for one, a string passed
    for `const char text[]` was E0866, and #2348's fixture went red. `T (*rows)[4]` is
    C's spelling of the parameter `T rows[][4]`, so 1.2 reads its sizes as `[][4]`: read
    as one unsized dimension, a `u8[2][4]` passed for it was E0866. Only a `char` array
    of one dimension is that `char*`: `char names[2][16]` is a pointer to rows, so it
    takes a whole array of its shape, and a string passed for it is E0866. A
    `string<N>` is stored as `char[N + 1]` (ADR-045), so an array of them is compared
    with C's rows of `char` as those rows: `string<15>[2]` passed for
    `const char names[2][16]` is accepted, as it was on v0.5.0, and a `string<7>[2]`
    is E0866 at `[2][8]`, which the message says. `char` is never cnx's type, and
    nothing terminates a row, so rows are not read as strings the other way.
  - C may access as many bytes through a `char` array parameter as its size, and gcc
    rejects a call passing fewer (`-Wstringop-overread`, `-Wstringop-overflow`), so cnx
    does too, with E0866. Before, both v0.5.0 and this branch emitted the call at exit 0
    (`string<7>` for `const char name[16]`). A string is stored in its capacity and its
    terminator, a concatenation in what it is built at, and a `char` array, cnx's or a
    header's, in its size. Storage cnx cannot count, a `cstring`'s or an unsized
    `string`'s, is C's to judge, as on v0.5.0 (the owner's ruling on the #2776 review):
    gcc is silent on a `const char*` it cannot see into. A `char` array of a size cnx
    does not fold is C's to judge too, as its shape is against an array parameter. Two
    defects that predate this card were filed by the owner's ruling of 2026-12-21: a
    `string<N>` parameter bound to a smaller argument reaches such a parameter with
    fewer bytes than `N + 1` (#2771), and a `cstring` cannot be copied into a
    `string<N>`, though ADR-046 says to (#2772).
  - A list, or a `u8` array's string, passed for a C function's array parameter reaches
    it as a temporary of the parameter's shape, as one passed for a cnx function's does
    (#2205: it was a bare braced list, which neither C nor C++ accepts, at exit 0). Where
    C may write the elements, as for `uint8_t buf[4]` or `const char *names[2]`, the
    write would be lost: E0915, as for a cnx `mut` array parameter. The temporary holds
    its elements read-only, and a pointer element is const itself: a list passed for
    `const char *const names[2]` is `(const char* const[2]){"ab", "cde"}`. A `const`
    written before the element's type made a `cstring` element `const const char*`, and
    left a C pointer element writable, so C++ bound no reference to it. Such a list was
    E0970 before, which took the array for a pointer to its element. A read-only array
    parameter of a cnx function is written with that same element, one decision for
    both: `cstring[2] names` is `const char* const names[2]`, where it was
    `const char* names[2]`, which the list's temporary did not convert to (v0.5.0
    wrote the temporary `const const char*[2]`, and gcc rejected that instead). A
    read-only array of ADR-030 handles is `Dev* const arr[2]`, where v0.5.0 wrote
    `const Dev* arr[2]`: C converts a `mut` array (`Dev**`) to the first and not to
    the second, so gcc rejected passing one. A write through a handle stays E0900's.
    A list of handles still makes a temporary of the incomplete `Dev` on v0.5.0 and
    here; that defect predates this work, so it has its own card.
  - A string literal that C takes as itself is a C string, whose characters are C's
    (ADR-046), so it cannot land where C may write them, as a `cstring` cannot: E0900 for
    `poke("ab")` with `char *s`, for an element of a list passed for
    `char *const names[2]`, and for a `char*` field or global. C++ rejects a literal
    there, and the transpiler exited 0. A literal that fills an array is copied into it,
    so one passed for `const uint8_t text[6]` stays accepted, and so is a concatenation's
    part, copied into the string it builds: `chars_upper(buffer + "!")` is E0915 alone.
  - E0978's help writes no argument list: it said `drv.read()` for `float
(*read)(int32_t channel)`. A function value's arity is not one fact, since a C++
    overload set has several, so the help reads `drv.read(...)`.
- **2026-12-21: Step 3c, E0879 and E0880 into a function type.** `ValidTypeAssignment`
  decides both for every place a value lands: an initializer, an assignment, a field, an
  argument, a return, an array element and a cast's operand. A function into a function
  type converts unless the two function types differ (E0879: a cnx callback type's
  signature as declared, or a C function type by C type identity), or the value is of a
  callback type a struct's field has, which is its own type, and the place is another
  cnx callback type (E0880, ADR-029 §2). An `ISR` and a C function-pointer type have no
  nominal identity. `CallbackAssignmentAnalyzer` keeps E0940 and ADR-071's E0879 for a
  function wired to a C typedef; its slot walk, `checkCStringReturns` and
  `CLandingType.returnOf` are deleted. The slot walk saw a function's name in four
  places only, so these were accepted at exit 0 and are errors now, each beside a
  control: a value of a callback type into another callback type, a return, an array
  element, a C function into a C function-pointer typedef (#2781), a cnx function
  assigned to a C variable of a function-pointer type (#2544), and a C function pointer
  into an `ISR` (`tests/adr-029/callback-landings-error.test.cnx`,
  `tests/adr-029/callback-c-landings-error.test.cnx`,
  `tests/bugs/issue-2781-c-function-into-c-typedef/`,
  `tests/bugs/issue-2544-function-into-c-typedef-variable/`). A header's
  function-pointer parameter records its function's parameter list, so the header
  cache's version moves to 52, and a typedef's leading `const` is its function's
  result's. A cnx function that a C typedef's initializer or argument names takes the
  typedef's parameter shape in 2.2 (#895), which 2.1 cannot read, so only its result is
  compared: #2549 holds that, and its comment of this date adds the initializer form.
- **2026-12-21: a parameter of a function-pointer type written inline.** 1.2 read a
  parameter's declarator with `getText()`, which joins its words, so the list of
  `void (*h)(uint32_t code)` was `(uint32_tcode)`, a type no header declares, and a
  function of another type passed for it was C's to reject. Both lowerings now read
  the declarator with its words apart, as they read a function's own list; the header
  cache's version moves to 53. `(* const k)(int)` stays a pointer to a function: one
  reading of a declarator's parentheses, a `*`, its qualifiers and a name, serves a
  pointer to a function and a pointer to an array. Fixtures:
  `tests/adr-029/callback-c-landings-error.test.cnx` (C header, both modes),
  `tests/adr-029/callback-cpp-landings-error.test.cnx` (C++ header), and the accepting
  `tests/adr-029/callback-c-landings.test.cnx`.
- **2026-12-22: a whole array into a struct, and a string literal into a function type,
  `471108e69`.** The measurement on `cd9e8323f` found 157 cases where cnx exits 0 and
  the compiler rejects the C. 108 of them were two answers of `ValidTypeAssignment` that
  E0978's entry in `docs/error-codes.md` rules out: a whole array where a struct goes
  (88), and a string literal where a function goes (20). Both are E0978 now, at every
  position, in C and C++. One rule, `fromWholeArray`, answers for a number's place, a
  struct's place and a cast. Fixtures, in
  `tests/bugs/issue-1498-function-value-into-number/`: `array-into-struct-rejected` beside
  `array-into-struct-control`, and `string-into-callback-rejected` beside
  `callback-control`. Each of three mutations reddens its own fixture and unit rows, and
  nothing else.
- **2026-12-22: Step 4, a callback type as a cast's type, `b1a8f743f`.** 2.2 writes a
  function-as-type as its `_fp` typedef wherever the `.c` writes a type: a declaration,
  a struct field, a scope member, a cast and a return type. The four per-site copies
  are deleted. A cast was `(helperFn)helperFn`, which gcc and g++ reject. Fixture:
  `tests/adr-029/callback-cast-type`, in C and C++. cppcheck reports a cast of a
  callback variable as MISRA 11.1, filed as #2793.
  - The `.h` still declared a function returning a callback type as returning
    `helperFn`, so such a function compiled on neither version. ADR-029 did not say
    whether a function may return a callback type. That was #1945, the owner's
    decision: allowed on 2026-12-22, and fixed by `6ef20e98a` below.
- **2026-12-22: Step 4, a value passed whole to a read-only bitmap parameter,
  `11334def6` (#2622).** C takes such a parameter through a pointer. An object of the
  bitmap's own type that 2.1 left unclamped goes at its address. Every other value is
  written whole into a compound literal, `&(Word){value}`. 2.2 reads two facts from
  2.1, the values the one check judged of their place's own type
  (`IFileTyping.sameTypeValues`) and the clamped whole-bitmap writes, which now hold
  arguments in both modes. It compares no types. ADR-034 gains an
  `argument-written-whole` matrix table. Fixtures: `tests/bugs/issue-2622-bitmap-argument/`,
  and `tests/adr-034/enum-typed-fields/enum-field-argument` in both modes. The clamp
  guard cannot redden while a register member is typed without its width (#2796).
  Filed while there: #2794, an object of another type passed to a `mut` parameter, and
  #2795, a C++ internal error on a variable passed to a bitmap parameter whose bitmap
  has an enum-typed field.
- **2026-12-22: the by-design row "an integer → a whole bitmap, at any width or sign"
  says more than ADR-034.** ADR-034's Usage says a wider or signed operand written
  whole keeps its low bits. Its Enum-Typed Fields rule 2 says a negative constant
  written whole is E0868, as `u8 x <- -1` is, and cnx accepts `-5`. #2669 expects E0868
  for a constant wider than the bitmap, and #2643 expects E0869 for a wider or signed
  typed value, which contradicts the Usage text. Which text stands is the owner's
  decision, commented on #2643. In C++, each such value in a brace initializer (a
  struct literal's bitmap field or a list's bitmap element) narrows, and g++ rejects
  it. The measurement's `300`, `-5` and the two `-3` rows at those positions are this.
  It reproduces on v0.5.0 and is filed as #2797, which follows #2643's decision.

- **2026-12-22: Step 4, a callback type as a return type, `6ef20e98a` (#1945).** The
  owner ruled that a function may return a callback type, and ADR-029 says so. 2.2 notes
  a function's return type where it notes its parameters, so the header declares the
  type's `_fp` typedef ahead of the prototype, and the `.c` reads it from there. The
  header writes the return type with the typedef, through the one helper its variables
  and parameters now read too. A callback typedef whose function returns a callback type
  writes that return as the returned type's typedef and is declared after it. Fixture:
  `tests/adr-029/callback-return-type`, in C and C++, calls every returned function.
  Six mutations each redden the fixture, their own unit test or both, and no other test. Filed while
  there: #2798, an included callback type's typedef that the includer declares a second
  time, and #2799, a returned array of a callback type.
- **2026-12-22: Step 5, the measurement.** On `11334def6`: 17864 cases, INTERNAL 0, NO
  OUTPUT 0, HOLE 20, down from 157 on `cd9e8323f`. Against `cd9e8323f`, 110 holes
  became E0978 and 27 became accepted and compiled, and no other verdict changed. The
  110 are the 108 that `471108e69` counted and its two `return "go"` rows, which it
  counted as #1945's and which E0978 now rejects first.
  - 12 of the 20 were a callback type returned: six values, in C and C++. That is
    #1945. All 1320 `return` cases, measured again on `6ef20e98a`, differ from
    `11334def6` in exactly those 12 rows, each now accepted and compiled.
  - The other 8 are C++ only: a value written into a bitmap in a brace initializer
    narrows, at a struct literal's field and at a list's element, for `i8` and `i32`
    variables holding `-3` and for the literals `300` and `-5`. That is #2797, which
    follows the owner's decision on #2643 (the by-design row above).
  - 44 same-type controls are not accepted and compiled, 56 on `cd9e8323f`. The 12
    fewer are the six cast rows `b1a8f743f` fixed and the six same-type `return` rows
    above. None is new. They are a cast of a struct or a string to its own type (E0971,
    E0978), a file-scope or scope initializer that is not a constant (E0863, E0909,
    E0431, and E0866 for an array), and an array variable as a struct literal's field
    or a list's element (E0866).

## Measured

`2026-12-19-one-type-fit-check-measure.py` writes one program for each case. A case is a
value kind (31) × a place type (16) × a position (14), in C and in C++. The script
transpiles each program with the built bundle (`--target host`). Each program cnx accepts
is compiled with gcc or g++. In C mode, `-Werror=int-conversion`,
`-Werror=incompatible-pointer-types`, `-Werror=int-to-pointer-cast` and
`-Werror=pointer-to-int-cast` make gcc 13 reject what gcc 14 rejects by default.

**Positions:**

- initializers: local, file-scope, scope member, `for` header (with its update);
- writes: assignment, compound assignment, field write, element write;
- flows: return, argument, struct-literal field, array-literal element, ternary arms;
- cast.

**Value spellings:** a function as `fn`, `global.fn` and `Scope.fn`, from an included
`.cnx` file, and from a C header.

| mode | cases | cnx rejects | cnx accepts, compiler accepts | **cnx accepts at exit 0, compiler rejects** |
| ---- | ----- | ----------- | ----------------------------- | ------------------------------------------- |
| C    | 6293  | 3446        | 1413                          | **1434**                                    |
| C++  | 6293  | 3446        | 1375                          | **1472**                                    |

**Controls:** the same-type case of every position, in both modes, transpiles at exit 0
and compiles (`u32` → `u32`, function → its own callback type). The only exceptions are
the defects listed under "Codegen" below.

**The grid at a local initializer, C mode.** Key:

- `ok`: same type, accepted.
- `ok*`: a different type, accepted, and the C compiles with no warning.
- `ok~`: a different type, accepted, but `-Wconversion` warns.
- `HOLE`: cnx exits 0 and gcc rejects the C.
- A code: cnx's first diagnostic.

Column abbreviations: `s8`/`s16` = `string<8>`/`string<16>`, `cb` = the ADR-029 callback
type `helperFn`.

| value \ place          | u8    | u32   | i8    | i32   | u64   | f32   | f64   | bool  | E     | Bm    | S     | T     | s8    | s16   | cb   | u8[4] |
| ---------------------- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ---- | ----- |
| u8 var                 | ok    | ok\*  | E0869 | E0869 | ok\*  | ok\*  | ok\*  | E0945 | E0428 | ok\*  | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| u32 var                | E0869 | ok    | E0869 | E0869 | ok\*  | ok\*  | ok\*  | E0945 | E0428 | ok~   | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| i8 var                 | E0869 | E0869 | ok    | ok\*  | E0869 | ok\*  | ok\*  | E0945 | E0428 | ok~   | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| i32 var                | E0869 | E0869 | E0869 | ok    | E0869 | ok\*  | ok\*  | E0945 | E0428 | ok~   | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| u64 var                | E0869 | E0869 | E0869 | E0869 | ok    | ok\*  | ok\*  | E0945 | E0428 | ok~   | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| f32 var                | E0891 | E0891 | E0891 | E0891 | E0891 | ok    | ok\*  | E0945 | E0428 | ok~   | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| f64 var                | E0891 | E0891 | E0891 | E0891 | E0891 | ok~   | ok    | E0945 | E0428 | ok~   | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| bool var               | E0945 | E0945 | E0945 | E0945 | E0945 | ok\*  | ok\*  | ok    | E0428 | ok\*  | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| enum E var             | E0945 | E0945 | E0945 | E0945 | E0945 | ok\*  | ok\*  | E0945 | ok    | ok\*  | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| enum F var             | E0945 | E0945 | E0945 | E0945 | E0945 | ok\*  | ok\*  | E0945 | E0428 | ok\*  | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| bitmap var             | ok\*  | ok\*  | ok~   | ok\*  | ok\*  | ok\*  | ok\*  | ok\*  | E0428 | ok    | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| struct S var           | E0971 | E0971 | E0971 | E0971 | E0971 | E0971 | E0971 | E0971 | E0428 | E0971 | ok    | E0971 | E0923 | E0923 | HOLE | E0866 |
| struct T var           | E0971 | E0971 | E0971 | E0971 | E0971 | E0971 | E0971 | E0971 | E0428 | E0971 | E0971 | ok    | E0923 | E0923 | HOLE | E0866 |
| string<8> var          | E0914 | E0914 | E0914 | E0914 | E0914 | E0914 | E0914 | E0914 | E0428 | E0914 | E0971 | E0971 | ok    | ok\*  | HOLE | E0866 |
| string<16> var         | E0914 | E0914 | E0914 | E0914 | E0914 | E0914 | E0914 | E0914 | E0428 | E0914 | E0971 | E0971 | E0864 | ok    | HOLE | E0866 |
| function name          | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | ok\*  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | ok   | E0866 |
| global.function        | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | ok\*  | E0428 | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | ok   | E0866 |
| Scope.function         | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | ok\*  | E0428 | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | ok\* | E0866 |
| included .cnx function | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | ok\*  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | ok\* | E0866 |
| C header function      | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | ok\*  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | ok\* | E0866 |
| callback var           | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | ok\*  | E0428 | HOLE  | HOLE  | HOLE  | E0923 | E0923 | ok   | E0866 |
| call result u32        | E0869 | ok    | E0869 | E0869 | ok\*  | ok\*  | ok\*  | E0945 | E0428 | ok~   | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| u8[4] var              | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | E0945 | E0428 | HOLE  | HOLE  | HOLE  | E0923 | E0923 | HOLE | ok    |
| u32[4] var             | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | HOLE  | E0945 | E0428 | HOLE  | HOLE  | HOLE  | E0923 | E0923 | HOLE | E0866 |
| int literal 5          | ok\*  | ok\*  | ok\*  | ok\*  | ok\*  | ok\*  | ok\*  | E0945 | E0428 | ok\*  | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| int literal 300        | E0868 | ok\*  | E0868 | ok\*  | ok\*  | ok\*  | ok\*  | E0945 | E0428 | ok~   | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| int literal -5         | E0868 | E0868 | ok\*  | ok\*  | E0868 | ok\*  | ok\*  | E0945 | E0428 | ok~   | HOLE  | HOLE  | E0923 | E0923 | HOLE | E0866 |
| float literal 1.5      | E0891 | E0891 | E0891 | E0891 | E0891 | ok\*  | ok\*  | E0945 | E0428 | ok~   | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| bool literal           | E0945 | E0945 | E0945 | E0945 | E0945 | ok\*  | ok\*  | ok\*  | E0428 | ok\*  | E0971 | E0971 | E0923 | E0923 | HOLE | E0866 |
| string literal         | E0914 | E0914 | E0914 | E0914 | E0914 | E0914 | E0914 | E0914 | E0914 | E0914 | E0971 | E0971 | ok\*  | ok\*  | HOLE | ok\*  |
| enum member E.A        | E0945 | E0945 | E0945 | E0945 | E0945 | ok\*  | ok\*  | E0945 | ok\*  | ok\*  | E0971 | E0971 | E0923 | E0923 | ok\* | E0866 |

**Where the verdict depends on the position:**

| Position                                    | What differs                                                                                    |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Argument → bitmap parameter                 | The parameter is passed by pointer, so every value is a HOLE.                                   |
| File-scope and scope-member initializers    | E0909 or E0863 stops 2.1 before the type question is asked.                                     |
| Struct-literal field, array-literal element | `-5` → struct compiles by C's brace elision. It is a HOLE everywhere else.                      |
| Cast                                        | 167 HOLEs in C. A function, a whole array or a string cast to a number or a string is accepted. |

**Mode:** C++ differs from C in 15 cells that are holes only in C and 53 that are holes
only in C++. Most C++-only holes are casts and enum-to-callback flows.

## What the ADRs decide about each finding

Every finding is one of: **defect** (the ADR says X and the code does Y), **by design**,
or **owner question** (the ADR is silent). No owner question remains. Each row was
checked against the ADR text cited in it.

### Defects

| #   | Value → place                                                             | Today                                                                                                                       | ADR text that decides it                                                                                                                                                            | Spec                |
| --- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| D1  | A function, by any spelling → any place that is not a callback type       | HOLE. Into `bool` it is accepted and always true (`const bool d = helperFn;`).                                              | ADR-029: "a function definition creates … a type"; ADR-024 §_A conversion keeps the value's essential type category_                                                                | rejected            |
| D2  | Any value that is not a function → a callback place                       | HOLE. `E.A` compiles as a null function pointer (`const helperFn_fp d = E__A;`, `E__A = 0`).                                | ADR-029 §3 _Never Null_; "type identity is the function name"                                                                                                                       | rejected            |
| D3  | A whole array → a scalar place                                            | HOLE                                                                                                                        | ADR-024 §_No Pointer/Address Casts_: "A number is a literal, a value of an integer, floating, Boolean, character or enum type, a bitmap, or a constant". An array is none of these. | rejected            |
| D4  | `bool` or an enum → `f32`/`f64`                                           | accepted                                                                                                                    | ADR-024: "A conversion keeps the value's essential type category"                                                                                                                   | E0945               |
| D5  | An integer → `f32`/`f64`; `f64` → `f32`                                   | accepted                                                                                                                    | ADR-024 §_Floating Narrowing_; the table row `u32 → f32 … E0945`                                                                                                                    | E0945, E0959        |
| D6  | A bitmap → `i8`, `bool`, `f32`/`f64`                                      | accepted                                                                                                                    | ADR-034: a bitmap "is converted to `u32`, as a `u8` is", so it converts as a `u8` would                                                                                             | E0869, E0945, E0945 |
| D7  | `bool`, a float or an enum → a whole bitmap                               | accepted                                                                                                                    | ADR-034: "An integer beside a whole bitmap … supplies each field's bits". Only an integer does.                                                                                     | E0945, E0891, E0945 |
| D8  | A negated literal (`-5`) → a struct                                       | HOLE at 12 positions. Accepted and compiled at the field and element positions.                                             | ADR-024 §_No Struct Conversions_                                                                                                                                                    | E0971               |
| D9  | A function, a whole array or a string, cast to a number or to `string<N>` | HOLE                                                                                                                        | ADR-024 §_Nesting_: "An operand the cast's type cannot take is an error inside a cast as anywhere else"                                                                             | rejected            |
| D10 | An `f64` operand of an operation → `f32`, a cast's included (#1910)       | HOLE. `f32 p <- k * d`, `-d` and `(f32)(d + d)` were accepted; only the compound `k *<- d` was E0959, which the unfold lost | ADR-024 §_Floating Narrowing_: "as an operand under an operator that runs at `f32`"                                                                                                 | E0959               |

### By design (no change)

- **An integer → a whole bitmap, at any width or sign.** It keeps its low bits (ADR-034
  §Usage).
- **A bitmap → a wider unsigned integer.** It converts as a `u8` would (ADR-034).
- **A string literal → `u8[N]`.** ADR-024: "a `u8` array is not a string and takes
  `"ABCD"` into `u8[4]`".
- **An integer literal → a float.** ADR-024: "a floating target takes no integer but an
  unsuffixed literal".
- **A plain function with a matching signature → a callback slot**
  (`controller._handler <- handleFrame;`). Nominal identity, E0880, applies between two
  functions that are each used as a callback type (ADR-029 §2 and its diagnostics table).
- **`clamp`/`wrap`/bounded overflow is not part of a type's identity.** It is what a
  place does with a value stored in it. `wrap u8` → `clamp u8` and `u8` →
  `clamp(0, 100) u8` are accepted, and the bounded store clamps (ADR-044). A constant is
  judged against the bounds by E0868, as today.

### Codegen defects found while measuring (fixed in this card's PR)

- **A callback type as a return type or a cast type** emits `helperFn` instead of
  `helperFn_fp`, even for a same-type value. gcc: `unknown type name`; g++: `does not
name a type`. Fixed: the cast by `b1a8f743f`, the return type by `6ef20e98a` (#1945).
- **A value passed whole to a bitmap parameter** goes to a pointer parameter as an
  integer. gcc: `makes pointer from integer`. Fixed by `11334def6` (#2622).

- **2026-12-20: struct, pointer, C argument, enum and string moved, `4e6820125`,
  `867b1dab4`, `6d7ec40ae` and the string commit.** `ValidTypeAssignment` decides E0971, E0969 (a
  C pointer parameter's number included), E0428, E0914 and E0923, and the old deciders
  are deleted. The enum, integer-conversion and type-fit rules run as one 2.1 step,
  sorted by position, so one rule's error no longer hides another's.
  - The facts `ValidTypeAssignment` reads beside the two types -- which struct, a pointer C holds,
    the number a place holds, whether a value is a string, an enum value's kind -- are
    built per value in 2.1 (`TypeAssignmentInputs`), not on `IOperandType` as the Architecture
    below says. Moving them is the step after the order-of-operations change.
  - A function value where a `string<N>` goes reported E0923 alone before the step
    merge, then E0923 and E0978. Now E0978 alone, asserted by
    `one-report-rejected.test.cnx`.
- **2026-12-20: owner ruling on order of operations (PR #2765 review).** "a cast should
  be handled FIRST in the order of operations, and a compound asssignment should first
  be unfolded so it is computed THEN assigned. By the time it gets to this point, it
  should no longer be a cast OR a compound assignment". ADR-024 already says both: `(T)e`
  is "then an operand of type `T`" (Nesting), and `t +<- e` is `t <- t + e`
  (Destinations). So `ValidTypeAssignment.judge` loses its third argument:
  - **A cast** is decided on its own, before the value it makes lands anywhere: a
    separate pure check of whether any conversion exists from its operand to `T`. It
    has a row for every value kind. On `main` and on this branch `(f32)"hi"` exits 0,
    and gcc rejects `(float)"hi"`.
  - **A compound assignment** is unfolded in 1.2, owner's scope choice: no analyzer,
    planner or renderer branches on a compound operator (39 files do). Measured
    against its twin `t <- t op e`: `s +<- 1` on an enum is accepted and renders
    `s += 1` (the twin is E0925), and `n +<- "q"` is E0914 (the twin E0925).
    E0806 (a bool target) and E0857 (a target that is not one location) are a
    compound's own codes. The unfolding keeps what a compound means beyond its
    value: the target is evaluated once (`buf[next()] +<- 1` calls `next()` once) and
    an `atomic` target stays one read-modify-write, so the lowering records the target
    as one location for render to read.

## Architecture

### The two inputs must be total before a pure check can exist

1. **The value's type.** `OperandTyper` returns null for a function binding
   (`boundValue`, `case "function": return null;`). Every rule skips null, so D1 reaches
   gcc. The fix is that the typer types a function value as its ADR-029 callback type.
   `FunctionReference.ofValue` then stops being a second decider of "which function is
   this value", and its callers read the type. Neither #1760 nor #2115, the two
   references in the typer, ruled that a function value has no type. Both kept the
   behavior that was there before them.
2. **The place's type.** `ValuePositions` settles a destination (`IOperandType`) for every
   place except a callback type and a `string<N>`. Rules for those read
   `position.typeText` instead, so there are two sources for one fact. The destination is
   settled for them too, and the `typeText` readers move to it.

### `ValidTypeAssignment`, the one decision

`ValidTypeAssignment` is a static class in `src/cnx/utils/`. It reads only its arguments, which makes
it pure. Facts it needs that rules look up today through the context are put on
`IOperandType` where the typer computes them: is it a struct and which one (header
typedef and tag unified), is it a declared pointer or handle, is it a callback type and
of which function.

```ts
ValidTypeAssignment.judge(value: TTypeAssignmentValue, place: IOperandType): TTypeAssignmentVerdict
```

- `TTypeAssignmentValue` is a typed value (`IOperandType`, with its form, so a literal can be judged
  by its value), or a reason the value has no type.
- `TTypeAssignmentVerdict` is `same`, `converts`, or `rejected` with the code and the facts its
  message names.
- **Question 1, `same`:** equal identity. That means equal kind, the settled C name, equal
  dimensions, equal `string<N>` capacity, and, for a callback, the same function. A
  literal has no type, so it always goes to question 2. The five existing same-type tests
  (E0971, E0428, E0880, E0940, E0866 elements) become this one test. Any case where they
  disagree with it is reported on #1498 before it is changed.
- **Question 2, `converts`:** ADR-024's conversions, in one table:
  - widening within a category;
  - a literal that fits;
  - string capacity growth;
  - an integer into a whole bitmap;
  - a bitmap into an integer, converted as an unsigned integer of the bitmap's width;
  - a plain function into a callback slot of its signature;
  - a contextually typed struct or list literal.
    Every other pair is `rejected`, and the row names the code: an existing code where one
    already owns the pair, so no manifest row changes code; one new code for D1–D3 and
    D9, the pairs between which no conversion exists.
- **An unknown type is decided, never skipped:**
  - **A header value cnx cannot read** (an unreadable macro, the three shapes #1788
    defers) is `converts` with reason `left to C`. ADR-024 decides this: "Beside any
    other operand it is left to C, as before".
  - **A cnx value the typer did not type** is an internal invariant failure. It is a
    compiler defect, and it fails loudly rather than passing.

**Tests:** a table-driven unit test enumerates every (value kind, place kind) pair of the
spec table, both questions and every unknown reason. A per-file coverage threshold of
100% on `ValidTypeAssignment.ts` in the vitest config makes the coverage claim a gate rather than a
reading.

### One judge for every landing site

A single 2.1 step walks the `ValuePositions` sites. It asks `ValidTypeAssignment.judge` once per value
leaf, unwrapping ternaries and parentheses once (`NumberPointerConversion.landing` is the
candidate for that one unwrapper), and reports the verdict. It runs before the
constness steps, so a file-scope initializer gets its type question asked (E0909 today
halts first).

The type decisions in the rules listed on #1498 move into `ValidTypeAssignment` one family at a time,
and each family's own unwrapper and return loop is deleted with it.

### A compound assignment, unfolded in 1.2 (Step 3a)

`t op<- e` reaches every pass as ADR-024 states it, `t <- t op e`: the
assignment's `value` is the binary `t op e`, evaluated at the target's type.
What a compound means beyond its value is one fact on the assignment, the
operator it was written with, read only where that meaning is the subject:

- **The target is one location, read once and written once.** Render evaluates
  it once (`buf[next()] +<- 1` calls `next()` once) and an `atomic` target
  stays one read-modify-write (ADR-049).
- **ADR-007's and ADR-035's E0857**: a compound on a target that is not one
  storage location (a bit subscript, a slice, a whole array, a string) is
  rejected, because no single location is read and written. That is a rule
  about the target, so it stays.

Every rule about the value -- its type, its operands' categories (E0810, E0925,
E0807), its constness and initialization -- reads the unfolded `value` and
does not branch on the operator. A compound's own codes for a value rule go:
`b +<- 1` on a bool is the twin's E0807, not E0806. Before the change, each
compound fixture is run beside its twin; after it, the two give the same
diagnostics, except E0857 and the wording that names the operator written.

#### The contract, so the compiler lists every reader

`IAssignmentSyntax.operator` goes. In its place:

- `value` is the unfolded `t op e`, a binary whose left operand is the
  target's own node, because the one location is read and written and its
  subscripts are evaluated once. Its right operand is `e` itself, with no
  synthetic parentheses, so a fact 2.1 keys on `e` is the fact render asks
  for. A read of the target that is a second node -- first a second
  lowering, then a copy holding the target's root and subscripts -- was
  measured and dropped: each walk met the subscripts twice (E0854 and E0886
  reported twice), or never met the target as a write (E0977 silent on
  `x.memory_bit_length +<- 1`).
- `compound` is null for `<-`, or `{ operator, binary, operand,
operatorSpan }`: the operator written and `e`. Render reads it to emit
  `t op= e`, the single-evaluation temp and ADR-049's read-modify-write loop
  from the one location; ADR-007's and ADR-035's E0857 read it for the
  target. A diagnostic's wording may ask whether a level is a compound's
  value, so E0810's help does not tell anyone to cast a target. A rule about
  a store (a string copy, a slice, a character write, a whole array) skips a
  compound, which E0857 has already judged. Nothing else may.
- 2.2 and 2.3 read `e` through `WrittenOperand.of(site)`, and walk a
  declaration's parts as written (`DeclarationParts.of(..., "written")`:
  the target and `e`). 2.1 walks them as judged: a compound's parts are its
  operation alone, which holds the target once. 2.1 places the target as a
  target after the operation, and `ProgramAccesses.reads` counts a
  compound's target as read, the one place that says a compound reads it.
- A compound whose target E0857, E0977 or E0886 rejects gets no operand
  complaint first (#2079 review round 2), but for a field typed by an enum,
  whose compound is E0925 (ADR-034, #2583).
- E0857 is a target rule, so its step runs before the operand steps (shift,
  Rule 10.1, Rule 10.4): a target that is no one location is reported once,
  and the operation built on it reaches no operand rule.
- One decider each: a compound's evaluation is its operation's
  (`Evaluations`), and so are its whole-bitmap operation and computed type.
  The compound halves of E0805, E0806, E0810, the integer rule and the
  division-by-zero check are deleted; the operation's level is judged
  instead. E0806 retires: `b +<- 1` on a bool is E0807, as `b <- b + 1` is.
  `m +<- 1` on an enum becomes E0925, as `m <- m + 1` already was (ADR-017);
  that is the compound half of #2264, whose bit-index half stays open.
- A float operand of a whole-bitmap operation stays accepted: ADR-034 says
  "A float operand is not converted", and that "a compound assignment is
  written as its form written whole is". So `flags *<- ratio`, E0891 before
  the unfold, compiles as `flags <- flags * ratio` does. Making the mix
  E0810 is #2684, which changes ADR-034 and is the owner's call. A commit
  that made it E0891 was dropped before it was pushed, because it went
  against ADR-034 and against two fixtures that pin the accepted behavior.

`tsc` then names every reader of the operator. Each is moved to `value` or
to `compound`, and a reader that moves to `compound` says which of those
two rules it is. A hand-written `t <- t + e` has `compound` null, so it is
never made atomic or a `for` step by the unfold.

Steps: (1) a script runs every compound operator against every target shape
beside its twin, on the build before the change; every difference is either
an ADR's target rule or a defect, and one no ADR decides is the owner's
question. (2) The unfold lands with the rendered C byte-identical and only
the diagnostic moves the sweep listed. (3) Any rendered-C change is its own
commit, re-run after the update.

#### Open from the extended measurement (17864 cases, baseline 5c01b6a96)

INTERNAL 0, double reports 0. 162 cases where cnx exits 0 and the compiler
rejects the C, among them 18 C-mode arguments to a by-reference bitmap
parameter `take(Bm p)`: a char literal or a sum renders `&value` from an
integer, an array element, a struct field or a parenthesized `u32` renders
`&` of another type, and a bit, a bit range or a bitmap field renders `&` of
an rvalue. They belong to Step 4, with the rest of the 162.

## Landing order (one PR; each step is a commit with the suite green)

| Step | What lands                                                                                                                                                                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | This plan and the measurement script, plus the failing fixtures for #1498's definition of done. Each `test-error` fixture has a separate compiling control fixture, because a `test-error` fixture is never compiled (how #1498 arose).                       |
| 1    | The two total inputs: a function value typed as its callback type, and a settled destination for callback and `string<N>` places.                                                                                                                             |
| 2    | `ValidTypeAssignment`, its exhaustive table test and the 100% coverage gate. Then the one judging step, which closes D1–D9 and #1498's boxes.                                                                                                                 |
| 3    | Migrate the existing families one at a time: struct (E0971), enum (E0428), string (E0914/E0923), integer (E0868/E0869/E0891/E0945), pointer and handle (E0969), array (E0866), callback (E0879/E0880). Each one deletes its own unwrapper and same-type test. |
| 3a   | Order of operations (owner ruling 2026-12-20): a cast's own check moves out of `ValidTypeAssignment`, and 1.2 unfolds every compound assignment. `ValidTypeAssignment.judge(value, place)` takes no landing argument.                                         |
| 3b   | The facts `ValidTypeAssignment` reads move onto `IOperandType`, where the typer computes them once. The measurement table must not change.                                                                                                                    |
| 3c   | The remaining families: integer, array (E0866), callback (E0879/E0880).                                                                                                                                                                                       |
| 4    | The two codegen defects.                                                                                                                                                                                                                                      |
| 5    | Re-run the measurement. Expect no HOLE in either mode. Every same-type control and every by-design row stays accepted.                                                                                                                                        |

**Gate before Step 2's migration:** prototype the judging step and run the whole suite.
Unifying changes which code wins where two rules overlap today (string, struct or handle
→ enum: E0428 vs E0914/E0971/E0969), and that touches `.expected.error` files and the
diagnostic manifest's `code-removed` gate. The count is measured and recorded on #1498
before any snapshot moves.
