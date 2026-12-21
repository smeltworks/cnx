import { describe, expect, it } from "vitest";

import CompilationDeclarators from "../CompilationDeclarators";
import CompilationTokens from "../CompilationTokens";

/** `code` read as C++, with its declarators' reader */
function reading(code: string): {
  tokens: CompilationTokens;
  declarators: CompilationDeclarators;
} {
  const tokens = CompilationTokens.of(code, "unit.cpp", false);
  return { tokens, declarators: new CompilationDeclarators(tokens) };
}

/** Where the `occurrence`th token `text` is in `tokens`, counted from 0 */
function at(tokens: CompilationTokens, text: string, occurrence = 0): number {
  let seen = 0;
  for (let index = 0; index < tokens.length; index++) {
    if (tokens.text(index) === text && seen++ === occurrence) return index;
  }
  throw new Error(`no ${text} #${occurrence}`);
}

/**
 * The declarators of `code`, one declaration to its last token, each as its
 * name, with `()` after one that has parameters
 */
function declared(code: string, ownClass: string | null = null): string[] {
  const { tokens, declarators } = reading(code);
  return declarators
    .declaratorsOf(0, tokens.length - 1, ownClass)
    .map(
      (declarator) =>
        `${tokens.text(declarator.name)}${declarator.parameters >= 0 ? "()" : ""}`,
    );
}

describe("CompilationDeclarators.declaratorsOf", () => {
  it.each([
    ["an object", "int setup;", ["setup"]],
    [
      "several, each its own kind",
      "int a, *b, c[3], &d = a;",
      ["a", "b", "c", "d"],
    ],
    ["initializers that compare", "int a = b < c, d = e;", ["a", "d"]],
    [
      "an initializer's template arguments, past their commas",
      "Hook a = make<0, loop, 1>(), b;",
      ["a", "b"],
    ],
    [
      "an initializer whose `<` a later `>` closes, which may open template arguments, as one",
      "int a = b < c, d = e > f;",
      ["a"],
    ],
    ["a braced initializer", "Board a{1, 2}, b;", ["a", "b"]],
    ["a function", "void setup(int pin);", ["setup()"]],
    [
      "a function past its attribute",
      "void setup [[deprecated]] (int pin);",
      ["setup()"],
    ],
    ["a pointer to a function", "void (*setup)(int pin);", ["setup()"]],
    ["a pointer to an array", "int (*setup)[4];", ["setup"]],
    ["an atomic type", "_Atomic int setup;", ["setup"]],
    [
      "a pointer to a member function",
      "void (Board::*setup)(int);",
      ["setup()"],
    ],
    [
      "a function returning a pointer to a function",
      "void (*setup(int))(void);",
      ["setup()"],
    ],
    ["a qualified name", "void Board::setup(int pin);", ["setup()"]],
    ["a template's type", "Pick<int, Box<char>> a, b;", ["a", "b"]],
    ["a qualified type", "std::size_t a;", ["a"]],
    ["a type decltype gives", "decltype(x) setup;", ["setup"]],
    ["a type typeof gives", "__typeof__(x) setup;", ["setup"]],
    ["a type and its body", "struct { int mode; } setup;", ["setup"]],
    ["a leading attribute", "[[nodiscard]] int setup(void);", ["setup()"]],
    ["a GNU attribute", "__attribute__((unused)) int setup;", ["setup"]],
    [
      "an attribute after the name",
      "int setup __attribute__((unused));",
      ["setup"],
    ],
    ["an alignment", "alignas(4) char setup[8];", ["setup"]],
    ["an assembler label", 'int setup __asm__("other");', ["setup"]],
    ["a bit-field", "unsigned setup : 3;", ["setup"]],
    ["a pack's parameter", "Args... setup;", ["setup"]],
    ["a destructor", "~Board();", ["Board()"]],
    [
      "an operator function",
      "bool operator<(Board a, Board b);",
      ["operator()"],
    ],
    ["the call operator", "int operator()(int pin);", ["operator()"]],
    ["the comma operator", "Board operator,(Board other);", ["operator()"]],
    ["a conversion function", "operator bool() const;", ["operator()"]],
    [
      "an operator a using-declaration names",
      "using Base::operator();",
      ["operator"],
    ],
  ])("reads %s", (_what, code, expected) => {
    expect(declared(code)).toEqual(expected);
  });

  it("reads a constructor its class names", () => {
    expect(declared("Board(int pin);", "Board")).toEqual(["Board()"]);
    expect(declared("explicit Board(int pin);", "Board")).toEqual(["Board()"]);
    expect(declared("Board [[deprecated]] (int pin);", "Board")).toEqual([
      "Board()",
    ]);
  });

  it("reads a constructor defined outside its class", () => {
    expect(declared("Board::Board(int pin);")).toEqual(["Board()"]);
  });

  it.each([
    ["no type", "setup;"],
    ["a call", "setup(x);"],
    ["parentheses that group no declarator", "int (setup);"],
    ["a keyword alone", "int;"],
    ["a value", "-setup;"],
  ])("finds no declarator in %s", (_what, code) => {
    expect(declared(code)).toEqual([]);
  });

  it("stops at the first item that proves no declarator", () => {
    expect(declared("int a, (b), c;")).toEqual(["a"]);
  });

  it("reads a declarator whose declaration ends at the range's end", () => {
    const { tokens, declarators } = reading("int setup");

    expect(declarators.declaratorsOf(0, tokens.length, null)).toEqual([
      { name: 1, parameters: -1 },
    ]);
  });
});

