# Changelog

All notable changes to cnx will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- **A call to a name two kinds of header declare is judged against every overload.** In a
  C++ run, with `void fill(void);` in a header cnx reads as C and `void fill(uint32_t *out);`
  in one it reads as C++, `fill(fixed)` with a read-only `fixed` exited 0. cnx wrote
  `fill(&fixed)` for the second overload and judged the call against the first alone, so no
  E0900 was reported, and g++ rejected `const uint32_t *` for `uint32_t *`. The overloads a
  call is judged against are now the ones its argument is written for: every header's,
  counted together. The call is E0900. What such a call gives is read the same way: with
  `float *grab(void);` in the C header and `uint8_t *grab(int which);` in the C++ one,
  `sum(grab(1))` for a `const uint8_t cells[4]` parameter was a false E0895, "'grab(1)' is
  float\*", where C++ calls the second overload. cnx now reads no one type of a call whose
  overloads return different ones, and leaves the pick to C++ (E0896's warning).

- **A name C++ overloads share is compared, and lands behind a ternary, as the function its
  type picks.** In a C++ run, `clock.ticks = pick`, where a header declares `pick(void)` and
  `pick(int)`, exited 0, and g++ rejected the generated C++: "assuming cast to type
  'uint64_t (\*)()' from overloaded function". So did
  `clock.ticks <- (early = true) ? pick : other;`: "overloaded function with no contextual
  type information". C++ picks an overload by the place a name lands in, and by nothing for
  an operand of `==` or an arm of `?:`. cnx now writes the cast that picks,
  `static_cast<uint64_t (*)(void)>(pick)`, to the type of what the name is compared with or
  of the place the ternary lands in, for overloads of a header it reads as C and of one it
  reads as C++. A name that lands in a place itself is written as before. A comparison where
  nothing has one function type cnx reads to pick by, such as two such names
  (`pick = choose`), is E0978, and a name none of whose overloads is of the type it is
  compared with is E0879. g++ rejected both before. The overloads of a name are counted over
  every header of the run together: a name a header read as C and one read as C++ each
  declare, with another parameter list, is two functions and is cast. Where a ternary with
  such a name in an arm lands in a place cnx reads no function type of, a variable, a
  parameter or a field that a header read as C++ declares, nothing picks the function, and
  the arm is E0978. cnx wrote the bare name there, which g++ rejected.

- **A function lands in a header struct's field whose type cnx does not read.**
  `holder.slot <- tick;`, where a header cnx reads as C++ declares
  `struct Holder { hook_t slot; };`, was "E0978: Cannot assign function 'tick' to : a
  function is not a value of any other type", with no name for the place. cnx reads no type
  of that field, so what lands in it is C++'s to judge, as for any header type cnx does not
  read. The assignment is now written as it is.

- **A typedef that GCC's `mode` attribute types is no longer read as the type its specifiers
  spell.** avr-libc declares every `<stdint.h>` name as
  `typedef unsigned int uint8_t __attribute__((__mode__(__QI__)));`: the attribute gives the
  width, and the specifiers say `unsigned int` (or `int`) for all of them. cnx followed each
  typedef to its specifiers, so on an AVR target `uint8_t`, `uint16_t`, `uint32_t` and
  `uint64_t` were one type wherever a pointer's type was compared. With
  `extern uint8_t *bytes;` and `void fill(uint32_t *out);` in a header, `fill(bytes)` under
  `--target atmega328p` exited 0 with E0896's warning alone, where every other target
  reported E0895; avr-gcc compiles the call with a warning, and `fill` writes four bytes
  through a pointer to one. On every target, a header's own
  `typedef unsigned int small_t __attribute__((__mode__(__QI__)));` was a `u32` to cnx, so
  `u8 level <- small_level;` was a false E0869, and a `small_t *` passed for a `uint8_t *`
  parameter a false E0895. A typedef or `using` alias written with the
  attribute, in a C header or a C++ one, now records no type: its chain ends at its own
  name, a `<stdint.h>` name is the type the compiler's macros give it, and a value of any
  other such typedef is left to the C compiler. The header cache is renewed, since an entry
  written before holds the spelled type.

- **A C header's `typeof` of a type name no longer loses the declarations behind it.** GNU
  C's `__typeof__` takes a type name as well as an expression, and the C grammar read an
  expression alone. With `unsigned int first(__typeof__(int) which);` in a header, the parser
  gave up inside the brackets, and its recovery dropped every declaration behind that one: a
  call of a function the header declares further down was E0422, "called before definition".
  Both operands are read now, under `__typeof__`, `__typeof`, `__typeof_unqual__`, GNU C's
  `typeof` and C23's `typeof_unqual`. The last two stay names where C99 reads them as
  names: `int typeof(int value);` still declares a function. A type specifier with an operand in
  brackets also keeps the operand's words apart: `_Atomic(unsigned int)` was recorded with
  its two words joined into one. The header cache is renewed.

- **A C header keeps the declarations behind one the parser cannot read.** A header for C
  and C++ often declares something for C++ alone under `#ifdef __cplusplus`, and cnx reads
  every branch of a header. With `unsigned int take(int &which);` in it, which the C grammar
  does not read, the parser's recovery invented the `{` of a function body behind the
  declaration and read the rest of the header as that body. For C++ output, where that
  declaration is there after preprocessing too, a call of a function the header declares
  further down was E0422, "called before definition"; a `static_assert` between two
  declarations did the same. The `}` that closes an `extern "C"` block ended the header the
  same way, so a second block, or a declaration behind the first, was lost. No body is invented now: the declaration ends at its `;`, or
  behind the body it does have, and the brackets of an `extern "C"` block are read for what
  they are. The header cache is renewed.

- **A C++ header's `__typeof__` no longer loses the declaration that holds it.** The C++
  grammar had no rule for GNU's keyword for the type of a type name or of an expression, so
  `uint32_t twice(__typeof__(uint32_t) value);` in a C++ header declared nothing, and a call
  of `twice` was E0422. A class with such a member took every declaration behind it too. A
  variable declared `extern __typeof__(1UL + 1UL) total;` was recorded as a variable named
  `__typeof__`. The keyword is now read as a type specifier in the four spellings that are
  keywords in every mode of the compiler (`__typeof__`, `__typeof`, `__typeof_unqual__`,
  `__typeof_unqual`); `typeof` alone is a name under `-std=c++NN` and stays one. The words of
  a type that stands in brackets are kept apart, a template argument's included
  (`std::vector<unsigned long>`, which was recorded with its two words run into one).

- **A function is compared only with a function of its own type.** `clock.ticks = sink`,
  where `sink` is not of the callback's signature, reached C as a comparison of two pointer
  types, and `clock.ticks = 5` as a comparison of a pointer with an integer: each a g++ error,
  a gcc warning, and never true. cnx did not check the comparison at all. A comparison (`=`,
  `!=`) now holds a function, or a value of a function type, to what a landing does, in every
  arm of both operands, a ternary's included. Another signature is E0879. A number is E0978;
  `C_NULL` is still the null check of a C function pointer. A named callback type beside a
  value of another callback type (`pair.first = tickB`, where `first` is a `tickA`) is E0880,
  since the value never holds that function; two values of two callback types stay comparable
  (`pair.first = pair.second`), since both can hold one plain function. A function beside a
  ternary of places (`((early = true) ? a.tick : b.tick) = millis`) is compared as the
  function the places were given, as it already was beside one place. A program that made one
  of these comparisons is rejected where it compiled as C with a warning.

- **A C function is a callback wherever its numbers are the callback type's, however C spells
  them.** `unsigned long millis(void)` was E0879 in a `u32 tickSource()` slot under a compiler
  that makes `uint32_t` an `unsigned int` of the same 32 bits (the ESP32 Arduino core's xtensa
  gcc 8.4), though `u32 now <- millis();` was accepted there: E0879 compared the two C function
  types, and C tells `unsigned long (*)(void)` from `unsigned int (*)(void)`. The same held the
  other way round on ARM and AVR (`unsigned int clock32(void)`), for a cnx function given to a
  C function-pointer parameter (`void received(i32 count)` for `void (*)(int)`, the shape of
  `Wire.onReceive`), and for a C function given to a C function pointer. A number passed or
  returned by value is now compared as the cnx number it is: its width and sign, or its floating
  width. Where the compiler takes the two spellings as two C types, the C puts no converted
  pointer in the slot (MISRA C:2012 Rule 11.1; a call through one is undefined, C11 6.3.2.3p8).
  It writes a function of the slot's type that calls the function, each such number cast, and
  the slot holds that function. The written function has one address in the program, so what
  one file attaches another can detach: it is `static inline` where one C file names it, and
  where more than one does, the first of them defines it and declares it in its header. A
  place compared with the function it was given (`clock.ticks = millis`) is compared with the
  written function. A number of another width or sign is still E0879, and so is one behind a
  pointer or in an array, which is not passed by value. A value that holds a pointer to a
  function (a variable, a field, a parameter) names no function to call, so it is still E0879
  where the C types differ, as is a name that C++ overloads share, and a function with a part
  cnx cannot tell to be the slot's own (a pointer to a function spelled another way).

- **A plain `asm` in a C header no longer hides what follows it.** The C lexer skipped from any word
  that starts with `asm` to the next `}`, a rule meant for an `asm { ... }` block. So
  `static inline void pause(void) { asm("nop"); }` took the function's closing brace with it, and
  the declarations behind it were never read: a call to one of them was a false E0422, and a
  function of the header passed as a callback stopped cnx with an internal error. A name such as
  `asmCount` did the same, as did `asm volatile("" ::: "memory");`, which is in the Teensy 4 core's
  `imxrt.h`, so no function of `Arduino.h` behind it was known. Inline assembly is now read by a
  rule of the grammar, as a statement and between declarations, in the spellings `asm`, `__asm__`
  and `__asm`, with its qualifiers. What stands in its brackets may be any text whose brackets
  close, so a macro may be a label or part of a template: `int first(int a) __asm__(LABEL);`.
  `asm` is the keyword only where assembly can stand and follows it. Elsewhere it is the name that
  C99 allows, as in `int asm(void);`, `values[asm("pattern")]` and `struct asm { int value; };`.
  In a C++ header, a declaration with an assembler label (`int next(void) asm("next_label");`) is
  no longer lost.

## [0.5.1] - 2026-12-31

### Added

- **`cortex-m23` is a target** (ADR-049, #1811). The ARMv8-M Baseline core has
  32-bit words, LDREX/STREX and no BASEPRI, and compiles with
  `thumbv8m.base-none-eabi` (`cortex-m23`).
- **A function can return a callback type** (ADR-029, #1945). `helperFn choose()` with
  `return helperFn;` compiled, but the generated C declared it `helperFn choose(void);`, with the
  function's name as the type, which the C compiler refuses. The `.c` and the `.h` now return the
  type's typedef: `helperFn_fp choose(void);`.
- **`cnx serve` reports a function's parameters and locals** (#2878). `parseSymbols` sent only what
  a file or a scope declares, so an editor could not tell that `level` in the body of
  `u32 doubled(u32 level)` is the parameter and not a scope's `level`. Each parameter is now a
  symbol of the kind `parameter`, and each local, a `for` loop's variable included, one of the kind
  `local`. Each has its `type`, its `line` and `column`, and as `parentId` the function that
  declares it. `visibleIn` is the part of the source in which the name is seen, and
  `declarationExtent` is the whole declaration, behind which the name starts to mean it. The `id`
  ends in the position, as in `doubled.level@6:16`, since two blocks of one function can declare the
  same name. An array has its sizes in `arrayDimensions`.

### Changed

- **`atomic mut` and `atomic volatile` are allowed** (ADR-049, ADR-064, ADR-071, #2820). `atomic`
  implies `volatile` and `mut`, and either may now be written beside it as the explicit spelling,
  as `clamp` may be written where it is the default: `atomic mut u32`, `atomic volatile u32` and
  `atomic volatile mut u32` each declare exactly what `atomic u32` does and generate the same C.
  E0889 and E0919, which rejected them, are retired. An `atomic` local or private scope member that
  nothing writes is still E0899, whose help now asks for a `mut` written beside it to go too.
- **A call with a wrong number of arguments is E0982** (#2825). For a function `add` of two values,
  `add(1)` is "'add' takes 2 arguments, not 1". With too many arguments cnx stopped with an internal
  error, and with too few it wrote C that does not compile. E0982 judges calls to cnx functions,
  calls through a callback or a C function pointer, and a C header's functions when cnx writes C. It
  is silent where the count is not certain, as past the fixed parameters of a variadic function, for
  a function declared with `()`, and where a macro may stand for the function or an argument;
  `docs/error-codes.md` lists every such call.
- **An assignment to what is no variable is E0981** (ADR-017, #1626, #2825): a function, an enum or
  its member, a scope. `next <- 1;` where `next` is a function stopped cnx with an internal error,
  and the C compiler refused `Color.RED <- Color.GREEN;`.
- **An enum member or a function of a C++ header is no argument for a `mut` parameter** (#2825). It
  is E0915, as cnx's own enum member is. The parameter's write was lost without a word, and g++
  refused only an enum member passed to a `mut u32`.
- **A header's enum constant is not compared with a cnx enum** (ADR-017, #2825). `kind = HIGH` is
  E0434, as `kind = 1` is; the C compiler warned.
- **An element of a C struct's array of function pointers is held to the rules of a single C
  function pointer** (ADR-046, #2825). `table.steps[0](1);` needs a check against `C_NULL` first
  (E0908), its result must be used (E0708), a function assigned to the element must have its type
  (E0879), and the element is cleared with no number: `table.steps[0] <- 0;` is E0978. The rules for
  a pointer argument hold as well: E0381, E0899, E0900, E0969 and the warning E0896.
- **`choose(3)(4);` is E0908 when the header writes the returned pointer's type out** (ADR-046,
  #2825), as `uint32_t (*choose(uint32_t n))(uint32_t code);` does. It was E0908 already where the
  type is a typedef's. Store what `choose(3)` returns and check that: `step_t step <- choose(3);`
  was a false E0978 for such a header.
- **An array with a size in a C function pointer's list is held to what an array parameter is**
  (#2825). For `void (*fill)(uint8_t bytes[8])`, a read-only array or a C pointer to `const` is
  E0900, a ternary of two arrays is E0915, and a function of another type in the pointer is E0879. A
  number, an enum constant, a macro, an array of another size or element type, and `pointer + 1` are
  E0866: cnx has no pointer arithmetic (ADR-006). So is a ternary of a pointer and an array where
  the function writes, and an array that the header declares with a typedef of an array of pointers.
  A C pointer to another type or to `volatile`, or a `void *`, is E0895.
- **A `case` label that is a constant is the constant, also when the switch's enum has a member of
  its name** (ADR-025, ADR-057, #2825). With `Kind busy <- Kind.off;`, `case busy` was the case of
  `Kind.busy` and is now the case of `Kind.off`. cnx cannot tell which one the program means, so
  look for such names. A constant that holds no member of the enum is E0424, and one whose member
  another label names is E0713. `case idle` beside `case Kind.idle` is E0713 too (#2067), where the
  C compiler refused it or cnx counted one member as two (E0714).
- **A header's enum constant that has the name of a member of a cnx enum is no argument for a
  parameter of that enum** (ADR-017, #2825). `take(busy)` is E0424 and names `Kind.busy`; cnx stopped
  with an internal error.
- **A parameter of a C function type is not called under a header function's name** (#2825). With
  `typedef uint32_t step_fn(uint32_t value);`, a call of a parameter `step_fn next` was E0422,
  unless the header has a function `next` too: then cnx took it for a call of that one. It is E0422
  in both cases. Declare the parameter with a typedef of a pointer to the function. The same holds
  for a parameter with a C++ header's type that C++ can call: a `std::function`, a class with an
  `operator()`, and an alias of a function type or of a pointer to one. cnx calls none of these, nor
  a typedef of a pointer in a C++ header. Call the value in a function of the header, or give the
  parameter a cnx function's name as its callback type (ADR-029).
- **A header function that returns a function pointer is held to its own parameters** (#2825). cnx
  read the parameters of the function it returns, so a value too wide for one of its own (E0868,
  E0869) and a number for a pointer (E0969) passed.
- **A result that a callback returns must be used when a `void` function has the callback's name**
  (ADR-070, #1821, #2825). `tick(3);` through a parameter `tick` was judged by the function `tick`.
  So must the result of a C function pointer whose parameter list is a typedef of `void`, `(VOID)`.
- **A C++ class, function or type behind `__attribute__((...))` or `__declspec(...)` is read**
  (#2825). cnx skipped such a declaration without a word, and none of its rules applied to it. A C
  struct, union or enum with an attribute before its tag, or before a member, keeps its members too.
- **cnx starts faster** (#2840). A launch no longer does work that its program does not need: the target
  catalog comes already parsed with the package, the help's list of targets is written only when the
  help is printed, a parser's tables are built when that parser is first used, and a compiler is
  asked about itself only when a C or C++ header needs the answer. The generated code is the same.
- **`engines` names the Node.js versions that cnx starts on** (#2840): `^20.19.0 || ^22.12.0 || >=23`. It
  promised Node 18.20, where cnx 0.5.0 stops at once, because its option parser needs Node 20.
- **A function, a whole array or a string in a number's place is E0978** (ADR-024, ADR-029, #1498).
  `u32 n <- helper;`, where `helper` is a function, compiled, and C stored the function's address in
  the number. So did `u32 whole <- table;` for an array `table`, the casts `(u32)table` and
  `(u32)name` for a string `name`, and `(string<16>)name`. Each is E0978 now, wherever a value
  lands: an initializer, an assignment, a `return`, an argument, a struct's field, a list's element
  and a ternary's arm. Call the function (`helper()`), name one element (`table[0]`), or assign the
  value to a `string<N>` with no cast. A function in a compound assignment, `total +<- helper`, is
  E0925.
- **A place of a function type takes only a function** (E0978, ADR-029, ADR-040, #1498). With a
  callback type `handler`, `handler h <- 5;` and `call(count)` for a `u32 count` compiled, and so
  did `onTick <- 5;` for an `ISR onTick`. C made a function pointer of the number, and the C
  compiler only warned. Each is E0978 now. A number passed for a C function's function-pointer
  parameter, `on_done(0)`, was E0969 and is E0978 too.
- **A C header's function pointer is a function value** (ADR-029, #2065, #2543). For a struct's
  field `float (*read)(int32_t channel)` and a variable `uint32_t (*g_operation)(uint32_t)`,
  `u32 x <- drv.read;` and `drv.read <- 5;` compiled. Both are E0978, for a variable whose type is
  a typedef too. `drv.read[0, 8]` wrote `((drv.read) & 0xFFU)`, which the C compiler refuses, and is
  E0856. `drv.read.type_bit_length` is E0867.
- **An integer, a bool, a character or an enum value needs a cast to become a floating value**
  (E0945, ADR-024, #1498). `f32 ratio <- count;` for a `u32 count` compiled, and cnx wrote the cast
  itself: `(float)count`. So did a bool, an enum value and `'a'`. Write `(f32)count`. A plain number
  still takes the floating type of its place: `f32 one <- 1;`.
- **An `f64` value needs a cast to become an `f32`** (E0959, ADR-024, #1910). `f32 alone <- wide;`
  for an `f64 wide` compiled, and C rounded the value with no message. It is E0959 wherever a value
  lands, and so is an `f64` operand of an operation that runs at `f32`: `gain * wide` and
  `total *<- wide`. A number written `2.5f64`, a header's `double` variable and a floating macro
  whose numbers lack the `f` are `f64` too. Write `(f32)wide`, which rounds to the nearest `f32`.
  `gain * 0.1` is accepted: a plain number takes the type of its place.
- **A whole bitmap converts as the unsigned integer that holds it** (ADR-034, ADR-024, #1498). With
  a `bitmap8 Byte` and a `bitmap16 Word`, `i8 s <- byte;` and `u8 n <- word;` are E0869, and so is
  the cast `(u8)word`. `bool b <- byte;` and `f32 f <- byte;` are E0945, as is a bool written to a
  whole bitmap. A floating value written to one is E0891. Each of these compiled. `u8 h <- byte;`,
  `(u16)byte` and `(f32)byte` are accepted.
- **More values are held to their category** (E0945, ADR-024, #1498). `safe_div` and `safe_mod`
  return a bool, so `u32 divided <- safe_div(quotient, a, b, 0);` is E0945. An element count is no
  bool: `bool full <- table.type_element_count;`. A character of a string literal is a character:
  `u8 letter <- "hi"[0];`. Each of these compiled.
- **A compound assignment on a `bool` is E0807, and E0806 is retired** (ADR-024, #1498).
  `flag +<- 1` is the operation `flag <- flag + 1`, whose bool operand is E0807 like any other. The
  message is "Operator '+<-' is not valid on a bool".
- **`ISR` or `cstring` written in a file whose header declares that name is E0979 or E0980**
  (ADR-040, ADR-046, #1498). Both are built-in types of cnx. With `typedef void (*ISR)(int);` in
  an included header, cnx wrote its own `ISR` typedef beside it, and the C compiler refused the two
  as conflicting types. A header's `cstring` replaced cnx's with no message. Rename the header's
  declaration, or write the name only in files that do not include that header. A file that
  includes the header and does not write the name is accepted.
- **A function given to an `ISR` must be a `void` function with no parameter** (E0879, ADR-040,
  #1498). `handler <- counted;` for an `ISR handler` and a `u32 counted()` compiled, and the C
  compiler warned.
- **An array copied or passed into an array of another element type is E0866** (ADR-014, ADR-035,
  #1498). With two enums `Color` and `Mode`, `Mode[2] modes <- colors;` for a `Color[2] colors`
  compiled, and so did `takesModes(colors)` and a `return` of the array. The same holds for arrays
  of two bitmap types.
- **A read-only array passed to a C function that may write its elements is E0900** (ADR-071,
  #1498). For `void fill_names(const char *names[2]);`, `fill_names(fixed)` with a read-only
  `cstring[2] fixed` got only the warning E0896, and C wrote the array. Declare the array `mut`.
  `uint32_t count_names(const char *const names[2]);` writes no element and still takes it.
- **The result of a call through an element of a C array of function pointers is held to its type**
  (E0869, ADR-024, #1498). For `extern int64_t (*g_readers[2])(void);`,
  `i32 narrowed <- g_readers[0]();` compiled and C narrowed the value with no message.
- **A framework file's calls of a function are not credited where the file may mean something else
  by the name** (ADR-015, #2769). cnx credits a framework's call of `setup()` only where the file
  can mean nothing but the program's function by that name. cnx 0.5.0 credited the call in `main()`
  also where another function of the file stores the name as a value (`whenStarted = setup;`) or
  names it in a `try` block, where the file declares an overload and calls it by the plain name,
  where another function calls it with another number of arguments, and where the block of the call
  defines a class, struct, union or enum of the name first. Such a file's calls of the name are not
  credited now, so a variable that only `setup()` defines is E0381 where `loop()` reads it. Give the
  variable an initializer where it is declared.
- **E0381's help names the framework call that is not credited, and the reason** (ADR-015, #2769).
  Where a framework function calls the function that defines the variable and cnx does not credit
  that call, the error had no help. It now reads "'main' in core/main.cpp calls 'setup', which
  defines 'count', but that call is not credited: the call passes 1 argument, and 'setup' takes 0
  arguments". The other reasons are that the file uses the name in a way cnx does not follow, that
  it declares a function of its own by the name, that the call reaches a parameter or a local, and
  that the function is private to its file. The help of a function that nothing starts names the
  file too: "core/main.c uses its name in a way cnx does not follow", where it said "a file the
  build compiles".
- **A value of a function type is held to the function type of its place, wherever it lands**
  (E0879, E0880, ADR-029, #2781, #2544). cnx judged a function's name in some places only. A
  `return` and an array's element are judged now, and so is a value of a callback type:
  `onAlarm fromByte <- byte;` for a `byte` of another callback type is E0879, and
  `onAlarm fromFault <- fault;` for a `fault` of a callback type that a struct's field has is
  E0880. The same holds across C: a C function for a C function-pointer typedef
  (`take_handler(wrong_text)`), a cnx function for a C variable of a function-pointer type or for
  a parameter written `void (*handler)(uint32_t code)`, a cnx callback value for a C typedef, and
  a C function pointer for an `ISR`. Each of these compiled, and the C compiler warned. E0879
  names a value by its type: "Value 'byte' of type 'onByte' does not match callback type
  'onAlarm'".
- **A C function is held to the C type of a callback that returns a `string<N>`** (E0879, ADR-029,
  #2776). In C, a callback type that returns a `string<16>` is a function that fills a `char[17]`.
  `labeler.name <- fill_name;` for `void fill_name(char out[17]);` was a false E0879 and is
  accepted. `const char *other_name(void);` in its place compiled, the C compiler warned, and it is
  E0879 now.
- **A whole array in a struct's place and a string literal in a function's place are E0978**
  (ADR-024, ADR-029, #1498, #2776). `Point p <- bytes;` for a `u8[2] bytes` compiled, and the C
  compiler refused it ("invalid initializer"). `handler h <- "go";` for a callback type `handler`
  compiled too, and so did an `ISR` given a string literal.
- **A pointer passed to a C pointer parameter must point to the parameter's type** (E0895, #2774,
  #2777). A C function pointer or a handle goes as it is, or by its address to a parameter one
  pointer deeper, and is E0895 where the types differ. With
  `typedef uint8_t (*Callback)(int32_t, const char *);` and
  `typedef uint8_t Other(int32_t, char *);`, one `const` apart, `take_other(handler)` for
  `void take_other(Other **slot);` compiled. So did a `Dev` handle, and a header's `Dev *` variable,
  passed for a `Widget **`. The C compiler warned.
- **In C++, a pointer that no overload of a function takes is E0895** (#2783). With
  `pick(Widget *)` and `pick(Dev *)` in a header, `pick(g)` for a `Gadget` handle compiled, and g++
  refused it ("no matching function for call to 'pick(Gadget\*&)'").
- **An array passed for a C function's array parameter must have its shape and element type**
  (E0866, ADR-035, #2776). For `void take8(const uint8_t data[8]);`, a `u8[4]`, a `u32[8]` and a
  single `u8` each compiled, and C read eight bytes through what it got. Each is E0866. A parameter
  with no size, `const uint8_t data[]`, takes an array of any size.
- **A string passed for a C `char[N]` parameter must be stored in N bytes** (E0866, #2776). For
  `void label_of(const char name[16]);`, C may read all 16 bytes. `label_of(brief)` for a
  `string<7> brief`, stored in 8 bytes, and `label_of("ab")` compiled. Both are E0866. A
  `string<15>` is accepted. A `cstring`, whose storage cnx cannot count, is left to C.
- **A list is no argument where a C function may write the elements** (E0915, #2205).
  `c_fill([1, 2, 3, 4])` for `void c_fill(uint8_t buf[4]);` wrote `c_fill({1U, 2U, 3U, 4U})`,
  which the C compiler refuses. It is E0915, because the write would be lost. Pass a `mut` array.
- **A string literal cannot land where C may write its characters** (E0900, ADR-046, ADR-071,
  #2205). `c_poke("ab")` for `void c_poke(char *text);` got only the warning E0896. It is E0900
  now, and so is a literal for a C struct's `char *` field and for a C `char *` variable. A
  `const char *` takes the literal.
- **A read-only array parameter of C strings or handles is written `const char* const names[2]`
  and `Dev* const devices[2]`** (ADR-071, #2205). cnx wrote `const char* names[2]` and
  `const Dev* devices[2]`, and `const const char* names[2]` in a callback type's typedef. C does
  not convert a `Dev*` array to `const Dev* devices[2]`, so a `mut Dev[2]` array passed to such a
  parameter got a C warning for an incompatible pointer type. The prototype and the typedef are
  written alike now. C code that includes the generated header sees the new prototype.
- **A subscript on a `cstring`, a struct or an opaque handle is E0925** (ADR-007, ADR-046, ADR-030,
  #1609). cnx read each as a bit index. `text[1]` on a `cstring text` wrote `((text >> 1U) & 0x1U)`,
  and `local[0]` on a struct or on a handle wrote `((local) & 0x1U)`. The C compiler refused all
  three. A C string is the pointer and not its characters, and a handle has no elements: pass
  each whole to the C functions that take it. Use one of a struct's fields.
- **A character of a string takes no second subscript** (ADR-045, ADR-007, #2357). `name[0]` on a
  `string<8> name` is a character, and a character has no bits to index. `name[0][1] <- 'a';` wrote
  C that does not compile. The same write to a struct's string field set one bit of the
  character, and the read `name[0][1]` shifted and masked it. Each is E0856. Cast the character
  first: `((u8)name[0])[1]`.
- **A function with a `cstring` parameter is given only to a C function pointer that takes
  `const char *` there** (ADR-046, ADR-029, #1609). With `typedef void (*bad_cb_t)(char *);`,
  `register_bad(onLog)` for a `void onLog(cstring msg)` passed, and the C compiler warned about
  the pointer's type. It is E0879, which names both types. Declare the C parameter
  `const char *`.
- **A callback's `mut` is held to its C type where the type takes a copy, and where it spells its
  pointer with a typedef or as an array** (ADR-071, ADR-029, #1609, #2146). A C function pointer
  that takes `uint32_t count` gets a copy, so a `mut u32 count` has no variable of the caller to
  write. `copy_count(bump)` for `void bump(mut u32 count)` passed, and cnx wrote a function that
  takes a pointer. It is E0879: remove the `mut`. The check was also missing for
  `void (*)(count_ref_t count)` with `typedef uint32_t* count_ref_t;`, and for
  `void (*)(uint8_t data[4])`. A read-only parameter there is E0879, and so is a `mut` one where
  the pointer is to `const`, as both were for a pointer written with its own `*`.
- **A `mut cstring` parameter is the function's own copy of the pointer** (ADR-046, ADR-071,
  #1609). `name <- other;` inside `void shout(mut cstring name)` changes what `name` is in
  `shout` only. In C++ it changed the caller's variable, since cnx wrote `const char*& name`. In C
  cnx wrote `const char** name` and passed the string itself, so the write went into the string's
  characters. Return the new string to give it to the caller. The generated function copies the
  parameter into a local, `cnx_copied_name`, and writes that (MISRA C:2012 Rule 17.8).
- **A variable given to a `mut cstring` parameter must have a value** (ADR-015, ADR-046, #1609).
  The function has a copy of the pointer and cannot give the caller's variable one. With
  `mut cstring local;`, `retitle(local);` passed, and `local` was a null pointer after the call
  too. It is E0381. Give the variable a value first.
- **A header is preprocessed in one start of the compiler where it took two** (#2882). For each
  preprocessor run that cnx keeps in its cache, it started the compiler once for the list of the
  files the run reads and once for the run's output. One start now gives both. cnx keeps that output
  when no file the run read was saved meanwhile, and starts the compiler once more when it cannot
  tell, as for the first run that reads a file. With an empty cache, a program that includes one C
  header started the compiler 14 times, and starts it 9 times. A run that fails costs one start more
  than before: a program whose header has an include that is found nowhere started the compiler 21
  times, and starts it 27 times. The generated C and the entries of the cache are the same.
- **A function given to a pointer to a C function type is held to that type** (ADR-029, ADR-071,
  #1601). A header may name a function type, `typedef void BeaconFunction(BeaconFrame *);`, and
  take a `BeaconFunction *handler`. cnx checked no function against it: a
  `void onFrame(BeaconFrame frame)` passed for it, and the C compiler warned about the pointer's
  type. It is E0879, as for `typedef void (*BeaconHandler)(BeaconFrame *);`. Declare the parameter
  `mut BeaconFrame frame`.
- **A global function that shares its name with a scope's function type keeps the ordinary rules**
  (ADR-057, ADR-071, #1601). Inside `scope Clock`, a parameter type `shape` names `Clock.shape`.
  cnx also took a global `void shape(mut Reading reading)` for a callback type, so its `mut` that
  nothing writes passed. It is E0899: remove the `mut`.
- **A file of a framework's build is preprocessed once for all the programs of a project** (ADR-015,
  #2884). In a project with a compile database, cnx reads every file that the build compiles, as the
  build's own command preprocesses it. The cache kept what each program made of a file, and not what
  the command printed, so the first run of every program started the compiler for every file of the
  build. What the command prints is now kept once, in `.cnx/cache/preprocess/`. With a build of six
  files, the first run of a second program started the compiler six times, and starts it not at all.
  With an empty cache the first program starts the compiler up to twice for each file, where it
  started it once. The cache holds the preprocessed text of each file of the build, so it is larger.
  The generated C is the same.
- **A number in an argument at a C++ overload set must fit the type beside it** (E0868, ADR-024,
  #2768). With `byteOrInt(uint8_t)` and `byteOrInt(int)` in a header and a `u8 raw`,
  `byteOrInt(raw + 300)` was accepted and written `byteOrInt(cnx_clamp_add_u8(raw, 300U))`. It is
  "Value 300 exceeds u8 range" now, as it is behind `...`. Write the type you mean on the number:
  `raw + 300u16`.
- **An argument is judged by its parameter where a C++ function only looks overloaded** (ADR-024,
  ADR-035, #2768). cnx judged no argument of a call that reaches more than one declaration. That
  left out a function that a header declares and then defines, a pair such as `at(uint16_t)` and
  `at(uint16_t) const` whose every overload declares the same parameter, and a function that only
  the header of another `.cnx` file of the run overloads. For `int byteTwice(uint8_t value);` with
  its definition below, `byteTwice(300)` was written `byteTwice(300U)`, and `store.at(70000)` was
  `store.at(70000U)`; g++ warned. Each is E0868 now, as for a function declared once. An array of
  the wrong shape is E0866: a `u16[2]` for `int firstOf(uint16_t values[4])`.
- **A value written to a field of a header struct's unnamed struct or union is checked** (ADR-024,
  ADR-034, #2766). Where a header's `bus_config_t` holds `union { int32_t mosi; int32_t data0; };`
  with no name, `mosi: 5000000000` in an initializer and `bus.data0 <- 5000000000` were written as
  they stand, and the C compiler warned. Both are E0868 now, as for a field of the struct itself.
  A value too big for a bit-field of an unnamed struct is E0881: `mode: 9` for
  `uint32_t mode : 3`, where C stored 1.
- **An initializer that gives two alternatives of one unnamed union keeps the one declared last**
  (ADR-015, #2766). With `a` and `b` in one unnamed union of a header struct, `{ c: 3, b: 2, a: 1 }`
  was written in the program's order, `{ .c = 3, .b = 2, .a = 1 }`, so C kept `a`, 1. It is written
  in the header's order now, `{ .a = 1, .b = 2, .c = 3 }`, so C keeps `b`, 2. g++ refuses both.
  Give one alternative.
- **A C++ header struct that declares a type inside itself is held to E0965 and E0966** (ADR-015,
  #2913). For `struct Outer { struct Pins { int32_t a; }; int32_t b; int32_t c; };`, cnx took
  `Pins` for a member with no name, and it does not check a struct that has one.
  `Outer value <- { b: 1 };` is E0965 now, "leaves out 'c'", and a read-only `Outer unwritten;` is
  E0966. Give every field a value.
- **The parts of a scope that several files write see each other, and cnx writes them into one C
  file** (ADR-016, #2275). When two files of one run each open `scope Dev`, a part names every
  member of the other parts with no include: variables, registers, functions and types. In 0.5.0 a
  variable of another part was E0427, and for a function or a register cnx wrote C that used a name
  it never declared. The first file of the run that opens the scope is its home. cnx writes each
  later part into the home's `.c` or `.cpp`, behind the parts before it, and the rest of a later
  file stays in that file's own output. A later part's header includes the headers of the parts
  before it. The home's C holds the parts of the run that wrote it, so transpile the files of such a
  scope in one run. Two limits remain. A signature, a variable or a struct's field of an earlier
  part does not name a type that a later part declares (E0426), and a declaration of an earlier part
  does not name a later part's variable (E0427). The body of a function names both.
- **In a scope, a bare name is the scope's member wherever the scope declares it** (ADR-057, #2275).
  With a global `u32 LIMIT <- 8;` and a `public u32 LIMIT <- 2;` in `scope Motor`, `return LIMIT;`
  in a function of `Motor` returned 8 where the member stands below the function, in a block below,
  or in another file's part of the scope. It returns 2. A function of the scope hides a global
  function of its name in the same way: `helper();` called the global where another file's part
  declares `Dev.helper`, and calls the scope's. A declaration of the scope follows the same rule: in
  `u32 N <- 4; scope S { public u32 M <- N; public u32 N <- 10; }`, `M` was 4 and is 10. cnx has no
  message for a program that changes so. Look for a scope's member that has the name of a global,
  and write `global.LIMIT` where the global is meant.
- **A function of a scope calls any function of its scope, also one that is declared below it**
  (ADR-030, #2275). `second();` in `Chock.first`, above `Chock.second`, was E0422 and compiles. Such
  calls can lead back to where they started, so each call of a chain that does is E0423 (MISRA
  C:2012 Rule 17.2), and its message names the chain: "recursive call to 'trim' is forbidden:
  'Rigging.trim' calls 'Rigging.ease'". A call from outside the scope is E0422 above the definition,
  as before. A variable of a scope whose initializer calls a function of the scope is E0909 on
  either side of the function, where it was E0422 above it.
- **A declaration of a scope names a type that the scope declares below it** (ADR-030, #2275): a
  struct, an enum or a bitmap, in a function's signature or body, a variable of the scope or a
  struct's field. `public u32 peak(Pin pin)` above `public struct Pin` was E0426. cnx writes each
  type above its use in the C. A struct that holds itself, in its own field or through other
  structs, is E0426 still, and the message names the structs: "'Parrel.Rib' holds 'Parrel.Rope',
  which holds 'Parrel.Rib' (ADR-030: a type cannot hold itself)". Outside a scope a type is named
  below its definition only, as before.
- **A variable of a scope is declared from a variable that the scope declares below it** (ADR-030,
  #2275). `public u32 total <- base;` above `public u32 base <- 3;` was E0427, and so was an array's
  size, `u8[COUNT] ribs`, above `COUNT`. cnx writes the variables in the order that C needs. A
  variable that is declared from itself through others is E0427 still, and the message names the
  variables: "'Keelson.scarf' is declared from 'Keelson.bolt', which is declared from
  'Keelson.scarf' (ADR-030: a variable cannot be declared from itself)".
- **A scope is written once in the C, with its functions last** (ADR-016, #2275). cnx writes a
  scope's types, the declarations of its private functions, its variables, and then its functions,
  private before public. The order of the source no longer decides the order of the C. A scope of
  several blocks was written block by block. It is written as one where its last block stands, under
  a comment that cites ADR-016, so the file's code between two blocks is above it. The generated C
  of a program with a scope can be in another order than 0.5.0 wrote. It does the same.
- **A subscript on an enum value is E0925** (ADR-007, ADR-017, #2612). An enum is not a number, so
  it has no bits to index. With a variable `m` of an `enum Mode`, `m[0]` read a bit of the
  member's number, and `m[1] <- true;` wrote C that g++ refuses in C++. Both are errors, for a
  variable, a parameter, a struct's field, an array's element, a scope's variable and a member
  such as `Mode.High[0]`. Cast the value first: `u32 bits <- (u32)m;`, then `bits[0]`. A bitmap
  field typed by an enum keeps its bit read, `pins.MODE[0]` (ADR-034).
- **An enum of a C header and a register member typed by an enum take no subscript** (ADR-007,
  ADR-017, #1609). For `typedef enum { TM_OFF, TM_ON, TM_AUTO } tmode_t;`, `localMode[0]` on a
  `tmode_t` read and wrote a bit of the enum's number, and so did `DEV.EM[0]` on a register
  member `EM` of an enum type. Both are E0925, as for a cnx enum (#2612). So is a C struct's
  bit-field of an enum type, `pk.m[0]` for `enum mode m : 3;`, where cnx wrote `pk.m[0U]` and the
  C compiler refused it. Cast the value first: `(u32)localMode`. A register member of an integer
  type and an unsigned bit-field keep their bit index.
- **A second subscript on a bit of a number literal is E0856** (ADR-007, #1609). `1[0]` is one
  bit, and `1[0][0]` wrote `((((1) & 0x1U)) & 0x1U)`. It is an error, as `x[0][0]` on a `u32 x`
  already was.

### Fixed

- **A file no longer sees the names of a file it does not include** (ADR-030, #1865, #2275). When
  one file of a run declares a function or a scope, another file of the run could use the name
  without including it: a function by any name, and a scope's variables, constants, functions and
  register instances as `Dev.item`. cnx wrote C that used a name it never declared. A call by a bare
  name is now E0422, and a value or a call whose first name the file does not see is E0427, as they
  already were when the file is compiled alone. Include the file that declares the name. The parts
  of one scope see each other with no include, as the entry on a scope's parts says. `Dev.item`,
  where a file that is no part of `Dev` sees `Dev` but not `item`, stops with an internal error, as
  any missing member of a scope does (#1630).
- **`cnx serve` finds the include folders a CLI run finds** (#1811). Patterns
  ending in `/**` are expanded recursively, and folders created while the
  server runs are picked up on the next request.
- **A comment behind a flag `#define` is accepted** (ADR-037, #2839). `#define FAST // debug builds` was
  E0502, "#define with value", and so was a flag with two blanks behind it. To C neither is a
  value. A comment or a blank may now follow every directive, and the comment is checked against
  MISRA C:2012 Rules 3.1 and 3.2 like any other. `#define SIZE 256 // why` and
  `#define SIZE /* why */ 256` have a value and stay E0502.
- **`#define SIZE (256)` is E0502, a value, and no longer E0501, a function-like macro** (ADR-037, #2839).
  A macro takes parameters only where the parenthesis touches its name, as in C, so the advice is
  now to declare `u32 SIZE <- value;` and not to write an inline function.
- **E0899 points at a private scope member's name** (ADR-071, #2820). "Never written" on a
  private scope member was reported at the first token of its declaration (`mut` or `atomic`),
  while the same error on a local or a parameter is reported at the name. It is now reported at
  the name for all three.
- **A `volatile` read-only declaration writes its qualifiers in one order** (#2820). Its
  definition in the `.c` or `.cpp` wrote `const volatile` and its declaration in the `.h` wrote
  `volatile const`, and a scope member wrote `volatile const` in the `.c` too. Every declaration
  now writes `volatile const`: locals, globals, scope members, `for` variables, strings, register
  members and the header's `extern`. The two orders declare the same type, so no program changes.
- **A local that has the name of a function is the local** (#2825). Writing one stopped cnx with an
  internal error, and a read of one before it had a value passed. It is E0381 now, as for any other
  local.
- **A call goes to what its name is, not to a function of the name** (ADR-057, #1821, #2426, #2825).
  A scope's `void` function that has the name of a global one with a result was a false E0708. A
  variable that is no callback and has a function's name can no longer be called: that stopped cnx or
  wrote C that does not compile, and is E0422, "'tick' names a variable, not a function".
- **A variable that has the name of an enum member is the variable** (#2825). With a variable `busy`
  and an enum `Kind` that has a member `busy`, `Kind direct <- busy;` stored the member and not the
  value of the variable, with no word from cnx or the C compiler. So did an assignment, a `return`, a
  struct's field, an array's element and an arm of a ternary, in 0.5.0 too. In other places such a
  name was E0424 or stopped cnx.
- **A cnx enum's member is not replaced by a C header's constant of its name** (ADR-017, #2825).
  Inside a scope's function, `Kind kind <- busy;` stored the number of the header's `busy` and not
  `Kind.busy`, where a C header has an enum constant `busy` too.
- **More calls through a C function pointer compile** (#2825): one whose parameter is an array with
  a size, `void (*connected)(const uint8_t address[6])`, or a function, and one with a bracket in a
  character literal. An array that such a call fills was a false E0381, and its `mut` a false E0899.
- **A call through a C function pointer passes a variable by its address where the parameter is a
  pointer** (#2825), as a call by the function's name does. `links.move(at);` passed the struct
  itself, which the C compiler refused, and a number became the pointer. A number has the parameter's
  type there too: `numbers.whole(-1)` for an `int64_t` passed 4294967295 when the result is a `u32`.
- **A C pointer from a header is an argument for a header function's array parameter** (ADR-035,
  #2825), as C has it. `send(pointer)` for `void send(const uint8_t bytes[8])` was a false E0866. So
  was an array of the size behind a pointer, `send(held.bytes)`, and a ternary of a pointer and such
  an array where the function only reads it. The value must be a pointer in C: a number, an enum
  constant and an array of another size are E0866 still, a pointer to another type is E0895, and one
  to `const` is E0900 where the function may write through it.
- **A number that no parameter of a C function is declared for keeps C's own type** (#2825): one
  behind `...`, or one given to a function declared with `()`. `u64 sum <- total(2, 1, 5);` wrote
  `total(2, 1ULL, 5ULL)`, and `total` reads an `int` for each. One that no `i32` holds needs its type
  (see the next entry).
- **A plain number in an argument that no parameter types has a type** (ADR-024, ADR-044, #2842). It
  takes the type of the widest typed operand beside it, or `i32` beside none, and is E0868 where it
  does not fit. `report("x", 4000000000)` filled 64 bits on a 32-bit target, so an argument behind it
  was read wrong: write `4000000000u32`. `low + 4000000000` with an `i32 low` wrote
  `cnx_clamp_add_i32(low, 4000000000U)`, a wrong value with no message. Numbers that overflow `i32`
  by themselves are E0910. A number beside an unsigned operand is written with its `U`,
  `count & 0xFFU`, as MISRA C:2012 Rule 10.4 asks.
- **A plain number in a macro's argument has the sign of the macro's place** (ADR-024, #2842). With
  `#define MAGNITUDE(x) (((x) < 0) ? (-(x)) : (x))`, `count + MAGNITUDE(-3)` with a `u32 count` wrote
  `MAGNITUDE(-3U)`, which is 4294967293, and `-3i32` was written so too. The first is E0868 now, and
  the second is written `-3`. A number past `i32` in a signed place, or alone behind `...`, is E0868:
  write `4000000000u32`. Behind `...` a number beside an unsigned value gets its `U`.
- **A number that a macro joins to a name or quotes is written as it stands** (ADR-024, #2842).
  `u32 x <- UINT32_C(5);` wrote `UINT32_C(5U)`, and `PORT(5)` for `#define PORT(n) port_##n` wrote
  `PORT(5U)`. The C compiler refused both.
- **A negative divisor of an unsigned value is an error** (E0868, ADR-044, #2842). With a `u8 small`
  of 7, `u8 rest <- small % -3;` wrote `small % -3U` and stored 7, not 1, and `count / -3` with a
  `u32 count` was 0, with no message. It is an error in every position, `safe_div` and `safe_mod`
  included. Read the value's bits into a signed type first: `i16 dividend <- small[0, 8];`.
- **An `#include` that a header continues after a backslash and a blank is found** (#2825), as the
  compiler finds it.
- **A slow or busy computer no longer gets errors for a right program** (ADR-010, ADR-015, #2825).
  In a project with a compile database, cnx preprocesses every file the build compiles and stopped a
  compiler after 60 seconds. The time in which cnx itself was busy counted too, and a compiler that
  ended meanwhile could come back with the end of its output missing. The same program then gave
  E0975 (`its compiler does not finish in 60 seconds`) in one run, E0381 for a variable that has a
  value in the next, and no error in a third. A compiler is stopped now when it prints nothing for
  60 seconds in which cnx was listening, or when it still runs after 10 minutes, and what it printed
  is always read whole. E0975 says which of the two it was, and says so too when the compiler ended
  but left a program running that keeps its output open; cnx went on after 60 seconds in that case.
  A file that cannot be read is reported without waiting for the compilers of those behind it.
- **`cnx serve` finds a compiler that is installed or upgraded while it runs** (#2824). The server
  looked for its C compiler once, so a missing one stayed E0516, and an old version stayed in use,
  until the server was restarted. It now looks again on each request, and asks a compiler about
  itself only when the compiler's file has changed.
- **An option that lacks its value is named, without a stack trace** (#2840). `cnx --include` printed
  `Unexpected error: YError` and a stack trace, and `-D` without a value defined nothing and said
  nothing. Each now prints which option lacks its value, then the help, and exits with 1.
- **gcc's `-I` gets the hint to use `--include` for every folder** (#2840). cnx read the letters behind it as
  options, so for some folder names it printed the help or the version and exited with 0. An option
  that is wrong beside it is now named too.
- **One failed question to a compiler is not remembered** (#2840). cnx asks a compiler whether it takes
  `-fno-canonical-system-headers`. When the compiler was killed at that moment, cnx took that for a
  "no" for the rest of a `cnx serve` session and in its cache, and could go on accepting a program
  that it should refuse. It now asks again.
- **The Prettier plugin no longer moves a comment past code or onto another comment's line, and
  keeps the blank lines between the items of an initializer** (Issue #2118, #2841). Two `//` comments could
  end up on one line, as when one stood behind a function's parameters and one behind the `{` below,
  and cnx rejects the result (MISRA C:2012 Rule 3.1). A `//` comment now ends its line wherever it
  stands, and no longer splits a `BASE + 4 // 20` in front of it. In the middle of an expression, a
  comment on a line of its own is indented one level more than the statement, and so is the
  expression below it. `{ /* NO-OP */ }` keeps its last space, and a comment behind `#ifdef`,
  `#ifndef`, `#else` or `#endif` no longer moves on by a blank with every run.
- **A `//` comment that ends in a backslash and blanks is rejected** (ADR-043, MISRA C:2012 Rule 3.2,
  #2841). cnx rejected one that ends in the backslash itself, and copied one with a blank behind it
  into the generated C. gcc and clang join the next line to both, so that line was lost.
- **E0426 gives the right reason on the line of the definition** (ADR-030, #2841). In
  `struct Holder { Later item; } struct Later { u8 value; }` the message said that `Later` holds
  itself. It now says that `Later` is used before its definition.
- **An array that a C function fills is defined** (ADR-015, #1498). `mut cstring[2] names;` then
  `fill_names(names);` for `void fill_names(const char *names[2]);` was a false E0381, "use of
  uninitialized variable", at the call and at each read behind it.
- **A C function pointer goes by its address to a parameter that points to its type** (#1498, #2777,
  #2786). With `typedef uint8_t Handler(int32_t);` and `void take_slot(Handler **slot);`,
  `mut HandlerPointer handler;` then `take_slot(handler);` was a false E0381. It compiles to
  `take_slot(&handler);`. A function pointer that already has a value was passed as
  `take_same(handler)`, without the `&`, and the C compiler warned. `fit_slot(handler)` for
  `void fit_slot(SameCallback *slot);` was a false E0895, where `SameCallback` and the `Callback` of
  `handler` are two typedefs of one function-pointer type. So was `take_array_slot(other)` where the
  one typedef writes the parameter `int32_t values[2]` and the other `int32_t *values`, which are
  one type in C. Both compile to `fit_slot(&handler)` and `take_array_slot(&other)`. For
  `typedef uint8_t Handler(int32_t values[2]);`, `take_slot(first)` for a `Handler **` was written
  without the `&`.
- **A variable whose type is a typedef of a C function-pointer typedef can be called** (ADR-029,
  #1498). With `typedef operation_t operation_alias_t;`, `local(4)` for an
  `operation_alias_t local` was a false E0422, "function 'local' called before definition".
- **A header's array of function pointers can be assigned to an array** (#1498).
  `local <- g_callbacks;` for `extern operation_t g_callbacks[2];` stopped cnx with an internal
  error. It is copied element by element.
- **A C function whose name begins with `c_` can be passed for a C function-pointer parameter**
  (#1498). `take_handler(c_right)` for `void take_handler(code_handler_t handler);` stopped cnx with
  an internal error. The same call with a function named `right` compiled.
- **A cast to a struct in a number's place is reported once** (E0971, #1498).
  `u32 n <- (Point)raw;` got two E0971 errors for the one cast.
- **A framework's call of a program function is credited where a member, a parameter or a local of
  the framework has the function's name** (ADR-015, #2769). STM32duino's `Arduino.h` reaches
  `PluggableUSBModule::setup(USBSetup &setup)` and `HardwareTimer::setup(TIM_TypeDef *instance)`.
  With a class that has a member function `setup`, cnx did not credit the `setup()` call in the
  core's `main()`, so a variable that `setup()` defines was E0381 in `loop()`. No call at file scope
  reaches a member of a class, a parameter of a C++ declaration or a local of a member function, so
  none of them is a use of the program's function. `::setup()` is credited too: it names the
  function at file scope, and 0.5.0 did not read it as a call.
- **A list passed for a C function's array parameter compiles** (ADR-035, #2205).
  `c_third([1, 2, 3, 4])` for `uint8_t c_third(const uint8_t buf[4]);` wrote
  `c_third({1U, 2U, 3U, 4U})`, which the C compiler refuses. cnx now writes a temporary of the
  parameter's shape, `c_third((const uint8_t[4]){1U, 2U, 3U, 4U})`, in C and in C++.
- **A value passed whole to a read-only bitmap parameter reaches it as a bitmap** (ADR-034, #2622).
  C takes such a parameter through a pointer. `takeWord(7)` for a `bitmap16 Word` parameter wrote
  `takeWord(7)`, the number as the pointer, and `takeWord(narrow)` for a `u8 narrow` wrote
  `takeWord(&narrow)`, the address of an object of another type. Each value is now written whole
  into a temporary: `takeWord(&(Word){7})` and `takeWord(&(Word){narrow})`. An object of the
  bitmap's own type still goes at its address.
- **In C++, a variable passed to a `mut` parameter of a bitmap that has an enum-typed field
  compiles** (ADR-034, #2622). `setCount(controlByte)` stopped cnx with an internal error.
- **A cast to a callback type compiles** (ADR-029, #2776). `(helperFn)helperFn` was written to C
  as it stands, with the function's name as the type, and the C compiler refused it. cnx writes
  the type's typedef: `(helperFn_fp)helperFn`.
- **In C++, a function that a `.h` header declares with two parameter lists is two overloads**
  (#2780). cnx reads a `.h` header as C and kept one prototype. With `int32_t pick(Widget *widget);`
  and `int32_t pick(Dev *dev);`, `pick(d)` for a `Dev` handle in a `--cpp` run was a false E0895.
- **In C++, a C string can be written to a `const char*` member of a header's struct** (#2778).
  `Rec r <- { name: given, count: 1 };` for a `cstring given` and
  `struct Rec { const char* name; int count; };` in a `.hpp` header was a false E0900. cnx read
  the member without its `const`.
- **A read or a plain store of an `atomic` value wider than the target's word is atomic** (ADR-049,
  #1414). Only a read-modify-write such as `ticks +<- 1` was. For an `atomic u64 ticks` on a 32-bit
  Cortex-M, `return ticks;` and `ticks <- 0;` were written `return ticks;` and `ticks = 0ULL;`, a
  bare `volatile` access each, which the compiler may split into several instructions with an
  interrupt between them. The same held for an `atomic u16`, `u32` or enum on an 8-bit AVR, where
  avr-gcc reads a `u16` with two instructions. The read is now
  `return cnx_atomic_load_uint64_t(&ticks);`, a helper that reads the value with interrupts masked,
  and the store stands between `__cnx_disable_irq();` and `__cnx_set_PRIMASK(__primask);`. On esp32
  the helper calls `__atomic_load` and the store is an `__atomic_compare_exchange` loop. A value
  that the word holds is one plain `volatile` access as before.
- **A `cstring` parameter is `const char*`, passed by value** (ADR-046, #1609). cnx wrote
  `const char**` in C and `const char*&` in C++, and a C call passed the string itself:
  `note(word);` for `void note(cstring label)` compiled with a warning, and `note` read the
  string's characters as an address. Such a function did not fit a C function pointer that takes
  `const char *` either. A function with a `mut cstring` parameter given to a
  `void (*)(const char *)` was a false E0879, and a `cstring` that was checked against `C_NULL`
  was a false E0908 after it was passed to a `mut cstring` parameter. A read-only `cstring[2]`
  parameter is written `const char* const labels[2]`.
- **A `mut` parameter of a function type changes the caller's function** (ADR-029, ADR-006, #1609).
  With `void choose(mut step handler) { handler <- twice; }`, `choose(local);` left `local` as it
  was: cnx passed the function by value and wrote the parameter. It passes `&local` and writes
  `(*handler)`, as for a `mut u32`.
- **A function given to a C callback type takes each parameter as the type takes it, however the
  type spells it** (ADR-029, #1609). Only a `*` in the type's own text was read as a pointer. For
  `typedef const uint32_t* count_view_t;` and `void (*)(count_view_t count)`, a function with a
  `u32 count` parameter was written `const uint32_t count`, and read the address as the number.
  It is written `const uint32_t* count`. The same holds for a second name of a callback type,
  `typedef count_view_cb_t count_alias_cb_t;`. A function that returns a `string<N>` gets its
  result buffer as the first C parameter, and its own parameters were compared one place too
  early: `string<8> onLabel(Point where)` given to `void (*)(char* out, const Point* where)` was
  a false E0879.
- **A callback's parameter is passed on to C under the name cnx gives it** (ADR-057, #1609). Where
  a header has a `struct area`, a callback's parameter `area_t area` is written `onFlush__area`.
  `width_of(area)` inside the function still wrote `area`, which the C compiler does not know
  there.
- **The subscript after an element of an array of C pointers reads what the pointer points to**
  (ADR-007, #2498). For `const uint8_t *ptrs[2]` in a header, `ptrs[1][i]` wrote
  `((ptrs[1U] >> i) & 0x1U)`, a bit of the pointer, and the C compiler refused it. It writes
  `ptrs[1U][i]`. `outs[0][0] +<- 1;` through such a pointer was a false E0857. A slice written
  through a C pointer, `outs[1][0, 4] <- value;`, is E0858, since cnx cannot check its size. It
  wrote bit operations on the pointer.
- **A member reached through a header's pointer is written with `->`** (#1609). Only a header's
  own variable declared with a `*` was read as a pointer. For `typedef channel_t *channel_ref;`
  and a `channel_ref uart`, `uart.status` wrote `uart.status`, and `head.next.next.id` wrote
  `head->next.next.id`. The C compiler refused both. They are `uart->status` and
  `head->next->next->id`.
- **A subscript on a C++ class's value is the class's `operator[]`** (#1609). For a parameter
  `Address address` of a class from a C++ header, `address[1]` wrote `((address >> 1U) & 0x1U)`.
  Where the class converts to an integer, that compiled and read one bit of the number. It writes
  `address[1U]`.
- **A typedef that names a pointer to a struct with no tag, or an array of one, is read as that**
  (#1609). For `typedef struct { ... } *uart_regs_t;` and `typedef struct { ... } sensors_t[3];`,
  `regs[1].status` and `sensors[2].level` were E0927, "is a bool and has no member". Both compile.
  A struct value written to one element of such an array, `first[1] <- { level: 5, gain: 6 };`,
  is E0968, since C has no name for the element's type: write each field. A name that comes later
  in a typedef's list is read too. For
  `typedef struct reading_s { ... } *reading_ref_t, readings_t[3], reading_t;`, a `reading_t`
  passed to a `const reading_t *` parameter was a false E0895. An opaque handle named second,
  `typedef struct device *device_ref_t, device_t;`, was passed by value, in C that does not
  compile.
- **A C parameter typed by an array typedef is an array** (ADR-071, #1609). For
  `typedef uint8_t mac_t[4];` and `void mac_fill(mac_t mac, uint8_t value);`, a `mut u8[4] mac`
  passed to it was a false E0899, "never written". A read-only array passed, and the C compiler
  warned that the call discards `const`. That is E0900, as for a parameter spelled
  `uint8_t mac[4]`.
- **A C pointer parameter is compared with its argument by the types their names stand for**
  (#1609). For `typedef uint8_t byte_t;`, a `u8` passed to a `const byte_t *` parameter was a
  false E0895. For `typedef const char const_char_t;`, a `cstring` passed to a `const_char_t *`
  parameter was a false E0900: cnx saw no `const` in the spelling.
- **A struct that only its tag names is written `struct tag`** (#1609). For
  `typedef struct _widget { ... } widget_t;`, a cnx variable of type `_widget` was declared
  `_widget widget`, a type C does not know. It is `struct _widget widget`.
- **A plain number given to an overloaded C++ function is written as the `int` it is** (#1609).
  For a class with `begin(uint8_t)` and `begin(int)`, `bus.begin(5)` wrote `bus.begin(5U)`, which
  g++ refuses as ambiguous. It writes `bus.begin(5)`.
- **A type named `toString`, `constructor` or `valueOf` no longer stops cnx** (#1609).
  `struct toString { u32 count; }` ended with "Code generation failed" and an internal message.
- **`cnx` no longer exits with 0 when the process that does its work is killed** (#2876). The `cnx`
  command starts the transpiler in a process of its own. When that process was killed, as for want
  of memory, `cnx` exited with 0, and a build went on with files that were not written. `cnx` now
  ends by the same signal. A SIGINT or SIGTERM that is sent to `cnx` now stops that process too,
  which went on running.
- **The errors that cnx prints into a pipe are whole** (#2879). cnx ended as soon as it had printed,
  and what the pipe had not taken by then was lost. A program that read 98 KiB of errors late got
  the first 64 KiB, without the `Compilation failed` line at the end. cnx now ends when its output
  is written. The exit code is the same.
- **The cache of preprocessed headers keeps what every launch of cnx wrote** (#2880).
  `.cnx/cache/preprocess/` kept the entries of the last four launches that wrote to it and deleted
  the others. A build that starts cnx once for each of its programs lost all but the last four
  programs' entries, and preprocessed the headers of the others again in the next build. Of seven
  programs that were transpiled in turn, the first started the compiler 14 times when it was
  transpiled again, and starts it twice. An entry is kept for 30 days from when it was written,
  whatever number of launches come between. Each entry is a file that is written whole and then
  moved into place. The index `.cnx/cache/preprocess.json`, which launches that ran at the same time
  each wrote with no lock, is gone, and the first launch that writes an entry deletes it.
- **A function named as a callback is the one its name stands for where it is written** (ADR-057,
  ADR-029, #1601). cnx decided this from the spelling, and four cases were wrong.
  `beacon_listen(global.onFrame)` was not seen as a callback use, so the `mut` parameter of
  `onFrame` that the C type asks for was a false E0899. Inside a scope, `beacon_listen(relay)`
  names the scope's own `relay`. cnx read it as a global `relay`: a false E0899 for the member.
  A local `BeaconHandler held` hides a function `held`, and `beacon_listen(held)` made that
  function a callback: a false E0879. A scope's own `beacon_listen` hides the header's, and a
  function passed to it was held to the header's callback type: a false E0879. A parameter type
  written `this.shape` now names the scope's function `shape` too; its `mut` parameter was a false
  E0899.
- **A function given to a pointer to a C function type is written as that type takes its
  parameters** (ADR-029, #1601). For `typedef void BeaconValueFunction(BeaconFrame);` and a
  `BeaconValueFunction *handler`, `void onFrame(BeaconFrame frame)` was written
  `void onFrame(const BeaconFrame* frame)`, which the C type does not call. It is written
  `void onFrame(const BeaconFrame frame)`.
- **What cnx keeps of a build's file ends when the compiler would answer otherwise** (ADR-015,
  #2884). cnx now also reads a file of the build again when `CPATH`, `C_INCLUDE_PATH` or
  `CPLUS_INCLUDE_PATH` changes, when a folder that a `-I` of the command names comes to exist, when
  a header that the file asks about with `__has_include` is added, and when the header of an
  `-include` is added where the compiler looks first. In each case 0.5.0 went on with what it had
  kept, and accepted a program with an E0381 until the file was saved or cnx ran with `--no-cache`.
  A file that asks `__has_include` about a header that a macro names is kept no longer, since cnx
  cannot tell which header is asked about. The compiler starts for such a file in every run (#2896).
- **An argument at a C++ overload set is written with its cnx type** (ADR-024, ADR-016, #2768). C++
  picks the overload from the type of what is written, and cnx wrote a private scope constant and
  a typed number as a plain C number. With `begin(uint8_t)` and `begin(int)`, a private
  `u8 ADDRESS <- 0x15` was `bus.begin(0x15U)` and `5u8` was `bus.begin(5U)`, an `unsigned int`,
  which g++ calls ambiguous. `5u64` was `5ULL`, ambiguous between `uint32_t` and `uint64_t` on a
  64-bit host, and `pick(5i8)` was `pick(5)`, which reached the `int` overload without a word.
  Each is cast to its type now: `bus.begin(static_cast<uint8_t>(0x15U))`. So is an operation that
  C computes at another type: `bus.begin(raw + 1)` with a `wrap u8 raw` is
  `bus.begin(static_cast<uint8_t>(raw + 1U))`.
- **A typed argument behind `...`, or of a C function declared with `()`, is written with its cnx
  type** (ADR-024, #2768). `show("%u\n", raw + 1)` with a `wrap u8 raw` of 255 passed 256, the sum
  that C computes as an `int`. It is `(uint8_t)(raw + 1U)` now and passes 0. `5u8` was `5` and is
  `(uint8_t)5U`. On atmega328p, `show("%lu\n", 5u32)` passed `5`, a 16-bit `int`, where `%lu`
  reads 32 bits; it passes `(uint32_t)5U`. The C compiler's format check sees the type the number
  names, as it does for a variable: for `5u64` on a 64-bit host, `%lu` is right now, and `%llu`
  gets a `-Wformat` warning that it did not get for `5ULL`.
- **A struct initializer lists the fields of a header struct's unnamed struct or union where that
  member stands** (ADR-014, #2766). ESP-IDF's `spi_bus_config_t` holds each pin in an unnamed
  union. For a `bus_config_t` that starts with `union { int32_t mosi; int32_t data0; };` and goes
  on with `sclk` and `max_size`, cnx listed the union's field after every other one:
  `bus_config_t bus <- { mosi: 1, sclk: 2, max_size: 64 };` was
  `{ .sclk = 2, .max_size = 64, .mosi = 1 }`, which g++ refuses, since C++ wants designators in
  declaration order. It is `{ .mosi = 1, .sclk = 2, .max_size = 64 }` now. The same holds for an
  unnamed struct, for an unnamed struct inside an unnamed union, and for a C++ header's struct.
  C took the old order. avr-g++ 7.3 refuses a designator into an unnamed member in any order
  (#1767).
- **A bare call in a scope is the call of the scope's function, also under a global function of its
  name** (ADR-057, #2909). With a global `grip` and a private `Cleat.grip` that is declared below
  the call, cnx accepted `grip();` in `Cleat.hold` as a call of the global and wrote a call of
  `Cleat__grip` above its definition, which the C compiler refused. The C now declares the private
  function ahead. A function of a scope that calls itself under a global function of its name
  passed, and is E0423 (MISRA C:2012 Rule 17.2).
- **A variable of a scope holds a private function that the scope declares below it** (ADR-016,
  #2910). For `mut Hook held <- { handler: doubled };` above `private u32 doubled(u32 value)`, cnx
  wrote the variable above the function, and the C compiler did not know the name. The C now
  declares each private function of a scope above the scope's variables.
- **A function that calls itself with its name in parentheses is E0423** (MISRA C:2012 Rule 17.2,
  #2275). `u32 value <- (again)();` in the function `again` passed and was written as it stands.

## [0.5.0] - 2026-12-18

### Added

- **`w0c`, the write-0-to-clear access mode** (ADR-072 Part 2, Issue #2588). Status registers whose
  flags clear on a written 0 and ignore a written 1 (every STM32 timer `SR`, WWDG `SR`, RNG `SR`, RTC
  `ISR`) could only be declared `rw`, whose field write is a read-modify-write: a flag the hardware
  set between the read and the write was cleared by the write-back. A `w0c` member's bit, bit-range
  and bitmap-field writes are a direct store of the whole member with 1 in every other bit
  (`TIM2.SR.UIF <- false` is `TIM2__SR = ~((uint32_t)1U << 0);`), under a comment citing ADR-072
  Part 2. Writing 1 to every bit written (`TIM2.SR.UIF <- true`) is E0872, the rule that already
  rejects a zero written to a `w1c` bit. A store into a member narrower than 32 bits inverts its
  value as a `uint32_t` (C11 6.3.1.1p2), and each such store carries a comment naming the rule.

- **`clamp(low, high)` and `wrap(low, high)` hold an integer inside a range** (ADR-044, Issue
  #2602). The bounds are values fixed at compile time. They can be written on a variable, a struct
  field, a parameter, a function's result, a cast or an array. Each store into a bounded place is
  narrowed into the bounds: `mut clamp(0, 100) u8 percentage` given a run-time 150 holds 100.
  Arithmetic wraps inside the range: `mut wrap(10, 20) u8 circle` at 20 holds 10 after
  `circle +<- 1`, emitted as `cnx_wrap_bounds_add_u8(circle, 1U, 10U, 20U)`. Bounds on a bitmap
  field are not implemented yet.

- **The bounds of a bounded place are checked at compile time** (ADR-044, Issue #2602). A value
  known at compile time that lies outside the bounds is E0868
  (`Value 150 is outside the bounds 0 to 100`). This includes a constant argument to a bounded
  parameter, and a constant step that is not smaller than the span (`p +<- 101` on
  `clamp(0, 100)`). Compile-time arithmetic over operands with the same bounds is E0910 when one of
  its steps leaves the bounds. Bounds that cannot apply are E0954: `low` above `high`, a bound the
  type cannot hold, or the type's whole range (`clamp(0, 255) u8`, which is the bare `clamp`).

- **A value that enters a bounded place is narrowed, whatever route it takes** (ADR-044, Issue
  #2602). A bounded parameter passed by value is narrowed on entry, so a call from C is narrowed as
  well. The signature keeps the parameter's name, and the body reads
  `const uint8_t cnx_narrowed_percent = cnx_clamp_bounds_u8(percent, 0U, 100U);`. A cast that names
  bounds narrows its value (`(clamp(0, 100) u8)raw`), and a write of some bits of a bounded place
  narrows the whole value. An array copied into a bounded array, and a string given to a bounded
  `u8` array, are narrowed element by element.

- **A bounded place with no initializer starts at its low bound** (ADR-044, ADR-015, Issue #2602).
  When the bounds exclude 0, the storage of a global, a scope variable, a local, each array element
  and a struct field's default starts at `low`: `mut wrap(10, 20) u8 circle;` is
  `uint8_t circle = 10U;`. This start value is a defense and not a definition, so a read before the
  first write is E0381. An array of such a type sized by a C macro that cnx cannot read is E0359,
  because cnx must write each element.

- **A parameter can carry `clamp` or `wrap`** (ADR-044, Issue #2602). `u8 step(wrap u8 count)` was
  a parse error. The parameter's arithmetic in the body now follows its modifier, as a variable's
  does.

- **cnx reads the build's compile database to learn how a framework calls the program** (ADR-015,
  ADR-010). cnx reads each file that `compile_commands.json` lists, with the compiler and the
  options that the build uses. The Arduino framework's `main` calls `setup()` once and then
  `loop()` repeatedly, so what `setup()` writes is defined in `loop()`. A database outside the
  project root is named in `cnx.config.json`: `"compileCommands": "build/compile_commands.json"`.

- **A bitmap field can hold a cnx enum** (ADR-034, Issue #2583). Write the enum before the field's
  name: `bitmap8 GpioModePair { GpioMode MODE0[2], GpioMode MODE1[2], Reserved[4] }`.
  `pair.MODE1 <- GpioMode.Output` emits the same masked write as `<- 1` on an untyped field
  (`pair = (uint8_t)((pair & ~(0x3U << 2)) | (1U << 2));`), and a read of the field gives a
  `GpioMode`. An integer written to the field is E0428, and the field read into an integer is
  E0945, so write `(u8)pair.MODE1` to get the number. A field typed by anything other than a cnx
  enum is E0950, and a field too narrow for its enum's highest value is E0951. Bits that are no
  member and are known only at run time, such as a register read or an integer written whole to
  the bitmap, are clamped to the nearest member, the lower one on a tie; a constant that puts a
  non-member in the field is E0428, and a negative one written whole is E0868.

- **Including a `.cnx` file that gives the includer nothing is E0520** (ADR-010, Issue #1810). A
  file gives nothing when it declares nothing public: its only function is a top-level `main`, its
  only scope holds only private members, or its only include is a C header. cnx accepted such an
  include and wrote no header for that file, but the includer's C still included one:
  `#include "empty-include-private-scope.cnx"` produced C that failed with
  `empty-include-private-scope.h: No such file or directory`. The include is now E0520, reported at
  the `#include`. Make a declaration in the included file public, or include the file that declares
  what you use. A file that declares nothing public, has no top-level `main` and includes other
  `.cnx` files is a relay, and including it is not E0520.

### Changed

- **A C header's array typedef is judged as an array** (ADR-035, PR #2720 review). For
  `typedef uint8_t bytes_t[3]`, a value that lands in a `bytes_t` is judged as one that lands in a
  `u8[3]`: a declaration's list is counted (`bytes_t b <- [1, 2]` is E0866), a declaration at file
  scope takes only a list, and a field's, a parameter's and a local's whole-array value is checked.
  Each of these compiled before and reached C as a zero-filled or an excess-elements initializer, or
  as one C rejects (`bytes_t b <- 5`). A list passed to a cnx function's `bytes_t` parameter is now
  a temporary array, as for a `u8[3]` parameter; it was emitted as `take({1U, 2U, 3U})`, which C
  rejects. A fill-all list now fills every element: `bytes_t f <- [7*]` was emitted as `{7U}`,
  which C reads as one 7 followed by zeros.
- **A scope member written with C-style sizes is counted** (ADR-035, ADR-036).
  `public u8 T[4] <- [1, 2, 3]` is now E0866, as `public u8[4] T <- [1, 2, 3]` is; it compiled to
  a zero-filled fourth element. Given a value that is not a list, it reports the file-scope message
  its twin reports.
- **`w0c` is a reserved word** (ADR-072 Part 2, Issue #2588; owner ruling on PR #2604,
  comment 7425846651), as every access mode is. A program that names a variable, parameter,
  function or scope `w0c` no longer parses; rename it.
- **E0872 judges the bits a write stores** (Issue #2588). A nonzero constant whose stored bits the
  hardware ignores is now E0872 on a `wo`, `w1c` or `w1s` bit range or field: `IC[0, 4] <- 0x10`
  stores 0 in the 4 written bits, and it compiled before. Over a width known only at run time the
  constant is judged across the member: `IC8[0, w] <- 0x100` stores 0 in a `u8` member at any
  width. The message says what was stored.

- **`host` names the catalog row for the machine you build on** (ADR-049, schema version 3).
  The catalog describes build machines as ordinary rows, `linux-x86_64` and `linux-aarch64`,
  each with a `host_platform`, and `host` names the one matching the running machine. It was
  one row describing x86-64 Linux, so on AArch64 Linux, where plain `char` is unsigned, it
  stated a false fact and the target matrix's probe refused to run. On a machine no row
  describes, `host` is E0510, naming the machine's platform. A build machine no row describes
  — macOS, Windows — used to get the x86-64 Linux row whatever it ran on, and loses it now,
  `host`, `#pragma target host` and PlatformIO's `platform = native` alike: until a row names
  that machine, name a catalog row explicitly and give the run a compiler that describes it
  (`CNX_CROSS_COMPILER`, accepted only when #1542's data-model probe agrees with the row).
  A diagnostic names the target as the program did, so it reads `host` on every machine.

- **C's null pointer is written `C_NULL`** (ADR-046, Issue #2559). `NULL` is E0949 wherever it is
  written (`'NULL' is not cnx: C's null pointer is written 'C_NULL'`), and `C_NULL` is a reserved
  word. Replace each `NULL` in cnx source with `C_NULL`. The output does not change:
  `if (c_pos != C_NULL)` is still `if (c_pos != NULL)` in C, and `nullptr` in C++.

- **A call through a C function pointer needs a `C_NULL` check first** (ADR-046, Issue #2559). A
  header's function pointer variable, a struct field, an array element, and a cnx local or
  parameter of a C function-pointer typedef are each E0908 when called without a check. With a
  header that declares `getter_t h_getter`, `f32 a <- h_getter();` compiled before and crashed
  when the pointer was null. It is now E0908, and the same call inside
  `if (h_getter != C_NULL) { }` compiles. A pointer read from a call's result, `make_ops().get()`,
  is always E0908: store the result in a variable and check that variable.

- **A file-scope `c_` variable needs a `C_NULL` check in each function that uses it** (ADR-046,
  Issue #2569). Before, nothing checked one: `strlen(c_glob)` on a `mut cstring c_glob;` compiled,
  and it crashed when the pointer was null. Each function now needs its own check, because a check
  in one function does not hold in another. The rule is the same for a `c_` variable from an
  included file, and for one written as `global.c_glob`. A name such as `c_1st` is now a `c_`
  variable too, whatever character follows the underscore.

- **`clamp` and `wrap` can be written only on an integer type** (ADR-044, Issue #1988). A modifier
  on a `bool`, a floating-point type, an enum, a bitmap, a struct, a string or a `void` result is
  E0955, also in a cast and in a `for` header. Before, `mut wrap bool flag` and
  `mut clamp f32 level` compiled and the modifier was discarded. Remove the modifier. A C header's
  integer typedef, such as `mut wrap uint8_t`, is still an integer.

- **A variable must be written before it is read, wherever it is stored** (ADR-015, Issues #2059,
  #2353). E0381 now applies to globals and scope variables as well as locals, and zero storage is
  not a definition. `mut u32 counter;` read in `main` before any write compiled and read 0; it is
  now E0381. A variable written in only one arm of an `if`/`else`, or in one `switch` case, is
  E0381 after it. An array element is defined only by a write that the compiler can show reaches
  it: a constant index, a whole-array write, or a loop from 0 that writes every element. Give the
  variable an initializer (`<- 0`, `<- [0*]`), or write it on every path before the first read.

- **A call defines what its callee writes, and reads what its callee reads** (ADR-015). A call that
  reads a global not yet written is E0381 at the call
  (`call to 'read' reads 'level' before it is defined`). A global that every path of the callee
  writes is defined after the call. `main`, an interrupt handler, and a function that nothing in
  the program calls start with only what initializers define. A function named as a value, such as
  a callback passed to C, starts with what is defined where it is named. Without a compile
  database, an Arduino `loop()` is called by nothing, so `count +<- 1` on a `mut u32 count;` that
  only `setup()` writes is E0381: give `count` an initializer, or give the project its
  `compile_commands.json`.

- **A struct initializer gives every field a value** (ADR-015, ADR-014). `Pair half <- { a: 1 };`
  is E0965 (`struct initializer for 'Pair' leaves out 'b'`). Before, it compiled and C set `b` to
  zero. A read-only struct with no initializer, such as `Pair unset;`, is E0966. These rules also
  apply to a C header struct whose header shows every member, and to a C++ aggregate, but not to a
  C++ class that has a constructor. Give every field a value, or declare the struct `mut` and write
  each field.

- **A struct is read only after every field is written** (ADR-015). Reading a field of a `mut`
  struct before every field is written is E0381
  (`use of 'step.a' before 'step' is fully defined: 'step.b' is not written`). A header bit-field
  that cnx cannot write (E0944, E0946) makes its struct impossible to define, and the error says
  what to change in the header. Write each field before the first read.

- **A field written twice in one struct initializer is E0964** (ADR-014, MISRA C:2012 Rule 9.4).
  `{ a: 1, a: 2, b: 3 }` was emitted as `{ .a = 1U, .a = 2U, .b = 3U }`, and C discarded the first
  value without a warning. The error gives both positions:
  `Field 'a' is written twice in one initializer: first at 5:16, again here`. Write each field
  once.

- **A `switch` on a value that is not a cnx enum needs a `default`** (ADR-025, MISRA C:2012 Rule
  16.4). A `switch` on a `u8` with no `default` is E0960. A counted `default(2)` on such a switch is
  E0961, because the count applies only to an enum's variants. Both compiled before. Add
  `default { }`, or write a plain `default` in place of the counted form.

- **A `for` header declaration with no initializer starts at zero, and a read of it before a write
  is E0381** (ADR-015, Issue #2334). `for (mut u32 i; i < 2; i +<- 1)` was emitted as
  `for (uint32_t i; ...)`, which read a value that was never set. The declaration now gets zero
  storage, as a local in a body does (`for (uint32_t i = 0; ...)`), and the reads of `i` in the
  condition and the update are E0381. Write `mut u32 i <- 0`.

- **An argument to a C or C++ function is checked at its parameter's type** (ADR-024). For a
  header's `void take_byte(uint8_t v);`, `take_byte(300)` is E0868, `take_byte(wide)` of a `u32` is
  E0869, `take_byte(ratio)` of an `f32` is E0891, and `take_byte('a')` is E0945. These compiled
  before. A C `int` parameter has the width the target gives it, so `115200` passed for an `int` is
  E0868 on the ATmega328P. Cast the argument or select its bits, as for a cnx function's parameter.

- **A narrowing cast to a C header's integer type is E0869** (ADR-024). `(uint8_t)wide` of a `u32`
  and `(int8_t)narrow` of a `u8` compiled, but `(u8)wide` and `(i8)narrow` were already E0869. The
  cast is now judged at the type that the header declares, through a typedef too. Use bit indexing
  to select the bits: `wide[0, 8]`.

- **A file-scope name that C's standard library declares is E0976** (ADR-063). `u32 abs(i32 x)` is
  E0976, and the error names `<stdlib.h>`. Before, it was emitted as `abs`, a name that C reserves
  for the library. This applies to a function, variable, struct, enum or bitmap at file scope, and
  not to a scope member, a local or a parameter. Rename the declaration.

- **A string or character escape that C rejects is E0967**. `"a\qb"` is E0967. So is `"\x41b"`,
  because C reads every hex digit after `\x`, which gives 0x41B. Before, the literal went to C as
  written. Write the character itself, or an escape that C reads, such as `\x41\x62` for `"Ab"`.

- **A file that a cnx file includes must exist** (ADR-010). A header that is found neither on the
  run's include path nor on the target compiler's search path is E0972. Before, cnx gave a warning
  and emitted the `#include`. A `.cnx` file named in an angle include that is not found is E0506,
  as a quoted one already was. Correct the spelling, add the directory with `--include`, or give
  the project its build's `compile_commands.json`.

- **A compile database that cnx cannot use stops the run** (ADR-010). E0973 reports a database that
  does not parse, at its line and column (`a trailing comma before ']'`), or a `compileCommands`
  path that is not there. Before, cnx read a malformed database without an error. E0974 reports an
  entry that cnx will not run: its compiler is not the run's compiler or that compiler's C or C++
  counterpart, or it passes an option that cnx does not know to be safe, such as
  `-fplugin=./tools/plugin.so`. E0975 reports an entry whose file the compiler fails on, and gives
  the compiler's first error. Correct the database, or have the build write it again.

- **A number and a C pointer do not convert into each other** (ADR-024, ADR-046). E0969 reports
  `0` passed for a C function's `int32_t*` parameter, which was emitted as `take(0)` and passed a
  null pointer. Where a C function must get a null pointer, call it from a C wrapper. E0970 reports
  a value with no address passed for a pointer parameter, such as `take(three())`: copy the value
  into a variable and pass that.

- **Arithmetic on an opaque handle is E0925** (ADR-030, ADR-006). `port + 4` on a C handle was
  emitted as C pointer arithmetic. The arithmetic, bitwise and shift operators, a prefix `-` and a
  compound assignment are now E0925 on a handle, and only `=` and `!=` are accepted. A struct
  initializer given to an opaque handle is E0358.

- **A C header's include that is found nowhere is read as an empty file** (ADR-010). A header that
  includes a missing `vendor_missing_config.h` stopped the run with E0517. cnx now reads the missing
  file as empty. If the program uses a name that nothing then declares, it gets the usual
  undefined-name error. A header that fails for another reason, such as its own `#error`, is still
  E0517.

- **An integer is E0428 wherever it flows into an enum** (ADR-017, Issue #2623). An integer passed
  as an argument (`takeMode(1)`), returned from a function that returns an enum (`return 2;`),
  given to a struct literal's field or as a list element, and an integer C header macro in any of
  those places or in an assignment, compiled before. The C++ output then failed g++ with "invalid
  conversion from 'int' to 'Mode'". Each is now E0428. Pass a member, or convert with a cast:
  `takeMode((Mode)1)`.

- **A field name written twice in one bitmap is E0953** (ADR-034, Issue #2584). The second field
  of a name used to replace the first, and the first field's bits disappeared from the layout.
  `bitmap8 Cr { EN, Pad[2], MODE[5], Pad[2] }` declares 10 bits but compiled as a `bitmap8` with
  `MODE` at bit 3; it now reports E0953 at the repeat and E0893 for the 10 bits.
  `{ EN, Reserved[3], MODE[2], Reserved[2] }` reported E0893 "has 5 bits" and now reports E0953
  alone. Give each field its own name; for a repeated `Reserved` gap the help suggests
  `Reserved1`, `Reserved2`. Names compare case-sensitively.

- **A whole-bitmap `+`, `-` or `*` on operands that fit the bitmap saturates at the bitmap's
  width** (ADR-034, ADR-044, Issues #2673, #2675). With a `bitmap8` holding 0xF0,
  `pair +<- 0x20` now stores 0xFF. It was emitted as `pair += 0x20` and stored 0x10, while
  `pair <- pair + rt(0x20)` saturated; both forms now emit `cnx_clamp_add_u8`. A `bitmap24`
  saturates at 0xFFFFFF through `cnx_clamp_add_u24`, where `t +<- 1` from 0xFFFFFF stored
  0x1000000. A `bitmap32` beside a `u8` operand now saturates at 32 bits, where it was cut to its
  low 8 bits. An operand wider than the bitmap, such as a `u16` added to a `bitmap8`, is not
  saturated: the sum keeps its low 8 bits (#2690).

- **A whole-bitmap operation known at compile time whose result leaves the bitmap's width is
  E0910** (ADR-034, ADR-044, Issue #2583). On a `bitmap8`, `p <- 0xF0 + 0x20` was emitted as
  `(*p) = 272;`, and `p <- 0x81 << 1` and `p +<- (0x80 + 0x80)` also compiled. Each is now E0910,
  and the message names the value and the width. A divisor known to be 0 at the bitmap's width,
  such as `b <- 0x05 / (x & 0x00)`, is now E0800, or E0802 for `%`; it compiled and divided by
  zero at run time. Write a value that fits, or compute it in a wider integer and take the bits
  you mean with `[start, width]`.

- **A bitmap field read in arithmetic is an operand of its read type** (ADR-034, ADR-044, Issues
  #2618, #2714). A field of up to 8 bits is a `u8` operand and a field of 9 to 16 bits a `u16`;
  it counted at its own width, which no integer type has, so its arithmetic skipped the clamp and
  the conversion check. With a 4-bit field `HI` holding 15, `u8 r <- p.HI + 250` stored 9 and
  `u16 t <- p.HI + 250` stored 265; both now store 255 through `cnx_clamp_add_u8`, as `v + 250`
  does for a `u8 v`. `i64 r <- s.LO - 10` is now E0869 (sign change), and on a 12-bit field
  `u8 n <- t.HIGH + 1` is now E0869 (narrowing), where it cast the field to `uint8_t` before the
  addition and lost its top 4 bits. Arithmetic on a C header's bit-field now clamps the same way.
  Land the result in a type that holds it, or take the bits you mean with `[start, width]`.

- **`args.length` reports E0886** (ADR-058, Issue #2079). It reported E0867 ".length is not
  available on 'args'". It now reports that `.length` is deprecated, as it does on every other
  value; use `args.type_element_count`.

- **A read-only argument to a C parameter typed by a pointer typedef is E0900** (ADR-071, Issue
  #2541). With `typedef Device* DeviceRef;`, a read-only `Device device` passed to
  `void use_device(DeviceRef device)` is now E0900, as it already was for
  `void use_device_spelled(Device* device)`. The same holds for `typedef uint8_t* bytes_t;` with a
  read-only `u8[4]`, and for a handle typedef such as `TaskHandle` in
  `void task_delete(TaskHandle t)`. cnx accepted these before, and the C discarded `const`, which
  is a warning and an error under `-Werror`. Declare the argument `mut`, or give the C parameter a
  pointer-to-const type (`const_bytes_t`, `const Task*`). C++ headers' `typedef T* X;` and
  `using X = T*;` are read the same way.

- **A read-only binding passed to a parameter that is a pointer to a pointer is E0900** (ADR-071).
  `void reopen(Device** out)` and `void name_of(const char** out)` can store a new pointer through
  their argument. So `reopen(device)` with a read-only `Device device`, and `name_of(name)` with a
  read-only `cstring name`, are now E0900. Before, cnx passed `&device` and `&name`, and the callee
  could replace a binding that cnx treated as read-only. Declare the binding `mut`; a `mut` one is
  no longer a false E0899. A `const` between the two `*`s (`Point* const*`, `const char* const*`)
  means the callee stores no pointer, and such a call reports nothing.

- **A struct or a number passed to a parameter spelled as a pointer to a pointer is E0895**.
  Given `void point_far(Point** out);`, `point_far(corner)` with a `Point corner` transpiled to
  `point_far(&corner)`, and `point_far(count)` with a `u8 count` to `point_far(count)`. gcc warns of
  an incompatible pointer type for the first and of an integer-to-pointer conversion for the second.
  Both calls are now E0895. Pass a pointer the callee can store through: a handle such as a
  `PointRef` is passed by its address.

- **E0948 applies to a C function that returns a pointer to `uint8_t`** (ADR-045). Given
  `const uint8_t *first_byte(const char *text);`, `(void)first_byte(s + "x");` is now E0948 on
  every target. `uint8_t` is `unsigned char`, so the returned pointer can point into the string
  built for the argument, and that string does not outlive its block. Before, the call was E0948
  only on the host and only when the program included `<stdint.h>`; otherwise it transpiled. Copy
  the built string into a `string<N>` first, and pass that.

- **E0422's hint names the header to include** (ADR-030). For a bare call to a C library function
  that no include declares, the hint said `'printf' is available from stdio.h — try global.printf()`.
  Doing that gave a second E0422. The hint now reads `add #include <stdio.h>`.

### Fixed

- **An array copied into a declaration is copied, whatever names its type** (ADR-035, Issue
  #2491). A local whose type is a C header's array typedef (`hw_bytes_t copy <- pattern;`) was
  emitted as `const hw_bytes_t copy = pattern;`, which C rejects as an invalid initializer. It is
  now zeroed and copied element by element, as the `u8[4]` it names is.
- **An array copy's loop index has its header** (ADR-035). An array copied into a declaration,
  returned from a function, or written from a ternary arm other than a call is copied in a loop
  that counts in `uint32_t`. In a file that wrote no other `<stdint.h>` type, such as one copying
  only `f32` or `string<8>` arrays, cnx stopped with an internal error.
- **A function can return a C header's array typedef** (ADR-035). For
  `typedef uint8_t hw_bytes_t[4]`, `hw_bytes_t give()` was emitted as `hw_bytes_t give(void)`,
  which C rejects as a function returning an array, and its callers indexed the call once per
  element. It now fills a buffer its caller supplies, as `u8[4] give()` does, from a scope too and
  through a callback type made from it (ADR-029).
- **A header declares no C type the language knows by name as a struct**. A function or variable
  of such a type, such as `uint8_t`, `uint_fast8_t` or `size_t`, in a file that reached its system
  header only through another header, made the header emit `typedef struct uint8_t uint8_t;`, which
  conflicts with `<stdint.h>`'s own. The header includes the system header that declares the type
  (`<stdint.h>`, `<stddef.h>` or `<stdbool.h>`) and declares nothing more for it.
- **A header declares a type that only an unread header declares by including it** (ADR-030). A
  function or struct field of a type such as `time_t`, in a file that reached `<time.h>` through
  another header, made the header emit `typedef struct time_t time_t;`, a guess that conflicts with
  `<time.h>`'s integer, and one taking a C++ template instance such as `Buffer<256, 16>` named the
  type with no declaration at all. The header now includes the file's own C headers, the only ones that can
  declare it, and a C header whose types only the implementation names stays out of it.
- **A header includes nothing for a variable it cannot declare**. A public variable of a type C
  cannot name, such as a C++ template instance or a namespaced type, is left out of the header, but
  the header still included the C++ header declaring its type. When that header had no include
  guard, the file's own implementation included it twice and did not compile.
- **A header declares no struct for an unsized `string` parameter** (#2160). A function taking a
  `string` with no capacity made its header emit `typedef struct string string;` beside the
  `const char*` it declares the parameter as.

- **A critical section on a non-Cortex-M ARM core stops at cnx's `#error`** (ADR-050). The
  interrupt wrappers' ARM branch was selected by `__arm__` or `__ARM_ARCH`, which AArch64 and
  32-bit Cortex-A and Cortex-R compilers also define, so they took the PRIMASK code and the
  assembler rejected it (`unknown mnemonic 'cpsid'`). The branch now requires the M profile
  (`__ARM_ARCH_PROFILE == 'M'`), and any other core reaches the wrappers' `#error`.
- **A configured compiler is checked for plain-`char` signedness** (ADR-049). The probe of
  `--configured-compiler` compared the integer widths and endianness, identical on the catalog's
  two Linux rows, so an x86-64 `gcc` was accepted for `--target linux-aarch64` and cnx read a
  C header through a compiler whose plain `char` the row does not describe. GCC and Clang define
  `__CHAR_UNSIGNED__` exactly when plain `char` is unsigned, so the probe reads that macro too
  and rejects the mismatch. The probe measures the build the project configures: a
  `compile_commands.json` that sets plain-`char` signedness with `-fsigned-char` or
  `-funsigned-char` — including GCC's negated spellings, last option winning —
  contributes that option to the configured compiler's probe argv, as the database
  already contributes its defines and search paths, so a project setting its signedness
  by flag is no longer rejected by its own probe. The option travels only with
  the driver the database names: each flag is recorded for the driver of the
  command that set it, so in a mixed C/C++ database another driver's flag
  never answers for the probing one — `CNX_CROSS_COMPILER` drops the flag
  when it names a different compiler binary, and keeps it when it repeats
  the same one, including one spelled differently: the override counts as
  the same compiler when both names resolve to one binary, the bare name
  found along `PATH` the absolute path the database wrote — and at a tool
  that runs the compiler its invoked name names (ccache's compiler-named
  links), when the compilers it would run are one: each name is looked
  up the way ccache looks it up -- in its non-empty `CCACHE_PATH` where
  set, `PATH` otherwise, its own links skipped -- and the compilers
  found are one. One clang is one compiler too, unless the two names
  select a different target (a target triple) or driver mode (C++).
  A lookup or selection that decides nothing drops the flag.

- **A compound assignment uses the same overflow rule as the expression it is short for**
  (ADR-044, Issue #2621). On a `wrap u8 viaCompound` at 250, `viaCompound +<- k` with a plain
  `u8 k` of 10 wrapped to 4, but `viaCompound <- viaCompound + k` saturated to 255. Both now
  saturate (`cnx_clamp_add_u8(viaCompound, k)`), because an operation that mixes modifiers
  saturates. This applies to `+<-`, `-<-` and `*<-` on a variable, an element, a field and a scope
  member. To keep wrapping, declare the operand `wrap` too: a `wrap` operand or a literal beside a
  `wrap` target still wraps.

- **A compound assignment on a C header value clamps** (ADR-044, Issue #2617). `total +<- 1` on a
  header's `uint8_t total` at 255 was emitted as `(uint8_t)(total + 1U)` and stored 0. It is now
  `cnx_clamp_add_u8(total, 1U)` and stores 255, as `total + 1` already did. The same fix applies to
  a field of a header struct.

- **A cast that names a modifier applies it to the operations inside the cast** (ADR-024, ADR-044,
  Issue #2732). `(clamp u16)(c - d)` over `wrap u8` operands 200 and 201 was emitted as
  `(uint16_t)(c - d)` and gave 65535. It is now `(uint16_t)(cnx_clamp_sub_u8(c, d))` and gives 0.

- **A compound write through an index with a side effect in a `for` header is E0715** (ADR-068,
  Issue #2731). `for (...; ...; levels[next()] +<- 1)` stopped with an internal error. It is now
  E0715, because the write is more than one statement. Move the write to the end of the loop body.

- **A C++ header's typedefs are read as types** (ADR-024, Issue #1213). A non-pointer `typedef`, at
  file scope or in a namespace, was collected as a variable, and a `using` alias inside a namespace
  was recorded by its bare name. A value out of range for either passed without a check:
  `TopByte tooWideTop <- 300` and `Sensor.Count tooWide <- 70000` are now E0868. An array typedef
  such as `typedef uint8_t Buffer[4];` is an array, and `buffer[1] <- 300` is E0868.

- **A variable of a type that no value has is E0962**. A variable, a field or an element typed
  `void`, a `void` typedef, or a C function type such as `typedef uint8_t Fn(int);` was emitted as
  written: `Fn f <- 300;` became `const Fn f = 300U;`, which C rejects. To hold a function, use a
  C function pointer typedef, or a cnx function's name as a callback type (ADR-029).

- **A field name that a struct does not declare is E0963** (ADR-014). `{ a: 1, z: 2 }`, `p.z <- 1`
  and a read of `p.z` were emitted into C, which rejected them. This applies to a cnx struct, to a
  C header's struct when its header shows every member, and to a header variable whose struct type
  has no name. The error lists the fields that the struct declares.

- **A struct initializer's fields take the types of the struct it builds** (ADR-014). Inside a
  scope that declares its own `Point`, `global.shared <- { x: 300 }` writes the global `Point`,
  whose `x` is a `u8`. It was emitted as `.x = 300U`; it is now E0868. An array of one struct type
  copied into an array of another is E0866, where C rejected the element copies.

- **A C prototype whose one parameter is an unnamed typedef declares the function** (ADR-010). The
  C header parser lost `uint8_t scale(uint8_t);`, so each call to `scale` was a false E0422.

- **A value can be written to a member whose struct type has no name** (ADR-014). In a function
  with a `mut Panel panel` parameter, `panel.timing <- { clock: 1000, width: 320 }` stopped with an
  internal error when the header declared `timing` as an unnamed struct. C now writes it through
  the enclosing named struct, `panel->timing = ((Panel){ .timing = { ... } }).timing;`, and C++
  through `decltype(panel.timing)`. Where no enclosing place has a named type, such as a header's
  `extern struct { uint8_t a; } loose;`, a struct initializer is E0968; write each field instead.

- **A C++ member function named `size` is called as a member function**. `box.size()` on a C++
  struct stopped with an internal error, because it was read as a string's `.size`. It now calls
  the member.

- **`.type_bit_length` and `.type_byte_length` of a header struct are correct, or an error**
  (ADR-058). For `uint8_t a : 3, : 4;` the unnamed padding took the name `a`, so
  `.a.type_bit_length` folded to 4. It is now 3. A struct with a member that a macro writes
  (`HEADER_FIELDS;`) folded to the size of the fields that cnx could see. Its length is now E0867.

- **An array of structs initialized from struct values meets MISRA C:2012 Rule 9.3**.
  `Point[2] pair <- [first, second]` was emitted as `{first, second}`, and cppcheck reads that list
  as a partial initialization. C now names each index: `{[0] = first, [1] = second}`. C++ output
  does not change.

- **A helper file's parameter keeps its name whichever file includes it** (ADR-057). A global `raw`
  in the including file renamed the parameter `raw` of a helper's `u8 pass(u8 raw)` to `pass__raw`,
  though the helper cannot see that global. The helper's `.h` and `.c` therefore changed with each
  file that included it.

- **A bitmap field 31 or 32 bits wide reads its value** (ADR-034, Issue #2241). For
  `bitmap32 Wide { VALUE[32] }`, `w.VALUE` was emitted as `((w >> 0) & 0x0)`, which always reads 0.
  A 31-bit field's read used `& 0x-80000001`, which is not C. The masks are now `0xFFFFFFFFU` and
  `0x7FFFFFFFU`. Every field-read mask now has a `U` suffix (MISRA C:2012 Rules 7.2 and 10.1), and
  a 1-bit field's read is `& 0x1U` where it was `& 1`. Other generated C for field reads changes in
  only those characters.

- **The other whole-bitmap operators are computed at the bitmap's width** (ADR-034, Issue #2583).
  `/`, `%`, `<<`, `>>`, `&`, `|`, `^` and `~` are computed in an unsigned type of at least 32 bits
  and reduced to the bitmap's width. On a `bitmap24`, `w <- ~w` was emitted as `w = ~w;` and set
  bits 24 to 31 of the `uint32_t` that holds it; it is now an exclusive or with `0xFFFFFFU`.

- **A write through a length property is E0977** (ADR-058, Issue #2079). A length property is a
  compile-time fact of a type, not storage. `p.type_byte_length <- 3`, `Point.type_bit_length <- 3`
  and `p.type_byte_length +<- 1` transpiled without a diagnostic to C such as
  `p.type_byte_length = 3;`, which the C compiler rejects. Each is now E0977, also when a subscript
  follows the property (`p.type_bit_length[0] <- true`) or the type is declared in an included
  file. A removed name such as `.byte_length` keeps its own E0886.

- **A shift of a whole-bitmap operation is judged at the bitmap's width** (ADR-034, MISRA C:2012
  Rule 12.2). On a `bitmap32` with a `u16 x`, `d <- b * x >> 16` was E0873, judged against the
  16 bits of `x`, and it now compiles. On a `bitmap16` with a `u8 y`, `(h * y) << 16` is still
  E0873, and the message now gives the bitmap's 16 bits instead of the 8 bits of `u8`.

- **A `.cnx` file that only gathers other `.cnx` files writes a header** (ADR-010, ADR-030, Issue
  #1234). A relay is a file that declares nothing public, has no top-level `main`, and includes
  other `.cnx` files. A relay wrote no header, but a file that included it still included
  `relay-header-relay.h`, so its C failed with `No such file or directory`. The relay now writes a
  header that includes the headers of the files it includes. A call through one relay, or through a
  relay of a relay, compiles and links.

- **A C++ direct call to a function used as a C callback passes a by-pointer argument by its
  address** (ADR-029, Issue #2140). Given `typedef uint32_t (*cpt_cb_t)(const CPt* p);` and
  `u32 phandler(CPt p)` handed to C as one, the C++ signature takes `const CPt* p`. A direct call
  still passed `phandler(a)` or `phandler(h.pt)`, which g++ rejects; it now passes `phandler(&a)`
  and `phandler(&h.pt)`. A value is passed as the address of the const temporary it binds, where it
  stands: `twice(&static_cast<const uint32_t&>(5U))`. A member passed to a `mut` pointer callback
  is passed as `fill(&b.val)`, where it was copied and the copy passed by value. The C output for
  these calls is unchanged.

- **A by-value parameter passed on to a callback's pointer parameter is passed by its address**
  (ADR-029, Issue #2575). In `u32 outer(u32 k) { return twice(k); }`, where `twice` takes
  `const uint32_t*` from its callback typedef, the call was emitted as `twice(k)`. gcc warned that
  it makes a pointer from an integer, an error under `-Werror`, and g++ rejected it. It is now
  `twice(&k)` in C and C++.

- **An indexed row of a 2D array passed to an array parameter decays to a pointer in C** (Issue
  #2574). With `u32 first(u8[4] b)` and `u8[2][4] m`, `first(m[1])` was emitted as
  `first(&m[1U])`. That is a `uint8_t (*)[4]` where the parameter is `const uint8_t*`, and gcc
  reports an incompatible pointer type. It is now `first(m[1U])`.

- **A `mut` argument to a C parameter typed by a pointer typedef is passed as that pointer**
  (ADR-071, Issue #2541). With `typedef Point* PointRef;`, a `mut Point corner` passed to
  `int32_t move_right(PointRef corner)` was a false E0899, and is now passed as
  `move_right(&corner)`. A `PointRef` passed to `int32_t move_up(Point* corner)` was a false E0895.

- **A C function reached through a header's own system include can be called** (ADR-010). Suppose
  a `.cnx` file includes only `"outer.h"`, `outer.h` includes `<stdlib.h>`, and a header it
  includes in turn includes `<ctype.h>`. Calling `abs`, `toupper` or `isblank` was then E0422.
  Which calls failed depended on whether the C library defines the function as a macro: `abs` and
  `toupper` on the host, and `toupper` and `isblank` on atmega328p. All three now resolve, as C's
  textual includes say. A file that reaches such a header only through another `.cnx` file still
  gets E0422.

- **A hand-written header that includes a header the run writes is read without it** (ADR-010).
  Suppose a C header `hand.h` includes `gen.h`, the header cnx writes for `gen.cnx`. On a fresh
  checkout, cnx stopped with E0517 (`'hand.h', reached through this include, cannot be
preprocessed`), because `gen.h` did not exist yet. cnx now reads `hand.h` without `gen.h`, and a
  run gives the same result whether or not a copy of `gen.h` is on disk. A condition in `hand.h`
  that tests a macro `gen.h` defines (`#ifdef CNX_GEN_H`) is then decided as if the macro were
  undefined, while the C build sees it defined. cnx prints a warning for each such condition, naming
  the line, the macro and the header.

- **A C++ header's parameters are read as a C header's are** (Issue #2095). With
  `int32_t widen(struct Box* box)`, `widen(b)` was a false E0895 ("points to int"); it now passes
  `&b`. `void fill(uint8_t data[4])` given a read-only `u8[4]` reported nothing, and g++ rejected
  the C++; it is now E0900, and a `mut` array passed to it is no longer a false E0899. A function
  returning `cstring` passed to a `char* (*make)(void)` parameter gave an E0896 warning, and g++
  rejected the C++; it is now E0879.

- **A C header's `#include <...>` is searched along the include path only** (ADR-010). Consider
  `lib/sensor.h` with `#include <calibration.h>`, where one `calibration.h` is on the search path
  and another sits beside `lib/sensor.h`. cnx read the second, as a compiler does only for a quoted
  include. A call to what the compiler's `calibration.h` declares was a false E0422.

- **A file names a C header's struct the way its own headers declare it**. Suppose one header
  declares `struct cfg { uint8_t a; };` and another declares `typedef struct { uint32_t b, c; } cfg;`.
  A file that included only the second wrote `struct cfg` in its parameters, compound literals,
  `sizeof` and header prototypes. C reads `struct cfg` there as a new, incomplete type, so the file
  did not compile. It now writes `cfg`.

- **A header that names a `<stdint.h>` type does not carry its source's other C includes**. In a
  file that included `<stdint.h>` and `"unguarded-pair.h"` and declared `uint8_t first(uint8_t x)`,
  the generated header included `"unguarded-pair.h"` as well. That header has no include guard, so
  the `.c` read it twice and failed with `redefinition of 'struct Pair'`. The generated header now
  includes only `<stdint.h>`, as it already did when the file did not include `<stdint.h>` itself.
  For the same reason, the Teensy 4 example's generated `blink.h` no longer includes `<Arduino.h>`.

- **Including a system header first no longer changes what a program reports**. Adding a
  `<stdint.h>` or `<stdio.h>` include before a program's own includes changed its diagnostics in
  four ways. A hand-written C++ header that includes a header cnx generates, as in #328's program,
  gave a false E0425 ("defined in multiple languages"). A call to a C++ overload lost its E0895
  and E0896, and a header macro that is redefined or removed with `#undef` lost its E0946. On
  atmega328p only, a `uint64_t` function given to a `u32` callback lost its E0879, and a second
  E0507 appeared at the include before the one that reaches C++. Each now reports what the program
  reports without that include.

## [0.4.1] - 2026-11-29

### Added

- **Register types with fixed-address instances** (ADR-072, Issues #2449, #2029). A `register`
  declaration is now a layout with no address, and each member is written `offset access type name`.
  `Type NAME(address);` places an instance of the layout, at file level or as a scope member. The
  address and every offset are compile-time constants (literals, consts and arithmetic over them),
  so the generated macros hold plain numbers:

  ```cnx
  u32 GPIO_BASE <- 0x401B8000;

  register GpioPort {
      0x00 rw u32 DR,
      0x18 w1c u32 ISR,
  }

  GpioPort GPIO1(GPIO_BASE);
  GpioPort GPIO2(GPIO_BASE + 0x4000);
  ```

  `GPIO2.DR <- 2;` writes through `#define GPIO2__DR (*(volatile uint32_t*)(0x401BC000U))`. Any
  reserved word may name a register member, a struct field or a bitmap field, so a datasheet's
  `ISR` is written as it is. Before, that was a raw ANTLR error. The new errors:
  - E0931: an address that is not constant, is negative, or runs past the target's pointer range.
  - E0932: an offset that is not constant.
  - E0934: an instance declared inside a function.
  - E0936: a register type used anywhere except as an instance's or a parameter's type.
  - E0937: an instance used as a type.
  - E0935: a C++ constructor given an expression (`Sensor s(10 + 1);`), which used to be a parse
    error.

- **Register parameters and offset groups** (ADR-072, Issue #2449). A function can take a register
  type, `void setPin(GpioPort port, u8 pin)`, and each call binds it to an instance:
  `setPin(GPIO1, 13)`. The C takes a pointer to a layout struct: `setPin(GpioPort* port, …)`,
  called as `setPin((GpioPort*)0x401B8000U, 13U)`. Each member's offset and size get a
  `_Static_assert` (`static_assert` in C++), so a file with a register parameter needs C11. Members
  that the hardware reaches through one address are written as a group, and each member keeps its
  own access mode:

  ```cnx
  register Uart {
      0x00 {
          ro u8 RBR,
          wo u8 THR,
      },
      0x05 ro u8 LSR,
  }
  ```

  The new errors:
  - E0938: two members overlap outside a group.
  - E0939: a member's offset is not a multiple of its size, in a register that has an instance or
    a parameter.
  - E0940: the argument is not an instance of the parameter's register type.
  - E0941: a function with a register parameter is used as a callback type.
  - E0942: a register instance or parameter is read, assigned or stored whole.
  - E0943: a register parameter is declared `mut`. A member's access mode controls its writes.

  A member named with a C or C++ keyword is spelled `cnx__<name>` in the layout. An enum member is
  as wide as the target's compiler makes the enum, so one register map can pass E0938 and E0939 on
  one target and fail them on another.

- **A function's return type and a cast take `clamp` or `wrap`** (ADR-044, Issue #1703).
  `wrap u8 ring() { ... }` declares a call result that wraps. This works for a scope method and
  for a call into another file. A cast chooses its own behavior with `(clamp u16)w` or
  `(wrap u16)a`. A cast with no modifier keeps its operand's behavior, so `(u16)w` of a `wrap`
  value wraps.
- **Inside a function, an array can be copied whole from another array of the same element type
  and shape** (ADR-035, Issue #1209). A declaration, an assignment target or an argument now takes
  `u8[4] b <- a;` and is written as an element-by-element copy. Before, any source other than a
  list was E0866. A different shape is still E0866. At file scope, and for an array whose size is
  inferred, only a list is accepted, and a struct initializer's array field still takes a list
  (#2411).
- **A string range write can have a start known only at run time** (ADR-045, ADR-007, Issue #2373).
  `s[i, 2] <- "ab";` was E0859. It is now `s[i] = 'a'; s[i + 1U] = 'b';`, and the start is read
  once. The length must still fold, and a folded start is bounds-checked (E0860).
- **An `esp32c5` target** (Issue #2550) for the ESP32-C5, a single RV32IMAC core. Its facts are esp32's except
  `long double`, which is 128 bits on RISC-V ILP32 (64 on Xtensa). Like `esp32`, it names no
  toolchain, so no compiler in the test matrix checks it.

### Changed

- **ADR-111 (Safe Hardware Abstraction) is now ADR-072**: its target release moved from v2 to v1,
  so it left the `1xx` band. Every reference, including older entries in this changelog, now uses
  the new number, and `111` may be reused (owner's ruling, 2026-11-18).
- **The library reports a cnx symbol's language as `"cnx"`** (Issue #2173). `TLanguage`, the
  type of `ISymbolInfo.language`, is `"cnx" | "c" | "cpp"`. Code that compares `language` with
  the cnx value must compare it with `"cnx"`.
- **The Prettier plugin is `@smeltworks/prettier-plugin-cnx` and its parser is `cnx`** (Issue
  #2182). A Prettier config names `parser: "cnx"`.
- **`CNX_CROSS_COMPILER` names the compiler a project reads its headers with** (Issue #2166).
  No other variable is read. Set it in build scripts and CI.
- **Generated files say `generated by cnx`** (Issue #2168). The banner every generated `.c`,
  `.cpp`, `.h` and `.hpp` file opens with is now ` * generated by cnx from: <file>` (or
  ` * generated by cnx` with no source), and the interrupt-mask fallback reads
  `#error "cnx: …"`. Tooling that matches the banner must match `generated by cnx`. Header
  discovery recognizes only this banner (#2183), so a header an earlier release generated reads
  as a hand-written C header: delete generated headers before the first run with this release,
  and let it write them again.
- **A generated quoted `#include` is spelled from the file that carries it** (ADR-010, Issues
  #2272, #1473, #1746). A file's output no longer depends on which entry pulled it in, and it
  compiles with no `-I` where `cnx` wrote it. A header in a subdirectory names its sibling as
  `"bitmaps.h"`, not `"lib/bitmaps.h"`, and a `.c` names its own header as `"uart.h"`, or
  across the split with `--header-out` (`"../../include/lib/a.h"`). A quoted C header found
  beside a `.cnx` is named by a path back into the source tree (`"../../src/lib/dev.h"` with
  `-o out`). The cost: output is tied to where it was written relative to the sources, so a
  build that copies generated output elsewhere (a Docker context, a vendored `gen/`) and
  compiles it with `-I` flags that used to work now fails. Generate in place, or regenerate
  where it is built. Angle includes and includes found along the search path are unchanged.
- **`atomic` implies `mut`, and `atomic mut` is error E0919** (ADR-049, ADR-071, Issue #2233).
  An `atomic` binding is writable on its own, so `atomic u32 count <- 0;` is now written, not
  read-only, and generates `volatile uint32_t`, not `const volatile`. Every `atomic mut`
  declaration, until now the only way to write a working atomic, must drop `mut`. An `atomic`
  nothing writes is E0899 ("remove `atomic`"), and `atomic const` is E0898.
- **New errors for bitmap and bit access** (ADR-007, ADR-034): a compound operator on a bitmap
  field (`flags.Mode +<- 1`) is E0857 (#2159); a field of a bitmap array that names no whole
  element (`a.A` on `F[2]`) is E0921 (#2186); a constant bit index or range past the indexed
  value's width (`small[20]` on a `u8`, `p.Mode[3]` on a 3-bit field) is E0920 (#1808).
- **A bit of a bitmap field is a bit of the bitmap** (ADR-034, Issue #2251): `p.Mode[1]`, with
  `Mode` at bits 4-6, reads and writes bit 5 of `p`, on a variable and on a register member.
- **A `volatile` is never a compile-time value** (ADR-064, Issue #2254): a read-only volatile is
  read where it is used, never inlined as its initializer, and does not size an array (E0909).
- **The command is `cnx`** (Issue #2164). No other name is installed, so a script, Makefile or
  `package.json` runs `cnx`. `cnx --version` prints `cnx v<version>`, and `cnx --help` names
  `cnx` throughout. The config file names, the PlatformIO build script and the npm package name
  are cnx's too (#2165, #2174, #2181).
- **Config files are `cnx.config.json`, `.cnx.json` and `.cnxrc`** (Issue #2165): the first
  non-empty one in a directory is read, and no file under any other name is. `--pio-install`
  updates whichever config the project already has.
- **`.cnx` is the only cnx source extension** (Issue #2167). A file with any other extension is
  not cnx source, as an input or as an include.
- **PlatformIO's build script is `cnx_build.py`** (Issue #2174). `cnx --pio-install` writes
  `cnx_build.py`, which runs `cnx`, and adds `pre:cnx_build.py` to `extra_scripts`. A build without
  `cnx` on PATH now fails with `cnx not found on PATH: npm i -g <package>`, not a Python traceback.
  `cnx --pio-uninstall` removes the script and its entry. Both commands read
  `extra_scripts` as PlatformIO does: a one-line list split at `, `, a value on the key's line that
  continues on indented lines below it, and no commented-out line; uninstall keeps every other script.
  A `${section.option}` reference is expanded first, as PlatformIO does, to choose how the hook is
  added; one only the build machine can expand, such as `${sysenv.X}`, stops install with a request
  to add `pre:cnx_build.py` by hand.
- **Diagnostics name the language `cnx`** (Issue #2169). Errors, warnings, help lines, the
  "no source files found" result and the formatter's errors say `cnx`, as in
  `cnx has no 'sizeof'`, and a symbol-conflict listing labels the language `cnx`. Tooling that
  matches on message text must match `cnx`. The MISRA Rule 14.3 comment on a `forever` loop in
  generated C reads "for cnx `forever`".
- **A config is read from the project root, and never from a directory above it** (Issue #2261).
  The project root is the nearest directory, from the entry file up, that holds a config,
  `platformio.ini`, `.git` or `package.json`. It already decided the include directories and the
  `.cnx/` cache; a separate search for the config went on past the `.git` or `package.json`, so a
  run could take its settings from one directory and its root from another. A config above the
  nearest `.git`, `package.json` or `platformio.ini` no longer applies: a shared config above
  several PlatformIO projects, or a `~/.cnxrc`, must be copied into each project that needs it. An
  empty config file marks the root and means the default settings, and an unreadable one warns;
  both used to pass the search on to a config above. `--pio-install` no longer shadows an
  ancestor's config (#2235), since none applies.
- **The repository moved to [smeltworks/cnx](https://github.com/smeltworks/cnx)** (Issue #2180).
  Links and git remotes under the old repository name redirect; update a clone with
  `git remote set-url origin https://github.com/smeltworks/cnx.git`. The coverage report moved
  to [smeltworks.dev/cnx](https://smeltworks.dev/cnx/coverage/), and GitHub does not redirect
  Pages, so a link to the old report is broken. Sonar analysis moved to the `smeltworks_cnx` project in the
  `smeltworks` SonarCloud organization: SonarCloud reports on a pull request only for a repository its
  organization's GitHub binding owns. Earlier history stays in the previous SonarCloud project.
- **The npm package is `@smeltworks/cnx`** (Issue #2181). Install with
  `npm install -g @smeltworks/cnx`; the unscoped `cnx` name on npm is another author's package.
- **A `critical` block on host or esp32 is error E0916** (ADR-050, Issues #1147, #1789).
  Disabling interrupts does not shut out every other execution context there: host
  cannot disable them from user space, and esp32 has a second core. The IRQ wrappers'
  "assume CMSIS" arm is gone. C compiled for a compiler the wrappers have no arm for
  now stops at an `#error`, so host-side tests can no longer stub `__disable_irq`.
- **Target descriptions are schema version 2** (ADR-049, ADR-072): every description gives
  `interrupt_mask` and `short_enums`. An inline description needs `#pragma interrupt_mask true` or
  `false`, and `#pragma short_enums true` or `false`, or it is E0514. `short_enums` records whether
  the target's compiler sizes an enum to the narrowest of 8, 16 or 32 bits that holds its values.
  That fact decides how wide an enum-typed register member is.
- **The ADR-004 register form `register NAME @ ADDRESS { MEMBER: TYPE ACCESS @ OFFSET }` is
  removed** (ADR-072, ADR-004). It is now a parse error, in a scope too. Declare a layout and an
  instance of it: `register GPIO @ 0x40000000 { DR: u32 rw @ 0x00, }` becomes
  `register Gpio { 0x00 rw u32 DR, }` and `Gpio GPIO(0x40000000);`. If the instance keeps the old
  name, the generated macro names (`GPIO__DR`) do not change. ADR-004 is superseded. E0429 is
  retired, and a register instance in a type position is E0937.
- **A value wider than a bitmap field is E0869** (ADR-072, ADR-034, ADR-024, Issue #2449). With a
  `u8 m`, `f.Mode <- m` on a 3-bit field was silently masked to `(m & 0x7U)`. It is now E0869, with
  the help `value[0, 3]`, on a plain bitmap and on a register member. A typed constant is judged by
  its type, as a variable is, so `u8 FITS <- 7; f.Mode <- FITS;` compiled before and is now E0869. A
  literal that fits (`f.Mode <- 7`) still compiles. A bit extraction or a field copy is judged by
  the bits it carries: `f.Mode <- m[0, 3]` compiles, but `m[0, 4]`, a 4-bit field,
  `u8 x <- w[0, 16]` and `bool on <- m[0, 3]` are E0869.
- **A C header bit-field follows a bitmap field's rules** (ADR-034, Issues #2494, #2535, #2536,
  #2546). With `unsigned int mode : 3` in a header, `r.mode <- 13` is E0881, `r.mode <- m` with a
  `u8 m` is E0869, and `r.mode +<- 1` is E0857; a header struct initializer is checked field by
  field. A field whose type does not say `signed` or `unsigned` (`int`, `short`, `char`,
  `int32_t`) is E0944 when read or written, because `-funsigned-bitfields` changes its range:
  declare it `signed int` or `unsigned int`. A width written as an expression or a macro (`1 + 2`,
  `MODE_BITS`) is read through the macros of the files that include the header. If cnx cannot be
  sure of a width, any access to the field is E0946, and the message names the cause: a macro that
  a header `#undef`s or redefines, a macro with the name of a declared value, or a value that
  differs between including files or between a 16-bit and a 32-bit `int`.
- **A header struct's array field is initialized like a cnx array** (ADR-035, ADR-024).
  `{ data: [7*] }` fills every element of the field's C size. A short list is E0866. A string
  literal must leave room for its terminator: `{ tag: "cfg" }` into `char tag[3]` is E0864.
- **An assignment across essential type categories is E0945** (ADR-024, MISRA C:2012 Rule 10.3,
  Issues #2372, #2492). These all compiled and are now E0945: `u8 d <- 'a'`, `a <- true`,
  `a <- color`, `bool b <- n`, `bool b <- 1`, `f.Mode <- 'a'`, and `f.Enable <- 1` on a one-bit
  field. The check applies at every conversion position: declarations, assignments, returns,
  arguments, array elements, field initializers and ternary arms. Write the conversion instead:
  `(u8)'a'`, `(u8)color`, `(flag = true) ? 1 : 0`, `n != 0`, `f.Enable <- true`. `a +<- 'x'` stays
  valid, because MISRA makes an exception for it.
- **A `cstring` is an operand of comparisons only** (ADR-046, ADR-006, Issue #2348). Before,
  `strcmp(c_pos + 1, "lo")` compiled to pointer arithmetic. Now these are E0925 on a cstring:
  binary `+`, `-`, `*`, `&` and `<<`, unary `-` and `~`, and `+<-`. A `string<N>` or a string
  literal beside a number (`haystack + 1`, `"hello" + 1`, `haystack + flags`) is also E0925. Pass
  the cstring whole, or copy it into a `string<N>` and take a substring.
- **A `cstring` is `const char*`, `mut` or not** (ADR-046, Issue #2311). `mut` reassigns only the
  pointer. A `mut cstring` used to be `char*`, so assigning it a string literal emitted
  `char* = "..."`, which ISO C++ forbids. Some places can let C write the characters: a `char*`
  parameter, field, element or return, or a `void*` or `...` argument. A cstring passed or stored
  in one of them is now E0900. A function that returns `cstring`, paired with a C function pointer
  that returns `char*`, is E0879. Declare the C type `const char*`, or copy the value into a
  `mut string<N>`.
- **A NULL check holds only where it proves the value is not NULL** (ADR-046, Issue #2060). A
  `!= NULL` check used to continue into the `else` arm and past the `if`, so `fclose(c_a)` in those
  places compiled without E0908. It is now E0908. The check now holds through `&&`, `||`, `?:`, `!`
  and `= false`, and after a guard clause whose every path returns:
  `if (c_a = NULL || c_b = NULL) { return 0; }` checks both values.
- **A value read by its own assignment is checked for initialization** (ADR-015, Issues #2035,
  #1726). `mut u32 x; x <- x + 1;` compiled. It is now E0381, and so are `x +<- f(x)` and a read of
  an unwritten variable in a `for` header. A `for` update is checked after the body, as a statement
  is.
- **E0810 on a character beside an integer names the cast** (ADR-024, Issue #2499). With a `u8 c`,
  `c = ':'` was already E0810; the help now says to cast the character to the integer operand's
  type: `c = (u8)':'`.
- **An array or a string declared in a `for` header is E0917** (ADR-036, Issues #1823, #1646,
  #2073). A `for` header declares one scalar loop variable. `for (u8[3] v <- [1, 2, 3]; ...)`
  was emitted as `uint8_t v = {1U, 2U, 3U}`, which gcc rejected at `v[2]`, and
  `for (string<8> s <- "ab"; ...)` as `const char s = "ab"`. The C-style `for (u32 c[2]; ...)`
  and a header typedef that names an array (`typedef uint8_t Buf[4];`, `for (mut Buf b; ...)`)
  compiled until now, and they are E0917 too. Declare the array or string before the loop.
- **Inside a list, an element must be a list at every level that still has dimensions** (ADR-035,
  Issue #2195). `u8[2][2] a <- [1, 2]` was accepted as C's brace-elided partial initialization.
  `[row, row]` and a string array's `[names[1], names[0]]` emitted pointers as elements. Each is
  now E0866: a row takes a list, and an element of a string array's list is a string literal. A
  plain fill-all for an array of rows, `u8[4][4] g <- [0*]`, was accepted until now and is E0866
  too: write `[[0*], [0*], [0*], [0*]]`. `string<8>[4] names <- [0*]` is E0866: write `[""*]`.
- **A string that does not fit its target is E0864 at every position** (ADR-045, Issues #2191,
  #2232, #2239, #2236). E0864 checked only a declaration from a literal or a bare name. Each of
  these truncated silently and is now E0864: an assignment (`s3 <- s8`, `s3 <- a + b` into a
  `string<3>`), a parenthesized initializer (`("abcdef")`), a declaration from a field or an
  element (`string<4> t <- c.name` from a `string<8>`), an argument for a `string<N>` parameter,
  and a string field in a struct initializer. Widen the target, or shorten the value.
- **A substring's length must be a compile-time constant** (ADR-045, Issue #2240).
  `string<4> t <- src[0, n]` wrote past `t` when `n` was larger than 4. A run-time length is
  now E0922 wherever a substring is read. Write the length as a literal or a const. The start
  can still be computed at run time.
- **A C header function given to a callback slot is checked against the callback's signature**
  (ADR-029, Issue #1619). E0879 compared only cnx functions, so a C function with the wrong
  return type or parameter count was accepted. It is now compared by C type under the target's
  compiler. With `unsigned long millis(void);` in a header, `{ tick: millis }` for a `u32`
  callback is accepted on stm32f4 and AVR, where `uint32_t` is `unsigned long`. On host x86-64,
  where it is `unsigned int`, it is E0879. A variadic C function matches no callback type. In
  `--cpp`, a C function that takes a pointer where the callback has a `mut` parameter is E0879.
  A C header parameter whose type name contains `const` (`constants_t c`) is no longer read as
  `const` (#1377).
- **Each operator accepts only the operand types MISRA C:2012 Rule 10.1 lists for it** (ADR-017,
  ADR-045, Issues #1191, #1798, #1772, #1864). Analysis banned a few types and passed every
  other type to C. With `u8[3] row`, `u8 b <- row + 1;` emitted clamp arithmetic on the array's
  address. With an `f32 k`, `k << 1`, `k & 1`, `~k` and `k <<<- 1` emitted C that gcc rejects.
  An operand outside its operator's set is now E0925. That covers an array (whole or partly
  indexed), a struct, a float under a bitwise or shift operator, an enum outside its own member
  values, and a char under `* / % & | ^ << >>` or prefix `-`/`~`. Two kinds of code that
  compiled before are now errors. Enum arithmetic such as `EColor.COUNT + 1` needs a cast:
  `(u32)EColor.COUNT + 1`. Char arithmetic such as `s[0] >> 4` needs one too:
  `(u8)s[0] >> 4`. Inside an enum's own member values a member is an `i32`, so
  `WRITE <- Perm.READ << 1` there is E0805.
- **A qualified type used above its definition is E0426** (ADR-030, Issue #1332).
  `struct Top { S.Holder h; }` above `scope S { public struct Holder { u32 x; } }` compiled
  only because scope structs happened to be defined first. It is now
  `type 'S.Holder' is not defined here: it is used before its definition`, the same error the
  bare spelling gets. This applies to `this.T`, `global.T` and `Scope.T`. Move the definition
  above its use.
- **A function call anywhere in a controlling expression is E0702** (MISRA C:2012 Rule 13.5,
  Issue #2332). E0702 saw only calls at the top level of an `if`, `while`, `do-while`, `for`
  or ternary condition. A call inside a subscript, such as
  `while ((i < 3) && (arr[w({ s: t, n: 1 })] = 1))`, was accepted. Store the result in a
  variable first.
- **A `bool` and a 1-bit bitmap field take no bit index** (ADR-007, Issue #2354). With
  `mut bool done`, `done[1] <- true` emitted `done = (done & ~(1U << 1)) | (1U << 1)`, which
  sets the whole bool, and `done[1]` read back as `(done >> 1) & 1`, which is always 0. Both are
  now E0856, and so is `ready[1][0]` on a `bool[4]`. Write `done` or `ready[1]`.
- **One level holds one name, whatever declares it** (ADR-057, Issue #2380). A file-level variable,
  struct, enum or function with the same name as a scope (`u8 LED <- 5;` beside `scope LED { … }`)
  compiled with no error, because duplicates were grouped by kind. It is now E0425, the same as
  declaring `u8 LED` twice. Rename one of them. A second `scope X` block still reopens the scope,
  and a scope member, parameter or local that shares a file-level name still shadows it.
- **A C header's names are visible only in a `.cnx` whose own `#include` lines bring the header
  in** (ADR-010, ADR-030, Issue #1881). A macro, function, variable or type that a file reaches
  only through another `.cnx` file's include is now E0427 for a value or macro, E0426 for a type,
  and E0422 (`'hw_reset' is not declared in any included header`) for a call. Before, the use was
  accepted, and the output compiled only when the other file's generated header happened to
  include the C header. `mut u8[BUF_SIZE] x;`, with `BUF_SIZE` from a header that only `mid.cnx`
  includes, produced a `main.h` that failed with `'BUF_SIZE' undeclared`. Include the header in
  the file that uses it. A header still brings in every header it includes, system headers too,
  and names that a `.cnx` file declares stay visible through `.cnx` includes.
- **A comparison chain is left-associated, so its later levels compare a `bool`** (ADR-001,
  ADR-024, Issue #1373). `a = b = c` over integers is `(a = b) = c`, but analysis kept the first
  operand's category for the whole chain. So the chain compiled where its parenthesized form was
  rejected. It is now E0810 (`'a = b = c' compares the bool 'a = b' with 'c'`), and `a < b < c` is
  E0807, the same as the parenthesized forms. Write `(a = b) && (b = c)`.
- **A string's `.value_char_count` is a `u32`** (ADR-058, ADR-024, Issue #1742). It was a
  `size_t`. Storing it in a narrower type (`u8 n <- s.value_char_count`) is now E0869, and mixing
  it with a signed operand is E0810. Store it in a `u32` or wider, or cast explicitly. In the
  generated C, every string length read is `(uint32_t) strlen(s)`, and the cached length is
  declared `uint32_t cnx_len_s`. The count of a struct, bool, enum or array spells its type and is
  typed as `.type_char_count` is.
- **Arithmetic on C header values saturates as cnx arithmetic does** (ADR-044, Issue #2409). An
  operator written in cnx is cnx code, even when every operand is a C header function's result, a
  header variable, or an element or field of one. Such a value has no `clamp` or `wrap` of its own,
  so it takes the default, `clamp`, and `--debug` panics. `foreign_max() + foreign_one()` is now
  `INT32_MAX`, where it was C's `int` overflow. `safe_div` and `safe_mod` over such operands divide
  through ADR-044's helper, and `cnx_safe_plain_*` is gone. A header function's body and a macro's
  expansion stay C.
- **An integer header macro is range-checked as the literal it expands to** (ADR-024, Issue #2424).
  With `#define BIG 300`, `i8 n <- BIG`, `m +<- BIG`, an `i8` argument or return of `BIG`, and
  `safe_div`'s numerator or default of `BIG` on an `i8` output used to be accepted. Each is now
  E0868 (`Value 300 exceeds i8 range`). A `/` or `%` divisor is exempt (`m / BIG` is 0).
- **`x[a]` is `x[a, 1]` for every value** (ADR-007, Issue #1691). There is one subscript form, and
  a missing length is 1. A one-bit write of an integer stores `v ? 1U : 0U` in both spellings.
  Before, `x[i, 1] <- v` stored `v & 1`, so with `u32 six <- 6`, `b[3, 1] <- six` left bit 3 clear;
  it now sets it. On an array, `arr[i, 1]` is the element `arr[i]`, where it was a one-element
  slice: `arr[i, 1] +<- 1` was E0857 and is now accepted, and `arr[9, 1]` on a `u8[4]` is E0854. A
  one-bit integer read is masked with `& 0x1U`, not `& 1`.
- **New errors for writes into a string's characters** (ADR-045, Issues #1748, #2385). Writing a
  value that is not a character, a string or an integer (`s[2] <- true;`, a float) was accepted
  and is now E0928 (MISRA C:2012 Rule 10.3). A one-character write past the capacity
  (`s[9] <- 'x';` on a `string<8>`) was written out of bounds and is now E0860. A string longer
  than the span (`s[2] <- "xy";`, `s[0, 2] <- "ABC";`) is E0864. `s[1] <- "";` wrote `'\0'` and
  cut the string; it now writes nothing. A range write writes only the characters the source
  holds and leaves the rest of the range as it was (`s[0, 4] <- t`, with `t` holding `"je"`, turns
  `"hello"` into `"jello"`).

### Fixed

- **A local const whose every use folds is not declared** (ADR-016, Issues #1791, #1875). A
  local const read only as an array dimension, a bit-range width that folds, a `case` label or
  the initializer of another such const is written as its value at each use, so its declaration
  had no reader and `-Wall -Werror` rejected it as unused. Its declaration is now left out, as
  ADR-016 leaves out a private scope const's. A const also read at runtime, passed as a
  constructor argument or named as a C++ template argument keeps its declaration.
- **A local const `case` label compiles in C** (ADR-025, Issues #2493, #2105). It was written by
  name, and C switches only on an integer constant expression (C11 6.8.4.2p3), which a const
  object is not. It is now written as its value, as a file-scope const's label is (#2033). A
  u64 label past 2^53 is no longer E0717, and an enum-typed local label no longer stops on an
  internal error. A float or bool const label, local or file-scope, is now E0717: it has a value
  but not an integer one, and a file-scope bool was written as `case true:`, hiding a duplicate
  `case 1`.
- **A memory length is a `u32` operand** (ADR-058, ADR-024, Issue #1806). `.memory_bit_length`,
  `.memory_byte_length` and a string's `.memory_char_count` took the width of the operand beside
  them: with a `u8[300] buf` and a `u8 b`, `buf.memory_byte_length + b` clamped at `u8` and gave
  45, not 301. Each is now a `u32` on every subject and target. Code that compiled before is now
  an error where it narrows one (`u8 n <- buf.memory_byte_length` is E0869) or mixes one with a
  signed operand (`buf.memory_byte_length < s`, `+ s` or `* k` with an `i32` is E0810); cast
  explicitly. A string's `.memory_char_count` now sizes an array and initializes a file-scope
  value as its `.memory_byte_length` does, where it was E0909.
- **A concatenation that fills its `string<N>` compiles under `-Werror`** (ADR-045, Issue
  #1902). Its first part was copied with `strncpy` and each later part appended with `strncat`.
  gcc rejected the generated C with `-Wstringop-truncation` when the first part was exactly
  `N` characters long (`names[1] <- "eight ch" + "";` into a `string<8>[2]` element). Every
  part is now copied in with `cnx_string_copy`, as every other string copy is, so an element, a
  scalar, a declaration, an argument, a staged range write (`s[0, 8] <- full + "";`) or a
  struct initializer's field (`{ name: full + "", id: 1 }`) built from a concatenation compiles
  cleanly, whichever part fills it.
- **Narrowing, sign change and an out-of-range literal are rejected at every position a value
  lands in** (ADR-024, Issues #1618, #2149). E0868 and E0869 were checked at a declaration and an
  assignment only. They now apply to a compound assignment (`a +<- wide`), a return value, an
  argument (also through a callback field), an array element (listed or filled), a struct field
  initializer and either arm of a ternary, and to a C function's result at each of them. Code
  that relied on the gap must say which bits it means: `wide[0, 32]`.
- **A literal operand that does not fit its target is rejected** (ADR-024, Issues #1618, #1154).
  `u8 a +<- 300` and `a <- a + 300` compiled to a saturating clamp; a value known at compile
  time that does not fit is now E0868, and ADR-044's clamp applies to runtime values only. A `|`/`^`
  operand must fit the target's width; `&` and a `/`/`%` divisor are exempt. A value the
  compiler folds, bound names included, is checked at the target's width: with
  `u32 BIG <- 0x10000`, `u32 y <- BIG * BIG` is E0910, the static-initializer overflow code,
  at every position.
- **An atomic read-modify-write compiles on host and esp32** (ADR-049, Issue #1789).
  It is a GNU `__atomic` compare-exchange loop, which esp32's GCC builds as inline
  `s32c1i` for 8-, 16- and 32-bit types. A wider type there needs libatomic, and the
  output's requirements say so.
- **A retry loop evaluates its value once** (Issue #1807). `w +<- f()` called `f()`
  again on every failed LDREX/STREX attempt.
- **`&x` is a compile error** (ADR-006, Issue #2117). `&` was never cnx syntax, but it was
  accepted and emitted as C's address-of: `u32 a <- &x;` became `uint32_t a = &x;`, which
  gcc's `-Werror=int-conversion` rejects. It is now unknown syntax. A C function's pointer
  parameter takes its `&` from the header (`bump(a)`), and a variadic out-parameter takes it
  from a scanf-family call's literal format (ADR-071 Decision 2): `global.sscanf("7", "%d", parsed)` is
  `sscanf("7", "%d", &parsed)`. A format that is not a string literal is E0930.
- **A bitmap field or an untagged C enum constant passed to a `mut` parameter is E0915**
  (ADR-006, Issues #2124, #2396). `bumpBool(f.a)` emitted `bumpBool(&((f >> 0) & 1))`, and a
  `typedef enum { C_MODE_A }` or `enum { ANON_LIMIT }` constant emitted `&C_MODE_A`, which gcc
  rejects. A scanf-family conversion's argument gets the same check.
- **An `atomic`, `volatile` or register-member argument that C writes through a plain pointer is
  E0915** (ADR-071, ADR-051, Issues #2238, #2398). C passes a `mut` parameter as a plain pointer:
  `bump(flag)` with a `volatile` `flag` emitted `bump(&flag)` against `uint32_t*`. gcc warns that
  this drops `volatile`, and g++ rejects it. `global.sscanf("3", "%u", reading)` emitted
  `sscanf("3", "%u", &reading)`, and the write through `...` silently dropped the qualifier. Both
  are now E0915, and so is a `safe_div` or `safe_mod` output. The check also covers a scope member
  (`S.shared`), a bracketed field (`(cfg).total`), and a header `volatile` global, typedef, field or
  array element. Copy the value into a `mut` local, pass the local, then assign it back. Do not
  assign it back to a `ro` register member. For a `w1c` member, the help says that the write-back
  clears every flag that is still set.
- **A struct literal passed to a struct parameter compiles in C** (ADR-006, ADR-014, Issue
  #1530). `sum({ x: 1, y: 2 })` against `uint32_t sum(const Point* p)` emitted
  `sum((Point){ .x = 1U, .y = 2U })`, which gcc rejected as an incompatible argument. It is now
  `sum(&(Point){ .x = 1U, .y = 2U })`, also when the literal is in parentheses or inside a
  larger expression. C++ output is unchanged. A cnx function registered as a C callback whose
  typedef takes the struct by value is called by value (`vhandler((VPt){ .x = 3U, .y = 4U })`).
  A read-only scalar under a pointer typedef is passed by address in C (`twice(&n)`).
- **A parameter of a C typedef type has one signature in the `.c` and the `.h`** (Issues #1639,
  #1690). `u32 readTicks(ticks_t t)`, with `ticks_t` from a C header, was `const ticks_t t` in the
  `.c` and `const ticks_t* t` in the `.h`, and gcc rejects that pair as conflicting types (in
  `--cpp`, every caller failed to link). A parameter typed by a C `typedef enum` had the same split. Each
  parameter's passing is now decided once, and the `.c`, the `.h`, the callback typedef and
  every call read that one decision. Both files now have `const ticks_t t`.
- **An argument that is not a variable, passed to a `mut` parameter, is E0915** (ADR-006, Issues
  #1203, #2141). A `mut` parameter writes its argument, but `modifies(500)` emitted
  `modifies(&(uint32_t){500U})` and the write was lost. These were accepted the same way: a
  call's result, an operator, a cast, a ternary, a struct literal, an enum member, a bit index, a
  length such as `arr.type_element_count`, a function's name, a C macro (even one that expands to
  a variable or a register cast, since a `#define` is text replacement) and a tagged C enum
  constant (which emitted `&LIMIT`, and gcc rejects that). Each is now E0915: assign the value to
  a `mut` variable and pass that variable. A read-only parameter still takes a literal. A
  variable in brackets is the variable itself. `modifies((a))` now writes `a`; before, it wrote
  a temporary and reported `a` as E0899.
- **A generated header includes each system header once** (Issue #2188). If a source wrote
  `#include <stdint.h>` or `<stdbool.h>`, its `.h` got the header twice. One filter now drops
  a system header that the source already writes, for the `.c` and the `.h`.
- **A bitmap field is written with a mask and shift through any prefix** (ADR-034, Issue #1749).
  `gss[1].fl.Mode <- 5`, `gs.fls[1].A <- true`, `Sc.pfl.B <- true`, `Sc.ps.fl.Mode <- 2` and
  `this.fl.A <- true` emitted a C member write on the bitmap's integer, and gcc rejected it. For
  `this.`, the emitted name `fl` was undeclared. Each is now written the same way as
  `flags.Mode <- 5`: `gss[1].fl = (uint8_t)((gss[1].fl & ~(0x7U << 2)) | ((5U & 0x7U) << 2));`.
  A local that shadows a global bitmap is written as the local. An unknown field through such a
  chain (`gss[1].fl.Nope`) is E0882, where it was an internal error.
- **A scope's register written by its bare name is that register's member** (ADR-004, Issues
  #2158, #2185). Inside `scope Drive`, `PWM.FLAGS.Enable <- true` emitted an undeclared
  identifier. `PWM.FLAGS[0] <- true` on a `w1c` member was read-modify-written, so it wrote back
  every pending flag. Both are now written as the `this.PWM` spelling is:
  `Drive__PWM__FLAGS = (uint8_t)(1U << 0);`.
- **E0872 covers a bitmap field of a write-1 register member** (ADR-004, Issue #2027).
  `GPIO.DR_SET.LED <- false` on a `wo`, `w1s` or `w1c` member emitted a write of zero, while
  `GPIO.DR_SET[3] <- false` was already rejected. A `false`, a `0`, a `0x0` or a const that folds
  to zero, written to such a field, is now E0872 in every spelling (bare inside a scope, `this.`,
  `Scope.`, `global.`). Use the matching CLEAR register.
- **A local named like a global register is written as the local** (ADR-057, Issue #2199). In a
  top-level function, reads of `mut Shadow MOTOR` used the local. But `MOTOR.CONFIG <- 7`, a bit
  write and a bit-range write went to register `MOTOR`, and the local kept its old value. These
  writes now go to the local.
- **Bit and bitmap-field writes to an `atomic` are atomic** (ADR-049, Issues #2200, #2245).
  `word[1] <- true` on an `atomic` was a plain read-modify-write, but `word +<- 1` was atomic. A
  bit, bit-range or bitmap-field write now takes the same form as a compound write on that
  target: an LDREX/STREX loop on Cortex-M, a critical section on atmega328p, a compare-exchange
  on esp32. A compound operator on a whole `atomic` bitmap (`fl +<- 1`) operates on its backing
  integer. On host it no longer crashes with `Cannot read properties of undefined (reading
'split')`. On Cortex-M it uses `__LDREXH`, the same as the bitmap's field writes.
- **An `atomic` scope member is atomic** (ADR-049, Issue #1179). In
  `scope S { atomic wrap u32 counter <- 0; }`, `this.counter +<- 1` emitted a read-modify-write
  that an interrupt could break. The same declaration at file scope got an LDREX/STREX loop.
  `this.counter`, `S.shared` and `global.S.shared` now get the atomic form too.
- **A signed `atomic` compiles on Cortex-M** (ADR-049, Issue #2208). `count +<- 1` on an
  `atomic i32` passed a `volatile int32_t *` to `__LDREXW`/`__STREXW`, which take a
  `volatile uint32_t *`. g++ rejected it, and so did gcc with `-Wall -Werror`. The access now
  goes through the unsigned pointer of the same width:
  `(int32_t)__LDREXW((volatile uint32_t *)&count)`.
- **An atomic compound's value keeps the type it is computed in** (ADR-049, Issue #2250). For
  `v %<- d` with `atomic wrap u8 v` and `u32 d`, `d` was copied into a `uint8_t __operand`, so
  `d = 256` divided by zero. An `f64` value was rounded to `float` in the same way. `__operand`
  now has the type that the non-atomic form computes in.
- **A ternary written to one bit is parenthesized** (ADR-034, Issue #2249).
  `f.A <- (a > b) ? a : b` emitted `(((a > b) ? a : b ? 1U : 0U) << 0)`. C reads that as
  `(a > b) ? a : (b ? 1U : 0U)`, so `go(4, 1)` set `Mode` and left `A` clear. The ternary is now
  in parentheses before it is converted to a bit, on a bitmap and on a write-1 register member.
- **A register member typed by a cnx enum is that enum** (ADR-004, Issue #2258). With
  `EM: EMode rw @ 0x04`, `EMode m <- DEV.EM` was a false E0428. It is now accepted, and
  `DEV.EM = EMode.IDLE` compares the member as an `EMode`.
- **A whole `string<N>` write compiles for any spelling of its target** (ADR-045, Issues #1731,
  #1256, #1595, #1898, #1903, #1904). The type of the target decides the copy, and the copy is
  one call: `cnx_string_copy(<target>, <source>, N)`. These writes emitted a C array assignment
  or other C that gcc rejects, and now compile: `this.cfg.name <- "abc"` (`S__cfg.name = "abc";`),
  a field of a struct parameter (`cfg.label`, not `cfg->label`), a scope member's string across
  an include, `o.inner.name`, `this.tags[0]` (which emitted the undeclared `tags[0]`), a cell of
  a `string<N>[A][B]` field, and `parr[1].name` (which emitted `parr.name[1]`).
  `string<8> t <- names[1]` now copies element 1. Before, it copied a substring of the array.
- **A string copied from itself is safe** (ADR-045, Issue #2207). `names[i] <- names[j]` with
  `i = j` gave `strncpy` arguments that overlap (undefined behavior, MISRA C:2012 Rule 19.1), and
  `s <- s` failed `-Werror=restrict`. `cnx_string_copy` copies one character at a time and fills
  the rest of the capacity with zeros.
- **A concatenation or a substring compiles at every position that takes a string** (ADR-045,
  Issues #1257, #1954, #1955, #2223, #2232, #2237, #2239, #2236). Each of these was an internal error
  or C that gcc rejected: an assignment `s <- a + b` or `s <- a[0, 1]`; a declaration from three
  or more parts (`a + b + c` emitted pointer addition); a part that is a field, an element or a
  `this.` member; a substring through `this.`, a scope or a field; an initializer in parentheses
  (`(a + b)`); an argument for a `string<N>` parameter; and a string field in a struct
  initializer. Each value is now built in a temporary and then copied, so a part that reads the
  target gives the correct result.
- **A value that is not a string never goes into a `string<N>`** (ADR-045, Issues #1634, #2236).
  `string<8> s <- n` with `u8 n` emitted `strncpy(s, n, 8)`, which uses an integer as an address.
  `{name: n}` in a struct initializer emitted `.name = n`. An integer, float, bool, char, enum,
  struct or array that is not a C `char` array is now E0923 when it is a declaration's
  initializer, an assignment's value, an argument, a struct field or a ternary arm. At file
  scope, a struct initializer's string field that is not a literal (`{name: s}`, which emitted
  `.name = s`) is E0863.
- **A whole array is assigned from a list** (ADR-014, ADR-035, Issues #1782, #1899, #2193).
  `pair <- [pair[1], pair[0]]` emitted `pair = {pair[1U], pair[0U]};`, and C rejects that. The
  list now fills a temporary of the target's type, and the temporary is copied into the target
  one element at a time, so a swap through a list works. If the target's subscripts call a
  function, the call is made once. These are now E0866: a scalar, a list with the wrong count at
  any level, a single string given to a string array (`names <- "x"`), and a struct
  initializer's array field given another array or a short list (`{ buf: source }`, which
  compiled with only a warning and filled the field wrong). A compound operator on a whole array
  (`a +<- [1, 2]`, which emitted `cnx_clamp_add_u8(a, {1U, 2U})`) is E0857. A whole-array
  assignment in a `for` clause is E0917.
- **An array parameter takes a list, and the argument must match the parameter** (ADR-014,
  ADR-035, Issues #2157, #2194, #2209). `third([1, 2, 3, 4])` passed a compound literal of one
  element, `&(uint8_t){{1U, 2U, 3U, 4U}}`, and the callee read past it. The list is now passed as
  an array of the parameter's type: a compound literal in C, or a typedef'd temporary in C++. It
  is evaluated only when the call itself is evaluated, so `&&` and `?:` still short-circuit. The
  same applies through an ADR-029 callback (`cb([1, 2])`) and to a call later in a chain
  (`makeLast().op([1, 2])`). These are now E0866, and each was accepted before and misread by
  the callee: a scalar (`take(5)`), a C macro (`third(LIMIT)`, which emitted `third(&LIMIT)`), a
  list with the wrong count, and an array whose size or element type is not the parameter's
  (`u8[2]` or `u16[4]` for `u8[4]`, `string<4>[2]` for `string<8>[2]`). A ternary whose arms are
  both arrays is passed as written (`peak((gear > 1) ? highGear : lowGear)`). Before, C got
  `peak(&(uint8_t){...})`, which gcc rejects.
- **A fill-all is expanded at every level** (ADR-035, Issues #2110, #2196).
  `u32[2][3] grid <- [[1*], [2*]]` emitted `{{1U}, {2U}}`, so `grid[1][2]` read 0. Each fill-all
  is now expanded to the number of slots at its position: in a declaration, a struct field
  (`{ buf: [7*] }`), an assignment and an argument. `u8[NDIM] a <- [5*]`, with `NDIM` a C macro,
  emitted `{5U}` and set only `a[0]`. A fill-all other than zero for a size that cnx cannot fold
  is now E0866. A fill with zero (`[0*]`, `[0x0*]`, `[false*]`, `[""*]`) is valid at any size.
- **A register member typed by a bitmap from an included file is accessed as a bitmap**
  (ADR-004, ADR-034, Issue #1514). The bitmap was looked up only in the file that declares the
  register. With the bitmap in an include, `LREG.RW.En <- true` emitted `LREG__RW__En = true;`,
  a name gcc rejects as undeclared. It now writes the field's bits of `LREG__RW`, the same C a
  bitmap in the same file gets. This holds for a bitmap at file scope, in a scope, two includes
  away and reached through `global.`. A bitmap outside the include closure is E0426.
- **A file-scope or scope variable's initializer is written as its folded value** (ADR-044,
  Issues #1735, #1765, #2018, #1218, #1202). C requires a constant expression there (C11
  6.7.9p4), but cnx wrote the initializer as written. With `u32 A <- 4;`, `u32 B <- A * 2;`
  emitted `cnx_clamp_mul_u32(A, 2U)`, and a const from this file or an included one was written
  by name. gcc and avr-gcc rejected both with `initializer element is not constant`. The
  initializer is now `8U`. This also applies to a `mut` variable and inside an array or struct
  initializer. An initializer with no compile-time value is E0909: a variable, or a call such
  as `{ startedAtTick: platformMillis() }`. Arithmetic that would clamp or wrap is E0910, for
  example `u8 E <- D + 10` with `u8 D <- 250`. g++ accepted these in `--cpp` output as dynamic
  initialization, so C++ code that compiled before is now an error. Do the computation inside
  a function.
- **Generated C that writes `NULL` includes `<stddef.h>`, and an uninitialized pointer starts as
  the null pointer** (ADR-015, Issue #1610). A file that wrote `NULL` relied on the user's
  includes to define it, so it failed to compile when none of them did. An uninitialized
  pointer, such as `cstring s;` or an opaque handle `Dev d;`, was `= {0}` (`{}` in C++), and a
  scope member's handle in `--cpp` was `= NULL`. This held at file scope, in a scope and in a
  function. Each is now `= NULL` in C, with a MISRA C:2012 Rule 11.9 comment above it, and
  `= nullptr` in C++. An array of handles keeps `{0}`.
- **A C++ class initializer fills the object it builds** (ADR-014, Issues #1534, #2304). A
  class with a constructor is built as `= {}` and then filled one field at a time, but those
  assignments were queued for the next declaration. `obj <- { value: 9 }; u32 later <- 1;`
  emitted `later.value = 9;`, which g++ rejects. A local renamed by ADR-057 was filled under its
  source name, which names the global. Outside a declaration, the object is now built in a
  temporary before the statement. A declaration fills its own emitted name. In a `for` header,
  the object is built before the loop.
- **A struct initializer built before its statement runs only when its operand runs** (Issue
  #2332). A struct initializer that copies in a `string<N>` field, or a C++ class one, is built
  in a temporary before its statement. That build ran even in an `&&`/`||` operand or a `?:` arm
  that is skipped: `(a = 1) && (v({ value: bump() }) = 1)` called `bump()` when `a` was not 1.
  Such an operand now runs its statements under its own condition.
- **A header defines a scope struct after the global struct it holds** (ADR-030, Issues #1332,
  #2339, #2341). Scope structs were collected before every top-level declaration. So
  `scope S { public struct Holder { Config c; } }` gave a header that defined `S__Holder` before
  `Config`, and gcc rejected it with `unknown type name 'Config'`. Declarations are now collected
  in source order. A struct that holds itself through `this.T`, `global.T` or `Scope.T` crashed
  with `Maximum call stack size exceeded`. It is now E0426. A bare scope-local type from an
  included file no longer gets a false E0426 when a global with the same name is declared below
  it.
- **A subscript after a struct field is counted against the field's type** (ADR-007, Issue
  #1114). E0856 counted only the subscripts right after the root name. So `p.header[4][3]` on a
  `u8 header` field emitted `p.header[4][3] = 5`, which gcc rejects, and the read gave code that
  is always zero. Every run of subscripts in a chain is now measured. A C header `char` field
  takes no bit index: `cs.c[1]` emitted `cs.c[1U]`, which gcc rejects, and is now E0856.
- **An opaque C handle as a struct field is held as a pointer** (ADR-030, Issue #1744). With
  `typedef struct Dev Dev;`, `struct Motor { Dev d; }` emitted the field by value. That is an
  incomplete type, which gcc and g++ reject. The field is now `Dev* d;`, as a handle is in every
  other position, and a C call that takes the field passes `m.d`, not `&m.d`. A header that
  defines such a struct now includes the header that declares the handle.
- **A call result clamps by default** (ADR-044, Issue #1703). A call result had no overflow
  behavior. With `get()` returning 255, `u8 m <- get() + 1;` emitted `get() + 1U` and wrapped to 0. It now clamps to 255, as a variable with no modifier does. Declare the function `wrap` if
  its result should wrap.
- **In `--cpp`, a member of a C++ namespace value is joined with `.`** (Issue #1695). After a
  chain reached a value, such as a namespace function's result or a namespace variable, the
  next member still joined with `::`. `Dev.read().value` emitted `Dev::read()::value` and
  `Dev.cfg.value` emitted `Dev::cfg::value`, which g++ rejects. `Dev.cfg.value <- 5` stopped on
  an internal error. These now emit `Dev::read().value` and `Dev::cfg.value = 5U;`.
- **A function that returns `string<N>` or an array compiles** (ADR-045, ADR-035, Issue #1209). It
  emitted C that is not valid (`char[17] greet(void);`, or `uint8_t make(void)` returning an
  array). It now generates a `void` function whose first parameter is a buffer the caller
  supplies, and it copies its result into that buffer. A C or C++ caller passes the buffer:
  `string<16> greet()` is `void greet(char cnx_return[17]);`, `u8[4] make(u8 n)` is
  `void make(uint8_t cnx_return[4], const uint8_t n);`, and a `string<8>[2]` return is
  `char cnx_return[2][9]`. A callback typedef has the same shape
  (`typedef void (*make_fp)(uint8_t cnx_return[4], const uint8_t);`). In cnx, a declaration of
  exactly the return type is filled in place (`string<16> a <- greet();` is
  `char a[17] = ""; greet(a);`), and every other call fills a temporary. `make()[1]` reads an
  element, where it read a bit. A returned array of another shape is E0866, a returned string that
  does not fit is E0864, `u8[]` as a return type is E0892, and `string` with no capacity is E0862.
- **Writes into one character or a range of a `string<N>` compile and write characters** (ADR-045,
  ADR-007, ADR-024, Issues #1748, #2373, #2374, #2375). `gp.name[0] <- "J";` emitted `gp.name[0] = "J";`,
  which gcc rejects, and now emits `gp.name[0] = 'J';`. `s[0, 2] <- "AB";` cast a pointer to
  `uint16_t` and is now `s[0] = 'A'; s[1] = 'B';`. `s[0] <- t[1, 1];` read a bit of `t` and now
  reads its character. `gp.name[0, 2] <- 0x4241;` emitted nothing and now splits the integer into
  bytes. A source that overlaps its target (`s[1, 3] <- s[0, 3]`) is copied correctly, and
  `s[0, 2] <- "a" + "b"` no longer stops code generation. `'a' + n` counts as a character.
- **A qualified type name that names no type is an error** (ADR-057, Issue #1458). In a type
  position, `this.T`, `global.T` or `Scope.T` that named nothing, a variable or a register was
  accepted and emitted a C type that nothing defines, so gcc failed with `unknown type name`. It
  is now E0426 (`type 'global.Nope' is not defined`), or E0429 for a register
  (`'global.Control' is a register, not a type`).
- **A scope constructor's argument can name a global** (ADR-057, Issue #1187). In C++,
  `scope S { Driver d(PIN); }` with a global `PIN` stopped on
  `Internal: 3-Declare declares every scope member`. The argument now binds local, then scope,
  then global, so it emits `Driver S__d(PIN);`. A scope member with the same name shadows the
  global (`Shadowed__pin`).
- **A member of a value whose type has no members is error E0927** (ADR-057, ADR-058, Issue
  #1805). `v.get()` on a `u32 v` emitted `v.get()` and gcc rejected it. It is now
  `'v' is a u32 and has no member 'get'`. A local or parameter named like a scope shadows it before
  a `.` too: with `u8 Motor` in scope, `Motor.get()` emitted `main__Motor.get()` and is now
  E0927. Write `global.Motor.get()` to reach the scope.
- **Calls through callback values typed with a qualified name, and through callback scope members,
  are accepted** (ADR-029, ADR-057, Issues #1287, #1275, #2005, #1984). A callback value typed
  `this.T`, `Scope.T` or `global.T` could not be called (`return settings();` was E0422). A
  callback-typed scope member could not be called as `this.tick()`, `tick()`, `S.tick()` or
  `global.S.tick()`. Both now work. A callable declared in one function stayed callable in every
  function after it, so `cb()` in a function with no `cb` passed analysis and failed in gcc. That
  call is now E0422. E0927 names a function type as written in cnx (`'settings' is a Timing.Config`,
  not `Timing__Config`).
- **A string comparison has exactly two string operands** (ADR-045, Issues #1373, #2017).
  `a = b = c` over strings emitted `strcmp(a, b) == 0` and dropped `= c`. A string compared with a
  non-string (`x = "abc"` with `u32 x`) emitted `strcmp(x, "abc")`, which gcc rejects. Both are now
  E0929 (`'x' is a u32, not a string`; `'a = b = c' compares the bool 'a = b' with the string 'c'`).
  A string is a `string<N>`, a literal, a C `char` array or a `cstring`. `a = b = true` is E0929,
  and `(a = b) = true` is accepted.
- **A string written inside an `if` is not read through a stale length cache** (Issue #1958). The
  cache emitted before an `if` (`cnx_len_label = strlen(label)`) gave the old length to a read
  after the then-block wrote the string. A string that the `if`, its `else` or its `else if` may
  write is no longer cached. That includes an assignment, passing the string to a call, and, for a
  string that is not a local, any call or any write to a non-local that can hold characters.
- **Each operator of a mixed arithmetic chain saturates by itself** (ADR-044, Issue #1790). One
  operator that needed no helper cleared the clamp plan of the whole chain, so in `u32 x * o / e`
  the `*` wrapped. It now emits `cnx_clamp_mul_u32(x, o) / e`.
- **A signed `MIN / -1` and `MIN % -1` are defined** (ADR-044, ADR-051, Issue #1790). C leaves them
  undefined, and on x86 they trap. Under `clamp`, `MIN / -1` is MAX. Under `wrap`, it is MIN.
  `MIN % -1` is 0 under both. This applies to expressions, `/<-`, `%<-` and an atomic `/<-`. Here
  `safe_div` and `safe_mod` give the same result and return `false`, because the divisor was not
  zero. A signed `/` or `%` whose divisor is not a known value other than -1 now calls a helper
  (`cnx_clamp_div_i32`, `cnx_clamp_mod_i32`). Under `--debug`, the `clamp` quotient panics.
- **A unary `-` saturates or wraps by itself** (ADR-044, Issue #2418). Under `clamp`, `-MIN` is MAX.
  Under `wrap`, it is MIN, and `--debug` panics. The operator that reads the negation gets that
  value, not C's promoted one. A signed `-` of a value that is not known calls `cnx_clamp_neg_<t>`
  or `cnx_wrap_neg_<t>`. A `-` literal stays plain C.
- **`wrap` arithmetic panics under `--debug`** (ADR-044, Issue #2408). ADR-044 makes every overflow
  panic in a debug build, but `wrap` did not. With `--debug`, `wrap u8 w +<- 1` at 255 now panics,
  and so does a `wrap` `MIN / -1`. Normal builds are unchanged.
- **A divisor wider than the operand is not narrowed** (ADR-044, ADR-051, Issues #2415, #2413).
  With `#define BIG 300`, `safe_div(q, a, BIG, 7)` on an `i8` divided by 44. It now gives 0, and
  `#define WIDE_ZERO 256` is not a zero divisor. `atomic i8 shared /<- BIG` now divides by 300.
- **Arithmetic on a private scope const no longer stops code generation** (ADR-016, Issue #2419).
  `N * 2`, with `N` a private scope const written as its value, failed on an internal fold
  invariant. The overflow helper now computes it.
- **A one-bit read of a float reads its bits** (ADR-007, Issue #1691). `f[1]` on an `f32` emitted
  `f >> 1U`, which gcc rejects. It now reads the IEEE-754 bits through the same union that a range
  uses. At file scope, `value[31]` is E0888, as `value[0, 8]` is.
- **A C struct declared without a typedef is spelled `struct Point` in the header** (Issue #1944).
  The `.c` wrote `struct Point`, but the `.h` wrote `Point` in prototypes, struct fields, externs
  and type aliases, so gcc rejected the header (`unknown type name 'Point'`). An array return's
  buffer had the same error in the `.h` and the `.c` (`Point cnx_return[2]`). They now read
  `void move(struct Point* p);`, `extern const struct Point origin;` and
  `void twins(struct Point cnx_return[2]);`. C++ output was not affected.
- **Ordering two strings compares their contents** (ADR-045, Issue #1956). `"a" < "b"` compared
  two C pointers, which gcc rejects with `-Werror=address`. `<`, `>`, `<=` and `>=` on two strings,
  C strings included, are now `strcmp(a, b) < 0`. A string ordered against a value that is not a
  string is E0929, and a chain such as `a < b < c` is E0807.
- **A concatenation or substring passed to a C `char` pointer is built first** (ADR-045,
  Issue #2348). `strcmp(s + "!", "hello!")` passed `s + "!"` to C as pointer addition. The argument
  is now built into a bounded temporary, as it is for a `string<N>` parameter. This also applies
  through a `const char*` typedef and a `char` array parameter, and the argument is built only when
  it is used under `&&`, `||` or `?:`. A part with no known length (an element of main's
  `string args[]`) is E0947, a callee that returns a pointer that could point into the temporary
  (`strstr`, `strchr`) is E0948, a `char*` parameter that is not const is E0915, and a substring
  out of bounds is E0865.
- **A string built in a `for` update is E0715** (ADR-068, Issue #2402). A concatenation or a
  substring there was built once, before the loop, so each pass read its parts as they were before
  the loop.
- **A whole-string copy in a `for` header compiles** (ADR-068, Issues #2234, #2034, #1726).
  `for (s <- "ab"; n < 3; s <- "xyz")` was E0715, but a copy is one `cnx_string_copy` call. A
  concatenation, a substring or a string returned by a call (`s <- next()`) there is still E0715.
  `mut u32 i; for (i <- 0; i < 3; i +<- 1) { }` no longer gives a false E0381 after the loop. A
  `c_line <- fgets(…)` update that the condition checks no longer gives a false E0901.
- **A ternary with a concatenation or substring arm compiles** (ADR-045, Issue #2263).
  `return (flag = 1) ? a + b : "r";` was emitted as one C expression, which gcc rejects. Now one
  buffer is filled: the built arm is built into it, and the other arm is copied in. A call in a
  built arm runs only in that arm's branch, and each arm is checked against the capacity (E0864).
- **A C function-pointer type keeps the words of its parameters apart** (ADR-029, Issue #2063).
  `float (*)(int channel)` was recorded as `(intchannel)`. Because of this, a callback parameter
  whose type name starts with `const` (`constraint_t`) was emitted `const`, and gcc rejected the C.
  A parameter is now const only when the `const` keyword comes before its first `*`. `char const*`
  is read-only, and `uint8_t* const buf` is a const pointer to writable bytes.
- **A C header's function-pointer variable can be called** (ADR-029, Issue #1741). Calling one was
  a false E0422 "called before definition". This applies whether a typedef gives its type or the
  type is written inline (`uint32_t (*g_op)(uint32_t)`, or the array `g_ops[2]`). A call through
  one is checked as a call through a typedef is (E0900, E0708).
- **A C-style `(void)` parameter list is E0926** (Issue #2366). `u32 main(void)` gave ANTLR's raw
  message, `missing IDENTIFIER at ')'`. It now says that cnx has no `(void)` parameter: declare a
  function with no parameters as `main()`.
- **A subscript on a cnx declaration typed by a C pointer typedef reads an element** (ADR-007,
  ADR-024, Issue #2497). With `typedef const uint8_t *CsiBytes;` and a struct field
  `CsiBytes data`, `r.data[i]` emitted `((r->data >> i) & 0x1U)`. That shifts a pointer, and gcc
  rejects it. `r.out[i] +<- 1` was a false E0857. A field, parameter, global or local of such a type
  now reads and writes elements (`r->data[i]`). An integer typedef keeps its bit index.
- **Each call in a chain is checked against its own callee** (ADR-071, ADR-070, ADR-029,
  Issue #2473). In `make().op(x)`, the checks looked only at `make`. `make().op(5)` to a `mut`
  parameter stopped on an internal code-generation error and is now E0915; a `volatile` or
  read-only argument to a `mut` parameter of `op` compiled and is now E0915 or E0900; a callback
  argument that does not match is E0879; and a discarded non-void result is E0708, naming
  `make().op`, also through a callback value (`cb(2)`) and a C++ `int read(void) const`. A void
  `op` or a `typedef` of `void` no longer gives a false E0708. C++ overloads now count default
  arguments, so `r.put(one)` emits `&one` for `put(int32_t&, int32_t = 0)`; before, it called the
  by-value overload declared first, and g++ rejected the call.
- **A header name means the declaration that the naming file's own includes bring in** (Issues
  #2474, #2515). Two headers declared `state`, one `static volatile uint32_t state;` and the other
  `static uint32_t state;`. Every file got the first declaration in the build, so whether
  `bump(state)` was E0915 depended on discovery order. Each file now resolves header names, struct
  fields, array bounds and bit-field widths through its own includes. A header array declared
  `samples[]` and then `samples[4]` has 4 elements as a dimension too, where it was E0909.
  `extern frame_t frames;` followed by `extern uint8_t frames[4];` no longer stops on an internal
  error.
- **A header is read with the macros from earlier includes** (Issue #1916). Each header was
  preprocessed on its own, so a header with `#ifdef SENSOR_WIDE`, where an earlier include defines
  `SENSOR_WIDE`, was read from the wrong branch: `samples.type_element_count` was 4 where C reads
  `samples[8]`. Each `.cnx` file's includes are now preprocessed as one unit, as that file's compile
  reads them. If two files' compiles read a header differently, it keeps its standalone reading
  (#2514). `#include BOARD_HEADER`, where the macro names a file, is followed as a literal include
  is. After a header included by another header changes, a warm run reads the outer header again,
  so the cache no longer gives a false E0422.
- **A header array sized by a header macro has the count that C reads** (ADR-034, Issue #2064).
  Take `#define SENSOR_COUNT 3` and `static uint8_t table[SENSOR_COUNT];`. Before,
  `mut u8[table.type_element_count] copy;` was E0909 and `table[3] <- 1` was not checked. Now
  `copy` is `uint8_t copy[3]`, and the write is E0854. If cnx cannot be sure of a count (for the
  same causes as E0946), the count is still E0909, and the message says why. Header array
  dimensions are read as C literals, so `[010]` is 8. Declarations inside `extern "C"` in a C++
  header are now collected, so a call to one is no longer a false E0422.
- **A bit-range value written to a bitmap field is masked once** (ADR-034, Issue #2483).
  `pl.Mode <- m[0, 3]` emitted `(uint8_t)((m) & 0x7U) & 0x7U`. It is now `((m) & 0x7U) << 1`, and
  `<- 5` is `5U << 1`.

## [0.4.0] - 2026-10-17

v0.4.0, not v0.3.2: ADR-071 makes an existing program fail to compile wherever it
writes a variable without declaring it `mut`, so every project needs edits (owner
ruling on #1933, 2026-10-17).

### Added

- **`mut` (ADR-071, Issues #2099, #2103).** A binding that is written is declared
  `mut`: `mut u32 counter <- 0;`, `void bump(mut u32 v)`, `for (mut u32 i <- 0; ...)`.
  It applies to parameters, locals, `for` variables, globals and scope members. A
  read-only binding is generated with C's `const`, and a parameter's C signature now
  follows its declaration, not what its body happens to do.

- **Twelve length properties (ADR-058, Issue #1975).** A length now says which kind it
  is: the **value** (what it holds now), the **type** (its declared width) or the
  **memory** (C's `sizeof`, answered by the C compiler). Each comes in bits, bytes,
  characters and elements, e.g. `n.value_bit_length`, `s.value_char_count`,
  `Cfg.type_byte_length`, `Cfg.memory_byte_length`, `s.memory_char_count`. Also fixes
  #1867, #2076 and #2078.

- **A struct field can carry its own `clamp`/`wrap` modifier** (ADR-044, Issues #1411,
  #1887): `struct Reading { u8 level; wrap u8 checksum; }`. The default is `clamp`, and
  an array element takes its array's modifier.

- **A case label may be written `this.X` or `global.X`**, including a member chain such
  as `this.State.IDLE` (ADR-016, Issues #1629, #2075).

### Changed

- **Every binding is read-only unless declared `mut`** (ADR-071, Issue #2103). This is
  a **breaking change** for every existing project: a write to a binding not declared
  `mut` is new error **E0900**. That covers an assignment to it or through it, a
  `safe_div`/`safe_mod` output, and passing it to a `mut` parameter or to a C/C++
  pointer or array parameter that is not `const`. 2284 of the corpus's 8477 bindings
  needed `mut`. The migration is to add `mut` to each binding E0900 names.
  - `const` on a declaration is now error **E0898**, since every binding is already
    read-only. Remove it. (534 bindings in the corpus declared it.)
  - A `mut` binding nothing writes is error **E0899**. A parameter of a callback-type
    function, a global and a public scope member are exempt.
  - E0877 (assignment to a const) and E0878 (const passed to a non-const parameter)
    are retired into E0900.

- **cnx has no `sizeof`** (ADR-058, ADR-023 stays Rejected, Issue #1975). This is a
  **breaking change**: `sizeof(...)` is error **E0603**, and `.bit_length`,
  `.byte_length`, `.char_count` and `.element_count` are removed (**E0886**, whose help
  names the replacement). E0601 and E0602 are retired.

- **An `if`, `else`, `while` or `for` body must be a braced block** (MISRA C:2012
  Rule 15.6, Issues #1090, #1795). This is a **breaking change**: an unbraced body is
  error **E0716**. `else if` is the one unbraced `else` allowed. The migration is to
  wrap each body in `{ }`.

- **A struct declared without an initializer gets its default, not `{0}`** (ADR-029,
  ADR-017, Issues #1283, #1565, #1570, #1970, #1971). A callback field is never null:
  every declaration site, and `<Struct>_init()`, use one recursive default. Before
  this, calling the callback of such a struct crashed (exit 139).

- **A parameter that shadows a file-scope name is emitted as `<function>__<name>`**
  (ADR-057, Issue #1290), as a local already was. `global.total` inside
  `paramCase(u32 total)` returned the parameter.

- **A variable is defined once its declaration closes** (ADR-030, Issue #1643), so
  `u32 k <- k + 1` is E0427 `'k' is not defined`, and so is a global or scope member
  used above its declaration. Both used to compile, the first reading an uninitialized
  value.

- **`ITranspilerConfig.outDir` is required** (Issue #2086), for anyone calling the
  library. `outDir: ""` and `headerOutDir: ""` mean the current working directory, and
  a missing `headerOutDir` falls back to `outDir` (#2104). A files-mode run with
  `outDir: ""` used to write the `.h` and silently skip the `.c`. Directories are
  created only when something is written into them.

- **Only a lowercase `.cnx` is cnx source** (Issue #1833). A
  source spelled `Colors.CNX` (or any other case) is now **E0518** at the
  include that names it, or for the run's input, and nothing is written. It
  used to be transpiled with its generated header named `Colors.CNX`, so an
  in-place build overwrote the source and exited 0.

### Fixed

- **A string value lands in no scalar** (ADR-024, Issue #1739). `u32 g <- "hello";`,
  `take("arg")` and `return "r";` into a non-string target are error **E0914**. A
  private scope const is inlined as its settled value, not re-read from its source
  text: `return M;` with `const u32 M <- N * 2;` emitted `N*2`, which C bound to the
  file-scope `N`.

- **Case labels are checked and bound once** (ADR-016, Issues #1629, #2072, #2075,
  #2108). `case NOPE` emitted an undeclared C name at exit 0, and is now E0427. A label
  that is not a constant (a variable, a function, a struct or bitmap field, a string
  const) is new error **E0717**. `case this.X` outside a scope is E0431, and
  `case global.HDR_K` for a header macro is emitted `case HDR_K:`.

- **A parenthesized comparison is a comparison** (Issue #1195):
  `if ((n < 5) && (n > 1))` no longer fails E0701.

- **E0800/E0802 see a `this.`, `global.` or `Scope.`-qualified zero const** (ADR-051,
  Issue #1268). `n / this.ZERO` emitted `n / 0` at exit 0.

- **Compound assignment to a struct field or array element clamps** (ADR-044, Issues
  #1411, #1887). `p.x <- p.x + 10` on a `u8` at 250 wrapped to 4. An index with a side
  effect is evaluated once.

- **No shell parses a compiler name** (Issue #1827). A compiler named in
  `compile_commands.json` or `CNX_CROSS_COMPILER`, such as `gcc;touch x;`, ran
  arbitrary commands through `/bin/sh`. Every toolchain process now starts from an
  argument array.

- **The library's `parseWithSymbols` settles symbols the way the CLI does** (Issue
  #2036): a const-sized array (`u8[N] buffer`) reported dimension `0`.

- **A shadowing local's name and its `.char_count` cache agree** (Issues #1946, #1650,
  #1953), and a block's rename ends with the block.

- **Compound division and modulo by a compile-time zero are errors** (ADR-051,
  Issues #1770, #1796). `x /<- 0` is E0800 and `x %<- ZERO` is E0802, as
  `x / 0` and `x % ZERO` already were, in a statement and in a `for` header
  alike. Both were accepted and emitted `x /= 0U` or `x %= 0U`.

## [0.3.1] - 2026-10-07

### Added

- **`--no-cpp`** asks for C, as `cppRequired: false` does (Issue #1844).

- **Targets (ADR-049, Issue #1668).** A program names exactly one target: `#pragma target <name>`, `--target <name>`, `"target"` in `cnx.config.json`, or the board of the PlatformIO environment being built. `targets/targets.cnx` is the catalog (`cnx --help` lists it). A platform it does not name can be described inline, one `#pragma` per field (E0512–E0514). The run prints `Target: <name> (<source>)`.
- Return values of non-void functions must now be used or explicitly discarded with `(void) f(...)` — new error **E0708** (ADR-070, Issue #847). This is a **breaking change**: 61 call sites across the test suite and examples were migrated.

### Removed

- **`--no-preprocess` and the `preprocess` config key** (Issue #1844). A header's
  language is judged on its preprocessed text, so a run that includes C/C++
  headers needs a C preprocessor (E0516 when there is none), and a header that
  cannot be preprocessed -- alone, after the headers before it, or in the #985
  translation unit -- is E0517 at the include that reached it, with the
  preprocessor's message as help. No header's language is judged on its raw text any more.

### Changed

- **`cppRequired: false` now means C only** (Issues #1319, #1844). This is a
  **breaking change** for a project that wrote it out: v0.3.0 read `false` the same as
  leaving the key out, and switched to C++ when a header was C++. Now a run that asks
  for C (`cppRequired: false`, `--no-cpp`) and reaches a C++ header fails with new error
  **E0507**, reported at every `.cnx` `#include` through which the run meets C++. The
  migration is to remove the key, or set it to `true`. A run that does not say is still
  C++ when a header it reaches is C++, and `cppRequired: true` (`--cpp`) still forces C++.
  1.1 now judges each header once, on its preprocessed text, so a run that passed cold
  no longer fails warm (#1851).

- **An implicit float-to-integer conversion is error E0891** (ADR-024, Issue #1800).
  This is a **breaking change**. `u32 b <- k;` with `f32 k`, a floating composite
  or ternary, a call returning a float, and the same in an assignment, a `for`
  header, an argument, a return, a struct field or an array element were
  accepted. They were emitted as C's own conversion, which is undefined for NaN
  and for a value past the target's range. The migration is the explicit cast,
  `(u32)k`, which truncates and then clamps to the range (ADR-056).

- **A PlatformIO project's `default_envs` includes the build machine's
  `PLATFORMIO_DEFAULT_ENVS`**, as PlatformIO appends it (ADR-049, Issue #1794).
  A standalone `cnx` run read the file alone, so it could report a target for
  fewer environments than `pio run` builds.

- **A program that names no target is error E0515** (ADR-049, Issue #1668). This is a
  **breaking change** for every existing project. The migration is one line:
  `"target": "<name>"` in `cnx.config.json` covers every file. `#pragma target <name>`
  in the entry file or `--target <name>` also work, and an unknown name is E0510.

  A PlatformIO project whose boards map to known targets needs no line, but should
  **re-run `cnx --pio-install`**. The regenerated `cnx_build.py` passes each build's
  environment (`--pio-env`) and shows the target and any warnings in `pio run`. A script
  written before this passes no environment. A project whose environments name different
  targets, and that sets no `default_envs`, then fails every build with E0511.

- **Mixed integer and floating arithmetic is error E0810** (ADR-024, MISRA C:2012
  Rule 10.4, Issue #1668). This is a **breaking change**. `u32 i <- 3; f32 x <- i * 2.5;`
  used to evaluate to 6.0, because the integer operand chose integer arithmetic. Write
  the conversion where it happens: `(f32)i * 2.5`. The rule covers compound assignment,
  comparisons and a conditional's value arms. Its categories are MISRA's: signed,
  unsigned, floating, Boolean and character, and each named enum is its own.

- A generated `#include` now names its target **relative to the header output
  directory**, so that directory alone is sufficient on the C compiler's search
  path (Issue #1467). Previously the transpiler swapped the extension on whatever
  you typed, so a bare `#include <utils.cnx>` resolving to a subdirectory emitted
  `#include <utils.h>` while the header was written to `<headerOut>/Display/utils.h`
  — the transpiler exited 0 and the generated C did not compile.

  This is a **breaking change**, and like E0507 above it breaks projects that did
  not change: a build that passes `-I include/Display` today, to reach a header the
  transpiler named without its prefix, needs `-I include` after this. The migration
  is one line of build configuration — point the include path at the header output
  directory and remove the per-subdirectory entries it needed to compensate.

- **Removed `--base-path`** and the corresponding `basePath` key in
  `cnx.config.json` (Issue #1467). It stripped a leading prefix from header
  output paths, for a time when the whole project directory was the input; once
  the entry point became a single file, the prefix it removed no longer appeared,
  and passing it became a no-op for the case it was written for. Its only
  remaining effect was to move a header without moving the `#include` naming it,
  producing output no `-I` could reconcile.

  `--base-path` now exits 1 with `Unknown arguments`. A `basePath` key left in
  `cnx.config.json` is currently discarded **silently** — unknown config keys
  produce no diagnostic (Issue #1490) — so remove it by hand.

- MISRA C:2012 Rule 17.7 is now **enforced** rather than baselined. Calls the transpiler emits while lowering string operations carry an automatic `(void)` cast; author-written discards are a compile error.
- Stdlib function metadata moved to `StdlibFunctions`, shared by `FunctionCallAnalyzer` and `ReturnValueUseAnalyzer`.

### Fixed

- **A struct initializer on a type that is not a struct is error E0358** (ADR-014,
  Issue #1802). `u32 x <- { a: 1 }` and `Flags f <- { A: 1 }` were accepted
  and emitted a designated initializer that C rejects. That held whether they
  stood alone, as a struct's field, or as an array's element. A bitmap takes
  its backing integer, standalone or as a struct's field (`Flags f <- 3`,
  `Cfg c <- { word: 1, f: 3 }`), then its fields one by one (ADR-034).

- `StdlibFunctions.header()` no longer resolves inherited `Object` members, so a callee named `constructor` or `toString` is no longer treated as a known stdlib function.
- E0708 now covers a bare intra-scope call (ADR-057 house style), scope methods reached through a `.cnx` include, and non-void functions declared in an included `.hpp` — each was silently exempt through a name-resolution gap.
- A cast to a type other than `void` no longer silences E0708; only `(void)` is an explicit discard.
- Transitive const inference now sees through a cast, so an explicit `(void)` discard no longer hides a mutating callee and infers the caller's parameter as `const` (Issue #1259). MISRA C:2012 Rule 11.8 is enforced as a result.

## [0.3.0] - 2026-08-24

> Minor rather than patch because generated C symbol names changed: scope members now
> transpile with a `__` separator (`LED_on()` becomes `LED__on()`). No `.cnx` source
> changes are required; C/C++ that calls generated names does need updating.

### Added

- Toolchain requirements are now a per-feature registry, and `docs/compatibility.md` is generated
  from it, so what the output costs the user is recorded where it is emitted (Issue #1143)
- E0806: compound assignment on a `bool` is rejected — only `<-` is valid; flip a flag with
  `flag <- !flag` (MISRA C:2012 Rule 10.1, Issue #1145)
- E0807: arithmetic, bitwise, shift and relational operators are rejected on a `bool` operand,
  including bool-valued expressions — a comparison, a logical result, a bool-returning call, or a
  ternary with bool arms (MISRA C:2012 Rule 10.1, Issue #1183)
- E0201: source identifiers containing `__` are rejected, reserving it as the qualified-name
  separator (ADR-063, Issue #1117)

### Changed

- **BREAKING** — generated C symbol names for scope members use `__` instead of `_`
  (`LED_on()` → `LED__on()`). `Scope_member` was not injective: a global `Reg_flags` and a
  scope member `Reg.flags` both emitted `Reg_flags`, and two different scopes could collide on
  one identifier. Both transpiled with exit 0 and failed in the C compiler (ADR-063, Issue #1117)
- **BREAKING** — `bool` no longer participates in arithmetic. `flag +<- true` and
  `n / (a && b)` were accepted and are now rejected; the latter compiled to a runtime
  division by zero (Issues #1145, #1183)
- `clamp` now governs arithmetic expressions, not only compound assignment (Issue #1152)
- The `cnx_` prefix is reserved, and include identity is keyed on path rather than basename
- Regression fixtures moved from `bugs/` into `tests/bugs/`, so every fixture-walking script
  covers them (Issue #1142)
- - ADR numbering now follows an explicit release-band rule: an ADR's band is the release it must
    ship in, and cutting `v(N+1)` requires every non-terminal ADR in band `N` to be implemented.
    The rule is documented in [`docs/decisions/README.md`](docs/decisions/README.md) and CLAUDE.md.
- Seven ADRs that were mis-filed in the `1xx` band were renumbered into `0xx`, since they are
  v1-gating work: ADR-108 → ADR-064, ADR-109 → ADR-065, ADR-110 → ADR-066, ADR-112 → ADR-067,
  ADR-113 → ADR-068, ADR-114 → ADR-069, ADR-115 → ADR-070. Older entries in this changelog and
  all cross-references were updated to the new numbers; the old→new mapping table lives in
  `docs/decisions/README.md`, because existing GitHub issues and merged PRs still cite the old
  numbers. The `1xx` band now holds only the v2 roadmap (ADR-100–106, plus ADR-072, then
  numbered ADR-111), which is what it was created for.
- ADR-065 (CodeGenerator Decomposition) status corrected from `Research` to `WIP` — its
  classifier + handler + utils pattern shipped in PR #447, but the decomposition it prescribes
  is not finished.

### Fixed

- Scope member visibility is carried across `#include`, so a private member is no longer
  silently dropped from a consuming file (Issue #1190)
- Array dimensions resolve through one shared evaluator: an arithmetic dimension
  (`u8[8+1]`) no longer loses its array-ness, a multi-dimensional struct field (`u8[2][3]`)
  keeps every dimension, and a hex-sized array (`u8[0x10]`) keeps its bounds checking
  (Issues #1127, #1157, #1158, #1159)
- Cross-file struct parameters resolve by canonical identity: the header keeps auto-`const`
  and the call site passes an address (Issue #1139)
- Bare scope-local type names are qualified in generated C output (ADR-057, Issue #1130)
- Over-indexing a scalar or array base is rejected instead of silently emitting wrong C (Issue #1106)
- Duplicate system `#include` directives are removed (Issue #1108)
- A multi-line `lib_extra_dirs` in `platformio.ini` keeps every path, not just the first
  (Issue #1181)
- `TypedefParamParser` no longer strips the last word of an unnamed multi-word type, so
  `void (*)(unsigned int)` keeps `unsigned int` rather than becoming `unsigned` (Issue #1189)

## [0.2.18] - 2026-07-10

### Added

- `forever` infinite-loop statement (ADR-068, Issue #1074)
- Disguised infinite loops (e.g. `while (1)`, `for (;;)`) are now rejected — E0707 (ADR-068, Issue #1075)
- All-paths-return diagnostic E0704 for non-void functions (ADR-067, Issue #1040)
- MISRA C:2012 Rule 21.15: slice assignments are unrolled to per-element writes, annotated with the rule they satisfy (Issue #1081)
- MISRA C:2012 Rule 10.4: mixed essential-type-category arithmetic is now rejected — E0810 (Issue #1091)
- MISRA C:2012 Rule 10.8: composite slice sources are lowered in two steps to avoid an incompatible-type cast (Issue #1085)
- Integer-literal slice sources are now supported (Issue #1085)
- MISRA C:2012 Rule 21.6: inline suppression is emitted for `stdio.h` includes (Issue #850)
- External headers are resolved via `compile_commands.json`, recovering full external symbols per translation unit, with a `CNX_CROSS_COMPILER` override for cross-compiler preprocessing (PR #1104)

### Changed

- Compliance annotations (naming the safety standard + rule that shaped non-obvious generated code) are now a documented cnx standard (Issue #1081)
- `validate:c` MISRA check now actually detects violations instead of silently passing (Issue #1057)

### Fixed

- Bit-indexing a scalar function parameter now emits shift-mask extraction instead of an invalid pointer dereference (Issue #1100)
- Const-width bit-range extraction mask is now precomputed correctly (Issue #1094)
- String variable initialization now uses bounded `strncpy` (Issue #1044)
- Consistent indentation in string initialization/concatenation/substring codegen (Issue #1037)
- Bare booleans are rejected consistently in conditions, with type-aware help (Issue #1042)
- Execute-only test mode removed; the full pipeline now runs in a single pass, closing a CI validation gap (Issue #1018)
- Cross-scope register bit-range writes are expanded correctly (Issue #1052)
- Assembler headers are skipped during C symbol collection, and include-order-dependent headers are preprocessed in context (PR #1104)

## [0.2.17] - 2026-06-21

### Changed

- Array declarations now reject C-style bracket syntax — trailing `[N]` and multi-dimensional `[N][M]` brackets are errors; use cnx prefix array syntax (Issues #1014–#1017)
- `break` and `continue` are now rejected; they are not part of the cnx spec (Issue #1011)
- Float division/modulo by a literal zero is now a compile error (E0800, Issue #1010)
- Signed compound shift-assignment (`<<<-`, `>><-`) is now rejected (E0805, Issue #1008)
- Use-before-init analysis (E0381) now covers compound assignments and struct-member compound shift-assignments

### Fixed

- String variable initialization now generates `strcpy` rather than an invalid direct assignment (Issue #1030)
- `string<N>[M]` arrays register type info and generate correct dimensions (Issue #1029)
- Scope-member string initialization and use-before-init handled correctly (Issue #1019)
- Scoped-type arrays now allowed in struct fields (Issue #1038)
- Size inference corrected for prefix `arrayType` syntax
- Arrays of opaque handles no longer mis-generate initialization or element address-of (Issue #996)
- Array parameters no longer receive automatic `const`, per ADR-006 (Issue #986)
- Opaque-handle parameters: type resolved onto the parameter symbol so `.c` and `.h` paths agree; auto-const skipped (Issue #995)
- Signed comparison literals and C++ callback typedefs generate correctly (Issue #1032)
- C++ struct/array zero-initialization emits `{}` instead of `{0}` (Issue #1004)
- `atomic` scope variables emit the `volatile` modifier (Issue #998)
- Undeclared `global.` function calls are detected, and `global.`-prefixed locals report "called before definition" (Issue #985)
- Global struct initializers emitted as constants; declarations use designated initializers instead of compound literals
- Value semantics restored via query-time resolution (Issue #948)
- MISRA: clamp minimum cast to the target unsigned type; `floatConversionOverflow` false positive suppressed in the MISRA runner (Issue #990)

## [0.2.16] - 2026-02-28

### Changed

- Scope visibility defaults now member-type-aware: functions are public by default, variables/types are private by default (ADR-016, PR #983)

### Fixed

- Macro-sized array dimensions in C struct fields now parsed correctly (Issue #981)

## [0.2.15] - 2026-02-26

### Fixed

- External global struct variables passed by value instead of by reference when calling C functions expecting pointers (Issue #978, PR #979)
- C variable resolver now detects pointer types from declarators, preventing incorrect `&` insertion on pointer-typed extern variables (PR #979)

## [0.2.14] - 2026-02-26

### Fixed

- Generated `.hpp` headers incorrectly used `.h` extension for `.cnx` include directives in C++ mode (PR #976)
- `--pio-install` generated build script used outdated per-file glob pattern instead of entry-point approach (PR #976)
- CLI help text and ADR docs updated to reflect single entry-point usage (PR #976)

## [0.2.13] - 2026-02-25

### Added

- Single entry point file replaces directory input — files are discovered automatically via `#include` directives (PR #972)

### Fixed

- Generated `.c`/`.cpp` files now include headers with paths relative to `--header-out`, fixing include path proliferation in PlatformIO projects (Issue #339, PR #972)
- Scoped cnx symbols excluded from cross-language conflict detection (Issue #967, PR #969)

### Changed

- CLI now requires a single `.cnx` entry point file instead of directory input (PR #972)
- `getMangledName` renamed to `getTranspiledCName` for clarity (Issue #968, PR #970)
- README.md restructured with links to separate documentation files (PR #971)

## [0.2.12] - 2026-02-24

### Fixed

- Missing GCC extension keywords (`__asm__`, `__const__`, `__volatile__`, `__signed__`) in ANTLR C grammar causing incorrect parsing of GCC-preprocessed system headers (Issue #964)

### Changed

- Additive-only struct symbol collection with immer immutability — replaces mark/unmark pattern with query-time resolution (Issue #958)
- `setSymbols` parameters grouped into options object (SonarCloud S107)
- `isTypedefStructType` made required in `IFromASTDeps`

### Added

- ADR-061: C is the escape hatch — C library interop pattern (Issue #931)
- FreeRTOS-Kernel V11.2.0 vendored for real-library integration tests (Issue #931)
- Real-library integration test infrastructure and design (Issue #931)

## [0.2.11] - 2026-02-24

### Fixed

- Pointer typedefs (`typedef struct X *Y`) incorrectly marked as opaque (Issue #957)
- Complete struct types with cross-file definitions generate by-value instead of by-pointer (Issue #958)

### Changed

- Refactor StructCollector to use options objects for cleaner parameter passing

## [0.2.10] - 2026-02-24

### Fixed

- Scope variable bit-index writes now correctly lowered to C (Issue #954)
- Scope variables with forward-declared struct types generate as pointers (Issue #948)
- E0852 incorrectly rejects enum type as array subscript index (Issue #949)
- E0852 misparses nested bracket in array subscript expression (Issue #950)
- Evaluate `#if MACRO != 0` in C headers via selective preprocessing (Issue #945)
- MISRA C:2012 Rule 10.3 compliance - narrowing conversions (Issue #845)

### Added

- Opaque type tracking for forward-declared structs (Issue #948)

### Tests

- Comprehensive C++ constructor detection test suite (Issue #924)
- Coverage tests for preprocessing paths
- Scope variable bit-index write tests (Issue #954)

## [0.2.9] - 2026-02-23

### Fixed

- Unify include extension path - produce correct `.hpp` extension in C++ mode (Issue #941)
- Revert unintended behavioral change - bare enums in function args require qualified access (Issue #872)

### Tests

- Add C/C++ parity checking for dual-mode tests (Issue #922)

### Changed

- Remove unreachable edge case in formatParityError

## [0.2.8] - 2026-02-23

### Fixed

- Pass callback-promoted params directly to pointer-expecting functions (Issue #937)
- Remove stale binary .o file from test artifacts (Issue #937)

### Tests

- Add unit test for callback-promoted parameter passing (Issue #937)

## [0.2.7] - 2026-02-23

### Added

- Compile-time analyzer rejecting signed shift operations (Issue #843)

### Changed

- Deprecate `.length` property in favor of explicit `.byteLength` and `.elementCount` properties (ADR-058)

### Fixed

- Cast bitwise NOT on unsigned types to satisfy MISRA 10.1/10.3 (Issue #915)
- Header prototype missing pointer on callback params (Issue #914)

### Tests

- Convert 10 Phase 1 transpile-only tests to executable (Issue #916)

## [0.2.6] - 2026-02-23

### Fixed

- Fix opaque types generating as values instead of pointers (#895 Bug A)
- Fix pointer return type not inferred from C function calls (#895 Bug B)
- Fix primitive params not matching callback typedef signatures (#895 Bug C)
- Support direct C function calls without `global.` prefix for pointer inference (#895)
- MISRA Rule 10.1: Use unsigned literals in bit shift operations (#843)
- MISRA Rules 9.3/9.4: Add suppression for string array initialization (#851)
- MISRA Rule 8.5: Remove extern from const definitions in C mode (#852)
- Exclude error test files from MISRA/cppcheck validation (#853)

### Changed

- Reduce cognitive complexity in `_extractCFunctionName` via helper extraction
- Improve type safety in `FunctionCollector` with proper `DeclaratorContext` typing

## [0.2.5] - 2026-02-22

### Added

- Centralized error code registry document (docs/error-codes.md)

### Changed

- Move `ExpressionUnwrapper` utility to `src/utils/` for layer compliance
- Finalize ADR-054 Decision section for array index overflow semantics
- Use self-hosted runner for trusted CI jobs
- Split integration tests for parallel c-validation
- Parallelize C static analysis with matrix strategy

### Fixed

- Detect C++ reference params in `hasCppFeatures()`

## [0.2.4] - 2026-02-22

### Added

- Unsigned array index restriction — `ArrayIndexTypeAnalyzer` enforces signed types cannot index arrays (E0850) (Issue #888)
- Callback-compatible function detection in `FunctionCallAnalyzer` for parameter signature matching
- `callbackCompatibleFunctions` state tracking in `CodeGenState`
- ADR-072: Safe hardware abstraction primitives design document

### Changed

- Unified `transpile()` API — single entry point replaces `run()` and `transpileSource()` (PR #891)
- Merge `generateHeader()`/`generateHeaderContent()` into `generateHeaderForFile()`
- Unify file discovery into `discoverIncludes()`
- Add `TTranspileInput` discriminated union type for type-safe transpiler input

### Fixed

- Eliminate duplicate typedef forward declarations for cnx include types (Issue #854, PR #889)
- Recursive block scan and scope-qualified names for callback detection
- Enforce E0701 boolean condition validation for while/if/for statements (Issue #884, PR #887)
- Prevent concurrent `npm run build` during parallel test runs (PR #886)
- Use plain brace init for anonymous structs in C++ mode (Issue #882)
- Rewrite `ArrayIndexTypeAnalyzer` with state-based type resolution

## [0.2.3] - 2026-02-20

### Fixed

- Use union-based type punning for float bit access to avoid undefined behavior (Issue #857)
- Add default case to all switch statements for MISRA 16.4 compliance
- Exclude URI exception test from cppcheck MISRA validation (Issue #856)
- Add proper spacing in anonymous struct compound literals

### Changed

- Consolidate push calls for SonarCloud S7778 compliance

### Added

- Union type coverage for anonymous struct reconstruction tests

## [0.2.2] - 2026-02-20

### Fixed

- Nested struct initializer casts to parent type instead of field type (Issue #831, PR #870)
- Auto-reference (`&`) not added for typedef pointer output parameters (Issue #832, PR #837)
- PlatformIO build script hooks to wrong phase — transpile runs after compilation (Issue #833, PR #835)
- Compound literal cast missing `struct` keyword for named struct tags (Issue #834, PR #836)
- Honor `cppRequired` from config file when `--cpp` not specified (PR #828)
- MISRA Rule 7.2: Add `U` suffix to unsigned integer literals (Issue #842, PR #873)

### Added

- Config include paths support tilde expansion (`~`) and recursive search (`/**`) (PR #871)
- `--pio-install` now auto-configures `cnx.config.json` with cppRequired setting (PR #830)
- esbuild-based build for faster CLI startup and CI (PR #838)
- Auto-rebuild stale `dist/index.js` before running tests (PR #840)

## [0.2.1] - 2026-02-17

### Added

- Add `id` and `parentId` fields to `parseSymbols` JSON-RPC response for unambiguous symbol resolution (Issue #823, PR #824)
- Emit struct fields as separate symbols in `parseSymbols` output (matching enum/bitmap/register behavior)
- Extract `SymbolPathUtils` utility with `buildScopePath`, `getDotPathId`, `getParentId` helpers

## [0.2.0] - 2026-02-16

### Changed

- **Milestone**: OSSM (Open Source Syringe Manager) completely rewritten in cnx and working
- Extend ADR-105 with automatic filename-based namespacing documentation

## [0.1.72] - 2026-02-14

### Fixed

- Make symbol conflict detector scope-aware so symbols in different scopes don't trigger false positive conflicts (Issue #817, PR #818)

### Changed

- Extract `groupCnxSymbolsByScopeAndKind` helper method for cleaner conflict detection logic
- Remove unused `skipConflictCheck` field from `IPipelineInput`

## [0.1.71] - 2026-02-14

### Changed

- Complete ADR-055 Phase 7: Remove legacy ISymbol type system (PR #814, #815)
- Extract TypeRegistrationEngine from CodeGenerator for cleaner architecture (Issue #791)

### Fixed

- Remove redundant undefined argument in resolveBaseType (PR #815)
- Move TypeRegistrationEngine to output/codegen/helpers for architecture compliance (PR #814)

## [0.1.70] - 2026-02-13

### Fixed

- Cross-file enum and function resolution bugs (Issue #786, PR #788)

### Added

- Suggest `global.` prefix when E0422 error would resolve with it (Issue #787, PR #788)

### Changed

- Extract PassByValueAnalyzer from CodeGenerator (-570 lines) (PR #789)
- Move analysis helpers to logic layer for architecture compliance (PR #789)
- Flatten STDLIB_FUNCTIONS to eliminate SonarCloud duplication (PR #790)

## [0.1.69] - 2026-02-12

### Fixed

- Platform-portable IRQ wrappers for critical sections - fixes Teensy 4.0 compilation (Issue #778, PR #782)
- Array member access without `this.` now resolves to scope prefix (Issue #779, PR #780)

### Changed

- Remove dead `GeneratorContext` class and compute unmodified params on-demand (PR #781)
- Make `CodeGenState.scopeMembers` private with accessor methods for encapsulation

## [0.1.68] - 2026-02-12

### Fixed

- Allow enum access inside scopes without `global.` prefix when unambiguous (Issue #774, PR #775)
- Improved error message for enum shadowing conflicts suggests using `global.EnumName.Member`

### Changed

- Consolidate logic layer state into `CodeGenState` — external struct fields now built once per run (PR #776)
- Remove `AnalyzerContextBuilder` class — logic moved to `CodeGenState.buildExternalStructFields()`
- Simplify `runAnalyzers()` API — reads state from `CodeGenState` by default

## [0.1.67] - 2026-02-11

### Added

- Qualified enum access in array dimensions: `u8[EColor.COUNT]` generates `u8[EColor_COUNT]` (PR #772)
- Compile error `error[E0424]` for bare enum members in non-enum contexts with helpful suggestion (Issue #770, PR #772)
- 3 new error tests for bare enum members in comparisons, function args, and array dimensions

### Changed

- Bare enum members now only resolve where `expectedType` is set (assignments, returns, struct inits, switch cases)
- Updated existing tests to use qualified enum access in comparisons and function arguments

### Removed

- `SymbolTable.resolveExternalEnumArrayDimensions()` and Stage 3c pipeline — replaced by qualified access
- `TSymbolAdapter.buildEnumMemberLookup()` — auto-resolution no longer needed

### Fixed

- `CodeGenState` import path after architecture refactoring (PR #768)
- Cross-file enum array dimensions in generated headers (PR #769)

## [0.1.66] - 2026-02-11

### Added

- Dual-mode test infrastructure: tests now run in both C and C++ modes by default (PR #765)
- Test mode markers: `// test-c-only`, `// test-cpp-only`, `// test-no-exec`, `// test-transpile-only`
- C++ snapshot generation for helper `.cnx` files via `#include` directive traversal (PR #766)
- ADR-058 explicit `.length` properties for arrays on structs (PR #761)
- Unified variable declaration formatting for consistent output (PR #763)
- Volta pinning for Node 24.13.1 and npm 11.8.0 in CI (PR #759)
- 74+ new unit tests for CodeGenerator, ParameterInputAdapter, and ADR-058 edge cases

### Changed

- Test framework auto-detects C++ requirements from headers (class, namespace, template)
- `generate-cpp-snapshots.ts` script now processes helper files recursively
- Unified parameter generation pipeline with ParameterInputAdapter

### Fixed

- Fix enum array dimensions in generated headers (PR #761)
- Address ADR-058 review feedback for property handlers (PR #764)
- Reduce cognitive complexity in `_isArrayAccessStringExpression` (PR #765)
- Remove stale `.expected.c` files from cpp-only tests

## [0.1.65] - 2026-02-10

### Added

- Reject unbounded array parameters (`u8[] arr`) for memory safety (PR #757)
- Require cnx style array parameters (`u8[10] arr` not `u8 arr[10]`)

### Fixed

- Fix string array `.length` property returning wrong value
- Reduce cognitive complexity for SonarCloud compliance (S3776)
- Use nullish coalescing for simpler code (S6606)

## [0.1.64] - 2026-02-10

### Fixed

- Fix cnx style array types (`CppClass[4] items`) not detected as arrays in C++ mode codegen, causing incorrect scalar reference generation (PR #755)
- Fix constructor detection false-positives on C function prototypes in test framework — `hasCppFeatures()` now excludes C return types and typed arguments (PR #755)
- Unify `_getArrayZeroInitializer` detection logic for C-style and cnx style arrays (PR #755)

### Changed

- Reuse transpiler's `detectCppSyntax()` in test framework for robust C++ header detection (class, namespace, template, access specifiers) instead of narrow typed-enum regex (PR #755)
- Extract shared `C_KEYWORDS` and `C_TYPES` constants for constructor detection regex patterns (PR #755)

## [0.1.63] - 2026-02-10

### Added

- Enforce cnx array syntax (`u8[10] arr`) and reject C-style declarations (`u8 arr[10]`) for user types including structs, bitmaps, and enums (ADR-058, PR #749)
- ADR-058 documentation for cnx array syntax enforcement
- Unit tests for array syntax validation, CodeGenState, resolvers, and generator registration error paths

### Changed

- Migrate 9 helpers from DI to static CodeGenState pattern: CppModeHelper, StringLengthCounter, MemberChainAnalyzer, FloatBitHelper, AssignmentExpectedTypeResolver, AssignmentClassifier, AssignmentValidator, ArrayInitHelper, StringDeclHelper (PRs #750, #753)
- Extract CodeGenState for centralized code generation state management
- Extract ScopeResolver, EnumTypeResolver, SizeofResolver from CodeGenerator
- Convert TypeResolver to static class (PR #749)
- Extract shared ArrayDimensionUtils to eliminate duplication

### Fixed

- Resolve struct enum field assignment via global prefix (PR #751)
- Fix global arrays passed to functions incorrectly using address-of operator (PR #747)
- Fix array subscript bug in TypeResolver refactoring (PR #749)
- Resolve 12 SonarCloud issues: complexity, redundant code, negated conditions (PRs #750, #752)
- Remove duplicate statements and dead code from CodeGenerator

## [0.1.62] - 2026-02-08

### Changed

- Unify transpiler pipeline and eliminate dual code paths (PR #747)
- Inline CodeGenerator delegator methods for simplified architecture (PRs #744-#747)
- Consolidate array/member access grammar paths
- Extract ArrayAccessHelper and CodegenParserUtils utilities

### Fixed

- Inline private const scope members referenced without `this.` prefix
- Reduce cognitive complexity in `transpileSource` for SonarCloud compliance
- Remove orphaned JSDoc and unused methods

### Added

- 35+ CodeGenerator unit tests for improved coverage
- Tests for TypeGenerationHelper array and template types
- Mocked tests for parseCHeader edge cases

## [0.1.61] - 2026-02-07

### Changed

- Remove vscode-extension folder from repo (moved to separate repo)
- Wire serve command to full Transpiler, delete simplified API (ADR-060 Phase 2b)
- Extract CodeGenerator helpers for improved testability

### Fixed

- Reduce cognitive complexity across 20+ functions to meet SonarCloud S3776 thresholds:
  - `doGenerateAssignmentTarget` (26→~10), `getPostfixExpressionType` (20→~8)
  - `transpileSource` (20→~12), `doCollectHeaderSymbols` (19→~8)
  - `buildAssignmentContext` (19→~10), `collectDeclaration` (19→~12)
  - `registerAllVariableTypes` (20→~8), `analyzePassByValue` (17→~8)
  - `enterPostfixExpression` (17→~10), `InitializationAnalyzer`
  - `walkStatementForModifications`, `transformIncludeDirective`
  - `generateCaseLabel`, `generateStruct`, `enterStatement`
  - `collectBitmapsPass1`, `TypeValidator` shift evaluation
  - `TransitiveModificationPropagator` (PRs #726-#730)
- Add lexer error listener removal and unit tests for parseCHeader
- Address 3 new SonarCloud code issues

### Added

- Add `parseCHeader` server method for extension separation (ADR-060 Phase 3 prep)
- Unit tests for GeneratorRegistry `has*` methods

## [0.1.60] - 2026-02-07

### Added

- Add `--serve` flag for JSON-RPC server mode (ADR-060 Phase 1, PR #721)
- Add VS Code extension server client for transpiler communication (ADR-060 Phase 2, PR #722)
- Code analysis tools: ts-prune, madge, jscpd for dead code and duplication detection (PR #703)

### Changed

- Reduce cognitive complexity across 30+ functions to meet SonarCloud S3776 thresholds:
  - `MemberChainAnalyzer` (46→~5), `StringDeclHelper` (45→~12), `generateTypeInfoLength` (35→~10)
  - `ArrayDimensionParser` (33→~12), `CSymbolCollector` (23→~8), `IncludeDiscovery` (27/23→~8)
  - `HeaderGeneratorUtils` (26→~10), `Runner.execute` (24→~8), `handleSingleSubscript` (22→~8)
  - Plus: `Transpiler.run`, `generateScope`, `generateSizeofExpr`, `needsCppMemberConversion`
  - `VariableCollector.collect`, `collectSimpleDeclaration`, `runAnalyzers`, `generateLengthProperty`
  - `generateReturn`, `generateCaseLabel`, `buildMemberAccessChain`, and many more (PRs #703-#723)
- Extract helper classes for improved testability: `BitRangeHelper`, `BooleanHelper`, `CppMemberHelper`, `CppConstructorHelper`, `SetMapHelper`, `SymbolLookupHelper`, `CodeGenErrors` (PR #715)
- Convert `AssignmentHandlerRegistry` from singleton to static class pattern (PR #703)
- Reduce production code duplication via helper extraction (PRs #709, #710)

### Fixed

- Address SonarCloud issues: S1444 (public static mutable), S7780, S7773, S7735 (PRs #709, #710, #714)
- Fix CI flakiness: increase timeout for Transpiler.coverage.test.ts (PR #719)
- Pin npm version to stabilize package-lock.json peer metadata (PR #717)

## [0.1.59] - 2026-02-05

### Fixed

- Unify getMemberTypeInfo across expression and assignment paths, fixing assignment path's inability to resolve C header struct fields (PR #701)
- Show dot notation in hover signature for scope functions (PR #695)
- Prevent doubled string capacity dimension in struct header fields (PR #695)
- Resolve .capacity/.size against struct field type, not primary variable (PR #695)

### Added

- Enable strict CLI options mode for better error messages on unknown flags (PR #697)
- Improve hover provider symbol resolution with proper scope hierarchy (PR #695)
- Cross-file scope tests in DualCodePaths.test.ts for both function calls and variable assignments (PR #701)
- Comprehensive unit tests for TransitiveEnumCollector, CallExprGenerator, analysis module branch coverage (PRs #685, #687, #688, #691, #693, #699)

### Changed

- Reduce cognitive complexity across multiple functions to meet SonarCloud thresholds:
  - `AssignmentClassifier`, `ScopeGenerator`, `generateMemberAccess`, `PostfixExpressionGenerator`
  - `walkOrExpression` (55→1), `generateVariableDecl` (52→~10), `_generatePrimaryExpr` (38→~8)
  - (PRs #684, #686, #690, #694, #696, #698, #700)
- VS Code extension architecture cleanup: injectable context, CSP nonce policy, debounced handlers, workspace boundary validation (PR #689)
- Clean up README badges (PR #692)

## [0.1.58] - 2026-02-04

### Changed

- Switch to ES modules for top-level await support (PR #669)
- Move all test files to `__tests__` directories (PR #668)
- Upgrade GitHub Actions and publish workflow to Node.js 24 (PR #672)
- Extract separator and dereference resolution utilities for improved testability (PR #681)
- Reduce cognitive complexity across multiple functions to meet SonarCloud thresholds:
  - `generate()`, `analyzeModificationsOnly`, `walkPostfixExpressionForCalls`
  - `trackVariableType`, `hasPostfixFunctionCall`, `_getZeroInitializer`
  - `generateAssignment()` (PRs #670, #671, #673, #675, #676, #678, #680, #682)

### Fixed

- Exclude test files from SonarCloud coverage requirements (PR #674)
- Resolve tsx/vitest ESM interop issue with @n1ru4l/toposort (PR #672)
- Remove unnecessary non-null assertions (PR #671)
- Use direct tsx path instead of npx for faster CLI startup (PR #670)
- Update bin script and CLI tests for ESM compatibility (PR #669)

### Added

- Improve unit test coverage for CHeaderGenerator and StringDeclHelper (PR #679)
- Bring lib and Transpiler to near-100% unit test coverage (PR #674)
- Add comprehensive unit tests for transpiler components (PR #668)
- 42 new unit tests for MemberSeparatorResolver and ParameterDereferenceResolver (PR #681)

## [0.1.57] - 2026-02-04

### Fixed

- Scope array return with enum index generates array access instead of bit extraction (Issue #665, PR #666)
  - When returning `this.values[idx]` from a scope with enum-sized array, now correctly generates `Test_values[idx]`
  - Previously generated incorrect bit extraction code `((Test_values >> idx) & 1)`

### Changed

- Fix SonarCloud cognitive complexity issues (PR #663)
- Improve unit test coverage for SonarCloud (PR #664)

## [0.1.56] - 2026-02-04

### Changed

- Update dependencies

## [0.1.55] - 2026-02-03

### Fixed

- Float to integer casts now clamp instead of wrap (Issue #632, PR #633)
  - `(u8)261.7` now produces `255` (clamped) instead of `5` (wrapped)
  - Matches cnx's default `clamp` overflow semantics
  - Applies to all float-to-integer cast combinations (f32/f64 → u8/u16/u32/u64/i8/i16/i32/i64)

### Added

- ADR-056: Cast Overflow Behavior (Research status) for future discussion on unifying cast behavior
- 11 new tests in `tests/float-cast/` covering all float-to-integer clamp scenarios

### Documentation

- CLAUDE.md updated to reference Issue #634 (dual code paths technical debt)

## [0.1.54] - 2026-02-02

### Added

- Spell checking with cspell for quality checks (PR #622)
- Unit tests for trackVariableTypeWithName helpers (16 tests, PR #627)
- Unit tests for HeaderGeneratorUtils (27 tests, PR #626)
- Unit tests for assignment handlers (PR #618)

### Changed

- Reduce CodeGenerator.trackVariableTypeWithName complexity from 168 to ~15 (PR #627)
- Extract header section generators to HeaderGeneratorUtils (PR #626)
- Separate C and C++ header generators (PR #623)
- Add IFileSystem abstraction to Transpiler for testability (PR #618, #620)
- Migrate to established libraries for reduced maintenance (PR #620)
- Update dependencies to latest versions (PR #619)

### Fixed

- Resolve 25+ SonarCloud issues: String.raw, type assertions, negated conditions (PR #624, #625)
- Rewrite determineProjectRoot to use real project markers (PR #623)

## [0.1.53] - 2026-02-02

### Fixed

- Array indexing on global external struct field generates bit-slice code instead of array access (Issue #612, PR #613)

### Added

- Unit tests for declaration generators: EnumGenerator, BitmapGenerator, RegisterGenerator, ScopedRegisterGenerator, StructGenerator (47 tests, PR #615)

## [0.1.52] - 2026-02-02

### Changed

- Extract file discovery from IncludeGenerator to data layer (PR #611)
- Extract recursive include processing to IncludeResolver (Issue #592, PR #610)
- Encapsulate transpiler state in TranspilerState class (Issue #587, PR #609)
- Extract include/type-header utilities from Transpiler (PR #607)
- Move include path auto-discovery from CLI to Transpiler (PR #604)
- Extract path calculation to PathResolver (PR #603)
- Move symbol mutation methods to logic layer (Issue #588)
- Move resolveExternalArrayDimensions to SymbolTable (PR #601)
- Extract C++ mode modification analysis to ModificationAnalyzer (Issue #593, PR #596)
- Create HeaderParser wrapper for C/C++ header parsing (PR #599)
- Extract CLI logic from index.ts into src/cli/ (PR #581)

### Fixed

- Use DependencyGraph for file ordering (Issue #580, PR #604)
- Reduce transpileSource() complexity (Issue #591, PR #604)
- Array indexing on parameter generates array access (Issue #579)
- Deploy coverage report to GitHub Pages on merge to main

### Added

- Unit tests for SubscriptClassifier (16 tests, PR #600)
- Unit tests for Transpiler parse error handling (PR #597)
- Unit tests for src/cli modules (120 tests, PR #581)

## [0.1.51] - 2026-02-01

### Fixed

- Const inference: propagate transitive modifications across files (Issue #565)
- Const inference: walk RHS of assignments and for-loop init/update (Issue #565)
- GitHub Pages: add .nojekyll to disable Jekyll processing
- Update oxlint ignore pattern for relocated grammar files
- Update paths in package.json and .prettierignore for new structure

### Changed

- 3-layer architecture refactoring: data/, logic/, output/ separation (PR #571, #572)
- Move Transpiler to root as orchestrator with Pipeline renamed to Transpiler
- Move CommentExtractor to logic/analysis/
- Unify run() and transpileSource() code paths (PR #568)
- Extract generic expression walker helpers for const inference (Issue #566)

### Added

- Unit test coverage report for GitHub Pages
- Coverage report badge linking to GitHub Pages
- Bare function call edge cases for const inference tests

## [0.1.50] - 2026-01-31

### Fixed

- C++ mode: `this.method()` calls now correctly resolve for const inference - private functions calling cross-file modifying functions are properly tracked (Issue #561, PR #562)

### Changed

- Unified `Pipeline.run()` and `Pipeline.transpileSource()` code paths for cross-file const inference - both now use the same modification tracking mechanism (Issue #561, PR #562)
- Added `CodeGenerator.analyzeModificationsOnly()` for standalone modification analysis without full code generation

## [0.1.49] - 2026-01-31

### Fixed

- C++ mode: primitive references no longer wrapped in dereference `(*val)` → `val` (Issue #558, PR #559)
- C++ mode: cross-file const inference now correctly tracks parameters passed to modifying functions in other files (Issue #558, PR #559)

### Changed

- Unified parameter modification tracking into single analysis-phase system, removing duplicate generation-phase tracking (Issue #558)

## [0.1.48] - 2026-01-31

### Added

- C++ reference semantics for struct parameters - params become `const T&` with `.` access (Issue #409, PR #555)
- `--target` CLI flag for PlatformIO project integration (Issue #405, PR #554)
- Comprehensive test coverage: forward declarations, headers, warnings, external types, const params, pass-by-value, 2D arrays (Issues #403-412)
- Practical examples directory (`tests/examples/`)
- CppSymbolCollector unit tests (Issue #418, PR #553)

### Fixed

- C++ mode struct param access uses centralized helpers for consistent `->` vs `.` handling (PR #556)
- External types use pass-by-value semantics (Issue #402, PR #552)
- 2D array parameters generate proper array access (PR #547)
- SonarCloud fixes: optional chaining (S6582), node: prefix (S7772), Number methods (S7773), readonly properties (S2933)

### Changed

- Extract CnxSourceParser from Pipeline.ts (Issue #509, PR #530)
- Consolidate parser setup into CnxSourceParser (Issue #513, PR #531)
- Extract shared context from C/C++ symbol collectors (Issue #512, PR #532)
- Extract shared patterns in AccessPatternHandlers and StringHandlers (Issues #514-515)
- Extract enum/bitmap type registration helpers (Issue #510, PR #535)
- Extract IBaseAnalysisError interface for shared error fields (Issue #399, PR #536)
- Add composition helpers to SymbolCollectorContext (Issue #396, PR #537)
- Consolidate multiple array push() calls for performance (SonarCloud S7778)

## [0.1.47] - 2026-01-28

### Fixed

- Add `extern` to top-level const for C++ external linkage (Issue #525, PR #526)
- Test framework validates `.expected.h` for transpile-only tests (PR #528)

### Changed

- Consolidated TYPE_MAP into single source of truth (Issue #511, PR #527)

## [0.1.46] - 2026-01-28

### Fixed

- Filter C++ namespace types from extern "C" headers (Issue #522, PR #524)
- Recognize C++ class variables as initialized (Issue #503, PR #506)
- Convert C++ namespaced types from `_` to `::` in struct init (Issue #502)
- Generate field assignments for C++ classes with constructors (Issue #517, PR #521)
- C++ namespace function calls work without `global.` prefix (Issue #516, PR #519)
- Emit private const arrays instead of inlining (Issue #500, PR #501)
- Include C headers instead of forward declarations for external types (Issue #497, PR #498)
- Preserve subdirectory structure in directory mode output (Issue #494, PR #495)
- Include filename in E0381 error output (Issue #492, PR #493)
- Write header files when headerCode is present in directory mode (PR #491)
- Respect `headerOut` config for single-file inputs + add `--config` option (PR #489)

### Added

- Float bit indexing support using shadow variable + memcpy (PR #490)
- `basePath` option to strip path prefix from header output (PR #489)
- ADR-057: Implicit scope resolution - bare function calls resolve to scope functions (PR #504)
- ADR-065: CodeGenerator decomposition with extracted utilities (PR #447)
- npm scripts for duplication detection (PR #518)
- CallExprUtils and BinaryExprUtils extraction (PR #499, PR #496)

## [0.1.45] - 2026-01-26

### Fixed

- Cross-scope method calls returning enum types now correctly resolved (Issue #483)

### Note

- Re-release of 0.1.44 content due to npm publish issue

## [0.1.43] - 2026-01-26

### Fixed

- Function/method calls returning enum types now correctly recognized as valid enum assignments
- Added `functionReturnTypes` tracking to ISymbolInfo for proper enum type validation
- Supports all patterns: `func()`, `Scope.method()`, `this.method()`, `global.func()`

### Added

- Comprehensive enum test suite covering all usage scenarios (global, scope, cross-scope, loops, atomic, critical)

## [0.1.42] - 2026-01-26

### Fixed

- Reject unqualified enum values in non-enum type contexts with helpful "did you mean" suggestions (Issue #477, PR #480)
- Global type references (e.g., `global.EnumType`) now work correctly inside scopes (Issue #478, PR #479)

### Changed

- Test framework now auto-generates `.expected.h` for helper files in update mode (PR #480)

## [0.1.41] - 2026-01-26

### Fixed

- Use `__cnx_` prefixed IRQ wrapper functions to avoid macro collisions with platform headers (Issue #473, PR #474)
- Resolve unqualified enum members in switch case labels (Issue #471, PR #472)

### Changed

- Add uncommitted changes check to pre-push hook (PR #475)

## [0.1.40] - 2026-01-26

### Fixed

- Add `volatile` qualifier to extern declarations for atomic variables (Issue #468, PR #469)

## [0.1.39] - 2026-01-26

### Fixed

- Enum values from external (included) .cnx files now correctly get type prefix in generated C code (Issue #465, PR #466)

## [0.1.38] - 2026-01-26

### Added

- Pre-push hook with comprehensive quality checks (PR #463)

### Fixed

- External const array dimensions in header generation (Issue #461, PR #462)
- String<N> type filtering in header generation for C++ interop (PR #462)

## [0.1.37] - 2026-01-25

### Fixed

- Preserve const-based array dimensions in struct field declarations (Issue #455, PR #457)
- Support C macro dimensions in array declarations for header interop (PR #456)
- Handle hex and binary constants in array dimension expressions (PR #456)
- Preserve const-based array dimensions in extern header declarations (PR #456)
- Preserve tracked .test.h files and clean up stale test artifacts (PR #458)

## [0.1.36] - 2026-01-25

### Fixed

- Unqualified enum member references now correctly prefixed in generated C with type-aware resolution (Issue #452, PR #453)

## [0.1.35] - 2026-01-25

### Fixed

- Output enums before structs that reference them in headers (Issue #449, PR #450)

## [0.1.34] - 2026-01-25

### Added

- ADR-055: New symbol parser architecture with composable collectors and TSymbol discriminated union type system (PR #434)
- SonarCloud CI-based analysis with coverage reporting (PR #435)
- Dead code detection with knip (PR #439)
- Refresh script for syncing main and rebuilding (PR #443)
- Status badges to README (PR #440)

### Fixed

- ~150 SonarCloud low-hanging fruit issues (PR #446)
- SonarCloud code smells (PR #438)
- Generate `char[N+1]` instead of `string<N>` in headers (Issue #427, PR #433)
- Include macro-defining headers in generated .h files (Issue #424, PR #430, #431)
- Validate `this.method()` calls for undefined functions (PR #429)
- Improve error message for unqualified scope function calls (Issue #422, PR #426)

### Changed

- Remove barrel files, use direct imports (PR #437)
- Extract ParserUtils and reorganize shared utilities (PR #428)
- Extract analyzer utilities for composition over inheritance (PR #423)

### Testing

- Foundational tests in basics directory (Issue #401, PR #445)
- CacheManager unit tests (Issue #421, PR #444)
- NullCheckAnalyzer unit tests (Issue #416, PR #441)
- Analysis error validation tests (Issue #400, PR #442)
- Compiler warning validation tests (Issue #407, PR #432)
- Unsuffixed literal test coverage (Issue #413, PR #425)
- HeaderGenerator unit tests for string<N> handling (PR #433)

## [0.1.33] - 2026-01-24

### Added

- C++ namespace types support for external library interop (Issue #388, PR #390)
- FloatModuloAnalyzer and FunctionCallAnalyzer integration tests (PR #389)

### Fixed

- Unified assignment target grammar rules (Issue #387, PR #392)
- Unified include resolution and pass symbol table to FunctionCallAnalyzer (PR #391)

## [0.1.32] - 2026-01-24

### Added

- Compile-time bounds checking for single-dimensional arrays (PR #385)
- Unit tests for semantic analyzers with extracted ScopeStack utility (PR #384)
- Comprehensive TypeScript unit tests (PR #381)

### Fixed

- C++ class array initialization and header declarations (Issue #379, PR #383)
- Array initializers for bounded string arrays (Issue #380, PR #382)
- Fill-all syntax support for string array initializers

## [0.1.31] - 2026-01-24

### Added

- C++ constructor argument syntax for external library interop (Issue #375)
  - Supports `Type name(constArg1, constArg2);` syntax
  - Arguments must be const variables (enforced at parse and codegen time)
  - Works with template types and inside scopes
- Struct declarations inside scopes (PR #374)

## [0.1.30] - 2026-01-24

### Fixed

- Track scope-qualified calls for auto-const inference (Issue #365)
- Prevent struct/enum/bitmap duplication in .c files when headers generated (Issue #369)
- Recursively detect function calls through unary operators for MISRA 13.5 compliance (Issue #366)
- Array parameter element assignment generates correct array access (Issue #368)

## [0.1.29] - 2026-01-23

### Fixed

- Struct param array member assignment now uses `->` instead of `.` for correct pointer access (PR #363)

### Documentation

- Added ADR-054 for array index overflow semantics with bounded string extension (PR #361, #362)
- Improved ADR accuracy based on Reddit feedback (PR #360)

## [0.1.28] - 2026-01-22

### Fixed

- PlatformIO library headers not discovered causing incorrect array member code generation (Issue #355, PR #358)
- FileDiscovery now includes `.pio/libdeps/` while excluding only `.pio/build/` artifacts
- IncludeDiscovery automatically searches `.pio/libdeps/<env>/<library>/` for headers when `platformio.ini` exists

## [0.1.27] - 2026-01-22

### Added

- `StructFieldAnalyzer` (E0355) rejects struct fields named `length` to prevent shadowing built-in `.length` property
- `SymbolUtils.ts` shared utilities for C/C++ symbol collectors (reduces code duplication)
- Warnings when C/C++ headers have fields that conflict with cnx reserved property names

### Fixed

- Array member via pointer generates invalid `static_cast` in C++ mode (Issue #355)
- `CSymbolCollector.extractDeclaratorName()` now correctly handles recursive `directDeclarator` nodes for array fields

## [0.1.26] - 2026-01-22

### Added

- Test coverage for named typedef struct array member pattern (Issue #347)

### Fixed

- Generate int return type for main() in header files
- Angle-bracket CNX includes with `--header-out` now get correct directory prefix (Issue #349)
- CLI now shows helpful error for unrecognized flags like `-I`

### Documentation

- Removed status markers from learn-cnx-in-y-minutes.md
- Fixed enum and nested struct syntax examples in learn-cnx doc

## [0.1.25] - 2026-01-22

### Added

- VS Code extension: code snippets for common cnx patterns
- VS Code extension: file nesting for generated `.c`/`.h` files under source `.cnx`
- VS Code extension: formatter defaults and roadmap documentation

### Fixed

- Array member arguments from typedef'd C++ structs now pass correctly (Issue #342)
- Use relative paths for self-includes with `--header-out` option (Issue #339)

## [0.1.24] - 2026-01-22

### Fixed

- `-o` and `--header-out` now preserve directory structure instead of flattening (Issue #337)

## [0.1.23] - 2026-01-22

### Fixed

- Add `&` operator for cnx structs passed to external pointer params (Issue #332)
- Deduplicate files when scanning overlapping include paths (Issue #331)

## [0.1.22] - 2026-01-22

### Fixed

- False symbol conflict with cnx generated headers during incremental migration (Issue #328)

## [0.1.21] - 2026-01-22

### Added

- Cross-file execution test support in test runner
- Validation for incorrect test-execution marker format
- VS Code extension: source traceability in hover tooltips

### Fixed

- Auto address-of for external C++ functions with pointer params (Issue #322)
- Recursive include processing for nested header symbols (Issue #321)
- Use `.` instead of `::` for global object instance method calls

## [0.1.20] - 2026-01-21

### Added

- E0504 error for `.h` includes when `.cnx` alternative exists (PR #316)

### Fixed

- Pass primitive struct members by value in cross-file calls (Issue #315, PR #318)
- Use `::` syntax for `global.X.method()` in C++ mode (Issue #314, PR #317)

## [0.1.19] - 2026-01-21

### Added

- `releasing.md` - comprehensive release process documentation

### Changed

- CHANGELOG.md backfilled with entries for v0.1.8-v0.1.18
- ADR-046 status updated to Implemented
- ADR-047 status updated to Superseded (by ADR-046)
- README.md ADR table updated with ADR-046 and ADR-047 status notes

## [0.1.18] - 2026-01-21

### Fixed

- Use `{}` instead of `{0}` for unknown C++ types (Issue #309)
- Don't add `&` to struct member arrays in function args (Issue #308)

## [0.1.17] - 2026-01-20

### Added

- Vitest unit tests to PR checks workflow

### Fixed

- C++ enum class → integer conversions with `static_cast` (Issue #304)
- Generate C++ scope resolution syntax (`::`) for C++ symbols
- Use `{}` for C++ types initialization
- Cross-file scope function calls converted to underscore notation (Issue #294)
- Cross-scope calls from included files now properly validated
- Use named structs for forward declaration compatibility (Issue #296)
- Use value initialization `{}` for C++ template types (Issue #295)

### Changed

- Refactored `wrapWithCppEnumCast` and `getScopeSeparator` helpers

## [0.1.16] - 2026-01-20

### Added

- C++ template syntax parsing support (Issue #291)
- `Template<T>` patterns now recognized in extern declarations

### Changed

- VS Code extension v0.0.7: template syntax and c\_ interop highlighting

## [0.1.15] - 2026-01-20

### Fixed

- Include `const` qualifier in extern declarations for public const variables (Issue #288)

## [0.1.14] - 2026-01-20

### Fixed

- lowByte header signature regression (Issue #280)
- Multi-file header pass-by-value params handling
- Scope functions correctly omit const for modified pointer params
- Inline scope const values instead of generating local variables (Issue #282)

## [0.1.13] - 2026-01-20

### Added

- Pass-by-value for small unmodified primitives (Issue #269)
- Auto-const inference for unmodified pointer parameters (Issue #268)
- RATS static analysis integration (Issue #271)
- Flawfinder CWE-based security scanner (Issue #270)
- C++ casts (`static_cast`, `reinterpret_cast`) when cppMode enabled (Issue #267)

### Changed

- ADR-013 updated to document auto-const inference feature

### Fixed

- Handle switch and critical statements in pass-by-value analysis

## [0.1.12] - 2026-01-19

### Added

- E0908 flow analysis: detect nullable c\_ variables used without NULL check
- While loop condition tracking: `while (c_var != NULL)` marks variable as checked in body
- VS Code completion provider updates for recent language features
- E0905-E0907 errors for c\_ prefix validation (ADR-046)

### Changed

- Nullable C interop now uses c\_ prefix pattern (ADR-046 supersedes ADR-047)
- Functions like `fopen`, `strstr`, `getenv` now allowed with c\_ prefix storage

### Fixed

- C++ struct member arguments now use temp variables for correct compilation (#251, #252)
- C++ compound literals replaced with temp variables (#250)
- Function calls banned in boolean conditions per MISRA C:2012 Rule 13.5 (E0702)

## [0.1.11] - 2026-01-19

### Fixed

- Cast string subscripts to integer pointer types (Issue #246)
- Wrap rvalue expressions in compound literals for pointer params (Issue #245)

## [0.1.10] - 2026-01-18

### Added

- Compile-time slice assignment validation - silent overflows now errors (Issue #234)
- Constant folding for arithmetic expressions (Issue #235)
- Self-include for `extern "C"` linkage in generated headers (Issue #230)

### Changed

- Shared test utilities extracted into `test-utils.ts`
- Scope variable persistence semantics clarified (Issue #233)

### Fixed

- GCC `-Wstringop-overflow` false positive in overflow helpers (Issue #231)
- Scope variable reentrancy - single-function vars become local (Issue #232)

## [0.1.9] - 2026-01-17

### Added

- Prettier plugin for cnx language formatting
- TypeScript type checking to CI workflow (Issue #224)
- Header type generator infrastructure (Issue #220)

### Changed

- Test markers converted from block to line comments (`// test-execution`)

### Fixed

- Function parameters being treated as global symbols (Issue #221)
- Reserved parameter naming pattern validation (Issue #227)
- Scope variable static/extern mismatch in C++ headers (Issue #218)

## [0.1.8] - 2026-01-17

### Added

- Auto-detect C++ features and output `.cpp` by default (Issue #211)

### Fixed

- Scope helper methods with string parameters generating bitwise ops (Issue #213)
- Scope variable named 'length' conflicting with `.length` property accessor (Issue #212)

## [0.1.7] - 2026-01-16

### Added

- C++14 typed enum support for `.length` property resolution (Issue #208)
- `detectCppSyntax.ts` utility for heuristic C++ syntax detection in headers
- Enum bit width storage in SymbolTable with cache persistence

### Changed

- Refactored header parsing from dual-parse (both C and C++ parsers) to single-parser strategy based on content detection
- Cache version bumped to 2 for enum bit width support
- Test infrastructure now detects C++14 headers and uses g++ appropriately
- Renamed test directory from `c-11-header` to `cpp14-header`

### Fixed

- `.length` property now correctly resolves typed enum widths (e.g., `enum EPressureType : uint8_t` → 8 bits)

## [0.1.6] - 2026-01-15

### Fixed

- Bitmap array element field access now generates valid C (Issue #201)

## [0.1.5] - 2026-01-14

### Changed

- Unified parsing is now the only mode - removed obsolete `--project` flag documentation (Issue #46)
- CLI help now shows directory mode (`cnx src/`) instead of non-existent project mode

### Added

- E0503 error when `#include` references implementation files (.c, .cpp, etc.)

## [0.1.1] - 2026-01-13

### Fixed

- GitHub Actions publish workflow now has correct permissions to create GitHub releases

## [0.1.0] - 2026-01-13

### Added

- Initial npm registry release
- cnx transpiler with safety features (bounded strings, overflow protection)
- Support for C/C++ interoperability via unified ANTLR parsing
- CLI supporting single files, multiple files, and directory inputs
- PlatformIO integration
- 313 comprehensive test cases with validation pipeline
- MISRA C compliance checking
- ADR-based architecture documentation

### Known Issues

- 38 legacy ESLint errors (non-blocking, tracked for future cleanup)

[Unreleased]: https://github.com/smeltworks/cnx/compare/v0.5.1...HEAD
[0.5.1]: https://github.com/smeltworks/cnx/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/smeltworks/cnx/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/smeltworks/cnx/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/smeltworks/cnx/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/smeltworks/cnx/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/smeltworks/cnx/compare/v0.2.18...v0.3.0
[0.2.18]: https://github.com/smeltworks/cnx/compare/v0.2.17...v0.2.18
[0.2.17]: https://github.com/smeltworks/cnx/compare/v0.2.16...v0.2.17
[0.2.16]: https://github.com/smeltworks/cnx/compare/v0.2.15...v0.2.16
[0.2.15]: https://github.com/smeltworks/cnx/compare/v0.2.14...v0.2.15
[0.2.14]: https://github.com/smeltworks/cnx/compare/v0.2.13...v0.2.14
[0.2.13]: https://github.com/smeltworks/cnx/compare/v0.2.12...v0.2.13
[0.2.12]: https://github.com/smeltworks/cnx/compare/v0.2.11...v0.2.12
[0.2.11]: https://github.com/smeltworks/cnx/compare/v0.2.10...v0.2.11
[0.2.10]: https://github.com/smeltworks/cnx/compare/v0.2.9...v0.2.10
[0.2.9]: https://github.com/smeltworks/cnx/compare/v0.2.8...v0.2.9
[0.2.8]: https://github.com/smeltworks/cnx/compare/v0.2.7...v0.2.8
[0.2.7]: https://github.com/smeltworks/cnx/compare/v0.2.6...v0.2.7
[0.2.6]: https://github.com/smeltworks/cnx/compare/v0.2.5...v0.2.6
[0.2.5]: https://github.com/smeltworks/cnx/compare/v0.2.4...v0.2.5
[0.2.4]: https://github.com/smeltworks/cnx/compare/v0.2.3...v0.2.4
[0.2.3]: https://github.com/smeltworks/cnx/compare/v0.2.2...v0.2.3
[0.2.2]: https://github.com/smeltworks/cnx/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/smeltworks/cnx/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/smeltworks/cnx/compare/v0.1.72...v0.2.0
[0.1.72]: https://github.com/smeltworks/cnx/compare/v0.1.71...v0.1.72
[0.1.71]: https://github.com/smeltworks/cnx/compare/v0.1.70...v0.1.71
[0.1.70]: https://github.com/smeltworks/cnx/compare/v0.1.69...v0.1.70
[0.1.69]: https://github.com/smeltworks/cnx/compare/v0.1.68...v0.1.69
[0.1.68]: https://github.com/smeltworks/cnx/compare/v0.1.67...v0.1.68
[0.1.67]: https://github.com/smeltworks/cnx/compare/v0.1.66...v0.1.67
[0.1.66]: https://github.com/smeltworks/cnx/compare/v0.1.65...v0.1.66
[0.1.65]: https://github.com/smeltworks/cnx/compare/v0.1.64...v0.1.65
[0.1.64]: https://github.com/smeltworks/cnx/compare/v0.1.63...v0.1.64
[0.1.63]: https://github.com/smeltworks/cnx/compare/v0.1.62...v0.1.63
[0.1.62]: https://github.com/smeltworks/cnx/compare/v0.1.61...v0.1.62
[0.1.61]: https://github.com/smeltworks/cnx/compare/v0.1.60...v0.1.61
[0.1.60]: https://github.com/smeltworks/cnx/compare/v0.1.59...v0.1.60
[0.1.59]: https://github.com/smeltworks/cnx/compare/v0.1.58...v0.1.59
[0.1.58]: https://github.com/smeltworks/cnx/compare/v0.1.57...v0.1.58
[0.1.57]: https://github.com/smeltworks/cnx/compare/v0.1.56...v0.1.57
[0.1.56]: https://github.com/smeltworks/cnx/compare/v0.1.55...v0.1.56
[0.1.55]: https://github.com/smeltworks/cnx/compare/v0.1.54...v0.1.55
[0.1.54]: https://github.com/smeltworks/cnx/compare/v0.1.53...v0.1.54
[0.1.53]: https://github.com/smeltworks/cnx/compare/v0.1.52...v0.1.53
[0.1.52]: https://github.com/smeltworks/cnx/compare/v0.1.51...v0.1.52
[0.1.51]: https://github.com/smeltworks/cnx/compare/v0.1.50...v0.1.51
[0.1.50]: https://github.com/smeltworks/cnx/compare/v0.1.49...v0.1.50
[0.1.49]: https://github.com/smeltworks/cnx/compare/v0.1.48...v0.1.49
[0.1.48]: https://github.com/smeltworks/cnx/compare/v0.1.47...v0.1.48
[0.1.47]: https://github.com/smeltworks/cnx/compare/v0.1.46...v0.1.47
[0.1.46]: https://github.com/smeltworks/cnx/compare/v0.1.45...v0.1.46
[0.1.45]: https://github.com/smeltworks/cnx/compare/v0.1.44...v0.1.45
[0.1.44]: https://github.com/smeltworks/cnx/compare/v0.1.43...v0.1.44
[0.1.43]: https://github.com/smeltworks/cnx/compare/v0.1.42...v0.1.43
[0.1.42]: https://github.com/smeltworks/cnx/compare/v0.1.41...v0.1.42
[0.1.41]: https://github.com/smeltworks/cnx/compare/v0.1.40...v0.1.41
[0.1.40]: https://github.com/smeltworks/cnx/compare/v0.1.39...v0.1.40
[0.1.39]: https://github.com/smeltworks/cnx/compare/v0.1.38...v0.1.39
[0.1.38]: https://github.com/smeltworks/cnx/compare/v0.1.37...v0.1.38
[0.1.37]: https://github.com/smeltworks/cnx/compare/v0.1.36...v0.1.37
[0.1.36]: https://github.com/smeltworks/cnx/compare/v0.1.35...v0.1.36
[0.1.35]: https://github.com/smeltworks/cnx/compare/v0.1.34...v0.1.35
[0.1.34]: https://github.com/smeltworks/cnx/compare/v0.1.33...v0.1.34
[0.1.33]: https://github.com/smeltworks/cnx/compare/v0.1.32...v0.1.33
[0.1.54]: https://github.com/smeltworks/cnx/compare/v0.1.53...v0.1.54
[0.1.53]: https://github.com/smeltworks/cnx/compare/v0.1.52...v0.1.53
[0.1.52]: https://github.com/smeltworks/cnx/compare/v0.1.51...v0.1.52
[0.1.51]: https://github.com/smeltworks/cnx/compare/v0.1.50...v0.1.51
[0.1.50]: https://github.com/smeltworks/cnx/compare/v0.1.49...v0.1.50
[0.1.49]: https://github.com/smeltworks/cnx/compare/v0.1.48...v0.1.49
[0.1.48]: https://github.com/smeltworks/cnx/compare/v0.1.47...v0.1.48
[0.1.47]: https://github.com/smeltworks/cnx/compare/v0.1.46...v0.1.47
[0.1.46]: https://github.com/smeltworks/cnx/compare/v0.1.45...v0.1.46
[0.1.45]: https://github.com/smeltworks/cnx/compare/v0.1.44...v0.1.45
[0.1.44]: https://github.com/smeltworks/cnx/compare/v0.1.43...v0.1.44
[0.1.43]: https://github.com/smeltworks/cnx/compare/v0.1.42...v0.1.43
[0.1.42]: https://github.com/smeltworks/cnx/compare/v0.1.41...v0.1.42
[0.1.41]: https://github.com/smeltworks/cnx/compare/v0.1.40...v0.1.41
[0.1.40]: https://github.com/smeltworks/cnx/compare/v0.1.39...v0.1.40
[0.1.39]: https://github.com/smeltworks/cnx/compare/v0.1.38...v0.1.39
[0.1.38]: https://github.com/smeltworks/cnx/compare/v0.1.37...v0.1.38
[0.1.37]: https://github.com/smeltworks/cnx/compare/v0.1.36...v0.1.37
[0.1.36]: https://github.com/smeltworks/cnx/compare/v0.1.35...v0.1.36
[0.1.35]: https://github.com/smeltworks/cnx/compare/v0.1.34...v0.1.35
[0.1.34]: https://github.com/smeltworks/cnx/compare/v0.1.33...v0.1.34
[0.1.33]: https://github.com/smeltworks/cnx/compare/v0.1.32...v0.1.33
[0.1.63]: https://github.com/smeltworks/cnx/compare/v0.1.62...v0.1.63
[0.1.62]: https://github.com/smeltworks/cnx/compare/v0.1.61...v0.1.62
[0.1.32]: https://github.com/smeltworks/cnx/compare/v0.1.31...v0.1.32
[0.1.31]: https://github.com/smeltworks/cnx/compare/v0.1.30...v0.1.31
[0.1.30]: https://github.com/smeltworks/cnx/compare/v0.1.29...v0.1.30
[0.1.29]: https://github.com/smeltworks/cnx/compare/v0.1.28...v0.1.29
[0.1.28]: https://github.com/smeltworks/cnx/compare/v0.1.27...v0.1.28
[0.1.27]: https://github.com/smeltworks/cnx/compare/v0.1.26...v0.1.27
[0.1.26]: https://github.com/smeltworks/cnx/compare/v0.1.25...v0.1.26
[0.1.25]: https://github.com/smeltworks/cnx/compare/v0.1.24...v0.1.25
[0.1.24]: https://github.com/smeltworks/cnx/compare/v0.1.23...v0.1.24
[0.1.23]: https://github.com/smeltworks/cnx/compare/v0.1.22...v0.1.23
[0.1.70]: https://github.com/smeltworks/cnx/compare/v0.1.69...v0.1.70
[0.1.69]: https://github.com/smeltworks/cnx/compare/v0.1.68...v0.1.69
[0.1.68]: https://github.com/smeltworks/cnx/compare/v0.1.67...v0.1.68
[0.1.67]: https://github.com/smeltworks/cnx/compare/v0.1.66...v0.1.67
[0.1.22]: https://github.com/smeltworks/cnx/compare/v0.1.21...v0.1.22
[0.1.21]: https://github.com/smeltworks/cnx/compare/v0.1.20...v0.1.21
[0.1.20]: https://github.com/smeltworks/cnx/compare/v0.1.19...v0.1.20
[0.1.19]: https://github.com/smeltworks/cnx/compare/v0.1.18...v0.1.19
[0.1.18]: https://github.com/smeltworks/cnx/compare/v0.1.17...v0.1.18
[0.1.17]: https://github.com/smeltworks/cnx/compare/v0.1.16...v0.1.17
[0.1.16]: https://github.com/smeltworks/cnx/compare/v0.1.15...v0.1.16
[0.1.15]: https://github.com/smeltworks/cnx/compare/v0.1.14...v0.1.15
[0.1.14]: https://github.com/smeltworks/cnx/compare/v0.1.13...v0.1.14
[0.1.13]: https://github.com/smeltworks/cnx/compare/v0.1.12...v0.1.13
[0.1.12]: https://github.com/smeltworks/cnx/compare/v0.1.11...v0.1.12
[0.1.11]: https://github.com/smeltworks/cnx/compare/v0.1.10...v0.1.11
[0.1.10]: https://github.com/smeltworks/cnx/compare/v0.1.9...v0.1.10
[0.1.9]: https://github.com/smeltworks/cnx/compare/v0.1.8...v0.1.9
[0.1.8]: https://github.com/smeltworks/cnx/compare/v0.1.7...v0.1.8
[0.1.7]: https://github.com/smeltworks/cnx/compare/v0.1.6...v0.1.7
[0.1.6]: https://github.com/smeltworks/cnx/compare/v0.1.5...v0.1.6
[0.1.5]: https://github.com/smeltworks/cnx/compare/v0.1.1...v0.1.5
[0.1.1]: https://github.com/smeltworks/cnx/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/smeltworks/cnx/releases/tag/v0.1.0