describe("CompilationDeclarators.firstDeclaratorOf", () => {
  it("reads the first declarator only", () => {
    const { tokens, declarators } = reading("int a{1}, b{2};");

    expect(declarators.firstDeclaratorOf(0, at(tokens, ";"), null)).toEqual({
      name: at(tokens, "a"),
      parameters: -1,
    });
  });

  it("finds none where the declaration proves none", () => {
    const { tokens, declarators } = reading("setup(x);");

    expect(declarators.firstDeclaratorOf(0, at(tokens, ";"), null)).toBeNull();
  });
});

describe("CompilationDeclarators.parametersOf", () => {
  /** The names of the parameters `code`'s first parenthesis lists */
  function parameters(code: string): string[] {
    const { tokens, declarators } = reading(code);
    return declarators
      .parametersOf(at(tokens, "("))
      .map((name) => tokens.text(name));
  }

  it.each([
    ["named ones", "void f(int a, char *b, Box<int, 3> &c);", ["a", "b", "c"]],
    ["a pointer to a function", "void f(void (*loop)(void));", ["loop"]],
    ["a default argument", "void f(int mode = setup());", ["mode"]],
    ["one with no name", "void f(int, char *);", []],
    ["none", "void f();", []],
    ["void", "void f(void);", []],
    ["an array", "void f(int setup[4]);", ["setup"]],
  ])("reads %s", (_what, code, expected) => {
    expect(parameters(code)).toEqual(expected);
  });
});

describe("CompilationDeclarators.parameterTypesOf", () => {
  /** The types the first parameter list in `code` declares, where only `count_t` is proven to name no array */
  function typesOf(code: string): string {
    const { tokens, declarators } = reading(code);
    return declarators.parameterTypesOf(
      at(tokens, "("),
      (name) => name === "count_t",
    );
  }

  it.each([
    ["each type, without the names", "void f(int a, char *b);", "int, char *"],
    ["a type with no name", "void f(int, char *);", "int, char *"],
    ["none", "void f();", ""],
    ["void, as none", "void f(void);", ""],
    [
      "a type without its default argument",
      "void f(Pick<int, 3> p = {});",
      "Pick < int , 3 >",
    ],
    [
      "a pointer to a function, without its name",
      "void f(void (*loop)(int));",
      "void ( * ) ( int )",
    ],
    [
      "a pointer to a function, without the names in its parameters",
      "void f(void (*loop)(int pin));",
      "void ( * ) ( int )",
    ],
    [
      "a pointer to a function's `(void)` as none",
      "void f(void (*loop)(void));",
      "void ( * ) ( )",
    ],
  ])("spells %s", (_what, code, expected) => {
    expect(typesOf(code)).toBe(expected);
  });

  it.each([
    ["a value's", "void f(const int pin);", "int"],
    ["a value's, after its type", "void f(int const pin);", "int"],
    ["a value's `volatile`", "void f(volatile int pin);", "int"],
    ["an unnamed value's", "void f(const int);", "int"],
    ["a pointer's own, after its `*`", "void f(char *const name);", "char *"],
    ["an unnamed pointer's own", "void f(char *const);", "char *"],
    [
      "a pointer to a function's own",
      "void f(void (*const loop)(int));",
      "void ( * ) ( int )",
    ],
    [
      "one in a pointer to a function's parameters",
      "void f(void (*loop)(const int pin));",
      "void ( * ) ( int )",
    ],
    [
      "a value's, after an attribute",
      "void f([[maybe_unused]] const int pin);",
      "[ [ maybe_unused ] ] int",
    ],
    [
      "a value's, after an attribute that has a qualifier's word",
      "void f([[gnu::const]] const int pin);",
      "[ [ gnu :: const ] ] int",
    ],
    [
      "a value's, before an attribute after its type",
      "void f(const int __attribute__((unused)) pin);",
      "int __attribute__ ( ( unused ) )",
    ],
    [
      "a value's whose type's name is proven to name no array",
      "void f(const count_t pin);",
      "count_t",
    ],
    [
      "a value's whose type's name is qualified",
      "void f(const ::vendor::count_t pin);",
      ":: vendor :: count_t",
    ],
    [
      "a class's that its key names",
      "void f(const struct Board board);",
      "struct Board",
    ],
    [
      "an enumeration's that its key names",
      "void f(const enum Shade shade);",
      "enum Shade",
    ],
  ])(
    "spells a parameter without its top-level qualifier, %s: %s",
    (_what, code, expected) => {
      expect(typesOf(code)).toBe(expected);
    },
  );

  it.each([
    [
      "a name nothing proves names no array, as an array's alias",
      "void f(const Pins pins);",
      "const Pins",
    ],
    [
      "a template's instance, which an alias template may make an array",
      "void f(const Pick<const int> pin);",
      "const Pick < const int >",
    ],
    [
      "a type's operand, which may be an array",
      "void f(const decltype(x) pin);",
      "const decltype ( x )",
    ],
    [
      "the type a placeholder takes, which may be an array",
      "void f(const auto pin);",
      "const auto",
    ],
  ])(
    "keeps the qualifier of a type that may be an array, whose elements it qualifies, %s: %s",
    (_what, code, expected) => {
      expect(typesOf(code)).toBe(expected);
    },
  );

  it.each([
    ["a pointee's", "void f(const char *name);", "const char *"],
    [
      "a pointee's, after its type",
      "void f(char const *name);",
      "char const *",
    ],
    [
      "a pointee's, before another word after the `*`",
      "void f(const char *__restrict name);",
      "const char * __restrict",
    ],
    [
      "a pointee's, under another pointer",
      "void f(char *const *names);",
      "char * const *",
    ],
    ["a reference's", "void f(const Board &board);", "const Board &"],
    [
      "a reference's, to a class its key names",
      "void f(const struct Board &board);",
      "const struct Board &",
    ],
    ["an array's elements'", "void f(const int pins[4]);", "const int [ 4 ]"],
    [
      "an unnamed array's elements'",
      "void f(const int[4]);",
      "const int [ 4 ]",
    ],
    [
      "a function's return type's",
      "void f(const int read(int pin));",
      "const int ( int )",
    ],
  ])(
    "spells the qualifier of another type than the parameter's own, %s: %s",
    (_what, code, expected) => {
      expect(typesOf(code)).toBe(expected);
    },
  );
});

describe("CompilationDeclarators.templateParametersOf", () => {
  it("reads each parameter's name, but none for an item that names none", () => {
    const { tokens, declarators } = reading(
      "template <class T, typename U = int, int N, template <class> class TT, class... Ts, class = void, class V = Pick<T, N>> struct S;",
    );

    expect(
      declarators
        .templateParametersOf(at(tokens, "<"))
        .map((name) => tokens.text(name)),
    ).toEqual(["T", "U", "N", "TT", "Ts", "V"]);
  });

  it("reads none in an unnamed pack, whose last name is its type", () => {
    const { tokens, declarators } = reading(
      "template <class T, T...> struct Sequence;",
    );

    expect(
      declarators
        .templateParametersOf(at(tokens, "<"))
        .map((name) => tokens.text(name)),
    ).toEqual(["T"]);
  });

  it("reads none in an explicit specialization's empty list", () => {
    const { tokens, declarators } = reading("template <> struct S<int>;");

    expect(declarators.templateParametersOf(at(tokens, "<"))).toEqual([]);
  });
});

describe("CompilationDeclarators.operatorDeclaratorAt", () => {
  it.each([
    ["an operator's symbol", "bool operator==(Board other);", 0],
    ["the call operator's own parentheses", "int operator()(int pin);", 1],
    [
      "a conversion's type and its template's arguments",
      "operator Pick<sizeof(int), 3>();",
      1,
    ],
    ["a conversion's type decltype gives", "operator decltype(x)();", 1],
    ["an array's `new`", "void *operator new[](unsigned long size);", 0],
    ["a literal operator's suffix", 'long operator""_km(long double d);', 0],
    ["the comma operator's own symbol", "Board operator,(Board other);", 0],
    [
      "attributes, a list of them",
      "Board operator+ [[deprecated, nodiscard]] (Board other);",
      0,
    ],
    [
      "an attribute's argument",
      'Board operator+ [[deprecated("old")]] (Board other);',
      1,
    ],
    [
      "the call operator's own parentheses and an attribute",
      "int operator() [[nodiscard]] (int pin);",
      1,
    ],
  ])("finds the parameter list after %s", (_what, code, parenthesis) => {
    const { tokens, declarators } = reading(code);
    const keyword = at(tokens, "operator");

    expect(declarators.operatorDeclaratorAt(keyword)).toEqual({
      name: keyword,
      parameters: at(tokens, "(", parenthesis),
    });
  });

  it.each([
    ["a using-declaration's end", "using Base::operator();"],
    [
      "the comma before another declarator",
      "using Base::operator==, Base::operator();",
    ],
    ["a body", "operator {"],
    ["the end of the tokens", "operator"],
  ])("finds no parameter list before %s", (_what, code) => {
    const { tokens, declarators } = reading(code);

    expect(
      declarators.operatorDeclaratorAt(at(tokens, "operator")).parameters,
    ).toBe(-1);
  });
});

describe("CompilationDeclarators.parameterListAfter", () => {
  it.each([
    ["right after the name", "setup(int pin);", 0],
    ["past an attribute", "setup [[deprecated]] (int pin);", 0],
    [
      "past an attribute's argument",
      'setup [[deprecated("old")]] (int pin);',
      1,
    ],
  ])("finds the list %s", (_what, code, parenthesis) => {
    const { tokens, declarators } = reading(code);

    expect(declarators.parameterListAfter(at(tokens, "setup"))).toBe(
      at(tokens, "(", parenthesis),
    );
  });

  it.each([
    ["an array's bound", "setup[4];"],
    ["an initializer", "setup = 1;"],
    ["an attribute before no list", "setup [[maybe_unused]];"],
  ])("finds none before %s", (_what, code) => {
    const { tokens, declarators } = reading(code);

    expect(declarators.parameterListAfter(at(tokens, "setup"))).toBe(-1);
  });
});

describe("CompilationDeclarators.namesFunction", () => {
  it.each([
    ["a function's", "void setup(int pin);", true],
    [
      "a function's past an attribute",
      "void setup [[deprecated]] (int pin);",
      true,
    ],
    ["an operator function's", "bool operator==(Board other);", true],
    ["a pointer's to a function", "void (*setup)(int pin);", false],
    ["an object's", "int setup;", false],
  ])("reads %s declarator as a function's: %s", (_what, code, expected) => {
    const { tokens, declarators } = reading(code);
    const [declarator] = declarators.declaratorsOf(0, tokens.length - 1, null);

    expect(declarators.namesFunction(declarator)).toBe(expected);
  });
});

describe("CompilationDeclarators.enumeratorsOf", () => {
  it.each([
    ["each enumerator", "enum E { a, b = 2, c };", ["a", "b", "c"]],
    ["none after a trailing comma", "enum E { a, };", ["a"]],
    ["none in an empty body", "enum E { };", []],
  ])("reads %s", (_what, code, expected) => {
    const { tokens, declarators } = reading(code);

    expect(
      declarators
        .enumeratorsOf(at(tokens, "{"))
        .map((name) => tokens.text(name)),
    ).toEqual(expected);
  });
});

describe("CompilationDeclarators.bodyAfter", () => {
  it.each([
    ["a body", "void f(int a) { }", 0],
    ["qualifiers", "void f() const noexcept(true) { }", 0],
    ["a trailing return type", "auto f() -> Pick<int, 3> { }", 0],
    ["a function-try-block", "void f() try { } catch (...) { }", 0],
    [
      "member initializers",
      "Board() : a(1), b{2}, Base<int>(3), ::Other(4) { }",
      1,
    ],
    [
      "a pack's initializers",
      "Board(Args... args) : Base<Args>(args)... { }",
      0,
    ],
  ])("finds the body after %s", (_what, code, brace) => {
    const { tokens, declarators } = reading(code);

    expect(declarators.bodyAfter(at(tokens, "("))).toBe(at(tokens, "{", brace));
  });

  it.each([
    ["a declaration", "void f(int a);"],
    ["a pure member function", "virtual void f() = 0;"],
    ["a declaration among others", "void f(), g();"],
    ["the end of the class", "struct S { void f() }"],
    ["an initializer that is no member's", "Board() : a = 1 { }"],
    ["member initializers no body follows", "Board() : a(1) b"],
    ["a member initializer with no arguments", "Board() : a b"],
    ["nothing", "void f()"],
  ])("finds no body after %s", (_what, code) => {
    const { tokens, declarators } = reading(code);

    expect(declarators.bodyAfter(at(tokens, "("))).toBe(-1);
  });
});

describe("CompilationDeclarators.definitionEnd", () => {
  it("ends a definition after its body", () => {
    const { tokens, declarators } = reading("void f() { } int x;");

    expect(declarators.definitionEnd(at(tokens, "{"))).toBe(at(tokens, "int"));
  });

  it("ends a function-try-block after its handlers", () => {
    const { tokens, declarators } = reading(
      "void f() try { } catch (A) { } catch (...) { } int x;",
    );

    expect(declarators.definitionEnd(at(tokens, "{"))).toBe(at(tokens, "int"));
  });
});
