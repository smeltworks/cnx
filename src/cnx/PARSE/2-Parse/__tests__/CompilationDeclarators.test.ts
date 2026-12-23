import { describe, expect, it } from "vitest";

import CompilationDeclarators from "../CompilationDeclarators";
import CompilationTokens from "../CompilationTokens";
import placeOf from "./placeOf";

/** `code` read as C++, with its declarators' reader */
function reading(code: string): {
  tokens: CompilationTokens;
  declarators: CompilationDeclarators;
} {
  const tokens = CompilationTokens.of(code, "unit.cpp", false);
  return { tokens, declarators: new CompilationDeclarators(tokens) };
}

/**
 * The declarators of `code`, one class member's declaration to its last
 * token, each as its name, with `()` after one that has parameters
 */
function declared(code: string, ownClass: string | null = null): string[] {
  const { tokens, declarators } = reading(code);
  return declarators
    .memberDeclaratorsOf(0, tokens.length - 1, ownClass)
    .map(
      (declarator) =>
        `${tokens.text(declarator.name)}${declarator.parameters >= 0 ? "()" : ""}`,
    );
}

describe("CompilationDeclarators.memberDeclaratorsOf", () => {
  it.each([
    ["an object", "int setup;", ["setup"]],
    [
      "a pointer to a member of a class the global scope's `::` qualifies, after a keyword's type",
      "int ::Board::*setup;",
      ["setup"],
    ],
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
    [
      "an initializer's call, past the commas between its arguments",
      "int a = pick(1, 2), b;",
      ["a", "b"],
    ],
    [
      "an initializer's braces, past the commas in them",
      "Pair a = {1, 2}, b;",
      ["a", "b"],
    ],
    ["a function", "void setup(int pin);", ["setup()"]],
    [
      "a function past its attribute",
      "void setup [[deprecated]] (int pin);",
      ["setup()"],
    ],
    ["a pointer to a function", "void (*setup)(int pin);", ["setup()"]],
    ["a function's name in parentheses", "void (setup)(int pin);", ["setup()"]],
    [
      "a function's name in parentheses twice",
      "void ((setup))(int pin);",
      ["setup()"],
    ],
    [
      "functions' names in parentheses after the first",
      "void a(int pin), (b)(int pin), ((c))(int pin);",
      ["a()", "b()", "c()"],
    ],
    [
      "a declarator after the comma operator's",
      "Board operator,(Board other), spare;",
      ["operator()", "spare"],
    ],
    [
      "a function template after a requires-clause in parentheses",
      "template <class T> requires (sizeof(T) > 1) void setup(T pin);",
      ["setup()"],
    ],
    [
      "a function template after a requires-clause a concept's name gives",
      "template <class T> requires Small<T> void setup(T pin);",
      ["setup()"],
    ],
    [
      "a function template after a requires-clause whose concept's arguments a comma parts",
      "template <class T> requires Same<T, int> void setup(T pin);",
      ["setup()"],
    ],
    ["a pointer to an array", "int (*setup)[4];", ["setup"]],
    [
      "a pointer to a member of a class the global scope's `::` qualifies, in parentheses",
      "int (::Board::*setup);",
      ["setup"],
    ],
    [
      "a pointer to a member of a template's instance, in parentheses",
      "int (Row<4>::*setup);",
      ["setup"],
    ],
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
    expect(
      declared("explicit(sizeof(int) > 2) Board(int pin);", "Board"),
    ).toEqual(["Board()"]);
    expect(declared("Board [[deprecated]] (int pin);", "Board")).toEqual([
      "Board()",
    ]);
  });

  it("reads a constructor defined outside its class", () => {
    expect(declared("Board::Board(int pin);")).toEqual(["Board()"]);
  });

  it("reads no constructor in its class's name that no parameter list follows", () => {
    expect(declared("friend class Board;", "Board")).toEqual([]);
  });

  it.each([
    ["no type", "setup;"],
    ["a call", "setup(x);"],
    [
      "parentheses around an object's name, which only a function's parameter list after them proves a declarator's",
      "int (setup);",
    ],
    [
      "a static assertion whose condition calls a function",
      'static_assert(setup(1), "pins");',
    ],
    [
      "a static assertion whose condition calls another class's member",
      "static_assert(Gate::setup(1));",
    ],
    ["a C static assertion", '_Static_assert(setup(1), "pins");'],
    ["a keyword alone", "int;"],
    ["a value", "-setup;"],
  ])("finds no declarator in %s", (_what, code) => {
    expect(declared(code)).toEqual([]);
  });

  it.each([
    ["", "Inner(T pin) -> Inner<T>;"],
    [" whose parameter has no name", "Inner(Lamp) -> Inner<Lamp>;"],
    [
      " after a requires-clause a qualified concept's name gives",
      "template <class T> requires std::integral<T> Inner(T pin) -> Inner<T>;",
    ],
  ])(
    "finds none in a member class template's deduction guide%s",
    (_what, code) => {
      expect(declared(code, "Outer")).toEqual([]);
    },
  );

  it("stops at the first item that proves no declarator", () => {
    expect(declared("int a, (b), c;")).toEqual(["a"]);
  });

  it("reads a declarator whose declaration ends at the range's end", () => {
    const { tokens, declarators } = reading("int setup");

    expect(declarators.memberDeclaratorsOf(0, tokens.length, null)).toEqual([
      { name: 1, parameters: -1 },
    ]);
  });
});

describe("CompilationDeclarators.functionDefinedBy", () => {
  /**
   * The function `code`'s definition defines with its last body, from its
   * first token, as its name and the place of its parameter list among the
   * `(` there; null for none
   */
  function defined(
    code: string,
    ownClass: string | null = null,
  ): [string, number] | null {
    const { tokens, declarators } = reading(code);
    const body = placeOf(tokens, "{", code.split("{").length - 2);
    const declarator = declarators.functionDefinedBy(0, body, ownClass);
    if (declarator === null) return null;
    const lists = [...tokens].flatMap((token, index) =>
      token.text === "(" ? [index] : [],
    );
    return [tokens.text(declarator.name), lists.indexOf(declarator.parameters)];
  }

  it.each([
    ["a function's", "void setup(int pin) { }", ["setup", 0]],
    ["a member function's", "void Board::run(int pin) { }", ["run", 0]],
    [
      "a member function's in parentheses with its list",
      "void (Board::run(int pin)) { }",
      ["run", 1],
    ],
    [
      "a member function's name in parentheses",
      "void (Board::run)(int pin) { }",
      ["run", 1],
    ],
    [
      "a member function's name in parentheses twice",
      "void ((Board::run))(int pin) { }",
      ["run", 2],
    ],
    [
      "one in parentheses after its type's name",
      "Board (Board::make)(int pin) { }",
      ["make", 1],
    ],
    [
      "one in parentheses after a type's operand",
      "decltype(0) (Board::count)(int pin) { }",
      ["count", 2],
    ],
    [
      "one in parentheses in a pointer's to a function it returns",
      "int (*(Board::pick)(int pin))(int) { }",
      ["pick", 2],
    ],
    [
      "one returning a pointer to a function",
      "int (*Board::pick(int pin))(int) { }",
      ["pick", 1],
    ],
    [
      "a member function's name in parentheses with a GNU attribute",
      "void (__attribute__((cold)) Board::run)(int pin) { }",
      ["run", 3],
    ],
    [
      "a member function's name in parentheses with an attribute after it",
      "void (Board::run [[gnu::cold]])(int pin) { }",
      ["run", 1],
    ],
    [
      "one after a requires-clause in parentheses",
      "template <class T> requires (sizeof(T) > 1) void Board::run(T pin) { }",
      ["run", 2],
    ],
    [
      "one after a requires-clause whose parentheses call another class's member",
      "template <class T> requires (Traits::check(1)) void Board::run(T pin) { }",
      ["run", 2],
    ],
    [
      "one after a requires-clause a concept's name gives",
      "template <class T> requires Small<T> void Board::run(T pin) { }",
      ["run", 0],
    ],
    [
      "one after a requires-clause a qualified concept's name gives",
      "template <class T> requires std::integral<T> void Board::run(T pin) { }",
      ["run", 0],
    ],
    [
      "one whose type a name gives, after a requires-clause a qualified concept's name gives",
      "template <class T> requires std::integral<T> T Board::run(T pin) { }",
      ["run", 0],
    ],
    [
      "one after a requires-clause a class template's static member gives",
      "template <class T> requires Traits<T>::value void Board::run(T pin) { }",
      ["run", 0],
    ],
    [
      "one after a requires-clause whose concept's arguments a comma parts",
      "template <class T> requires Same<T, int> void Board::run(T pin) { }",
      ["run", 0],
    ],
    [
      "one after constraints `&&` and `||` join",
      "template <class T> requires Small<T> && (sizeof(T) > 1) || (Traits::check(1)) void Board::run(T pin) { }",
      ["run", 4],
    ],
    [
      "one after constraints `and` and `or` join",
      "template <class T> requires (sizeof(T) > 1) and Small<T> or Large<T> void Board::run(T pin) { }",
      ["run", 2],
    ],
    [
      "one after a requires-expression's constraint",
      "template <class T> requires requires (T t) { t.check(); } void Board::run(T pin) { }",
      ["run", 2],
    ],
    [
      "one after a requires-expression's constraint with no parameters",
      "template <class T> requires requires { T::check(); } void Board::run(T pin) { }",
      ["run", 1],
    ],
  ])("reads %s", (_what, code, expected) => {
    expect(defined(code)).toEqual(expected);
  });

  it.each([
    ["", "Board(int pin) { }", ["Board", 0]],
    [
      " after a conditional explicit",
      "explicit(sizeof(int) > 2) Board(int pin) { }",
      ["Board", 2],
    ],
    [
      " after a conditional explicit whose condition calls another class's member",
      "explicit(Gate::open(1)) Board(int pin) { }",
      ["Board", 2],
    ],
  ])("reads a constructor's in its own class%s", (_what, code, expected) => {
    expect(defined(code, "Board")).toEqual(expected);
  });

  it.each([
    [
      "a requires-expression's constraint, whose body gives no type",
      "template <class T> requires requires (T t) { t.check(); } Board(int pin) { }",
    ],
    [
      "a requires-clause a qualified concept's name gives, which gives no type",
      "template <class T> requires std::integral<T> Board(int pin) { }",
    ],
  ])("finds none for a name no type comes before, past %s", (_what, code) => {
    expect(defined(code)).toBeNull();
  });

  it.each([
    ["an object's initializer", "int a{1};"],
    ["a later declarator's initializer", "int a, b{2};"],
    ["parentheses around a name no list follows", "int (pin){4};"],
    ["a pointer to a function", "void (*handler)(int) = [](int pin) { };"],
    [
      "a pointer to a function's braced initializer",
      "void (*handler)(int) {nullptr};",
    ],
    ["the list's default argument", "void setup(Pins pins = {1}, int pin);"],
    ["a class's body", "struct Board { };"],
  ])("finds none for the body of %s", (_what, code) => {
    const { tokens, declarators } = reading(code);

    expect(
      declarators.functionDefinedBy(0, placeOf(tokens, "{"), null),
    ).toBeNull();
  });
});

/**
 * The declarator `method` reads in `code`, one declaration to its last
 * token, as its name and the place of its parameter list among the `(`
 * there, -1 for none; null for no declarator
 */
function declaratorRead(
  code: string,
  method: "functionDeclaredBy" | "firstDeclaratorOf",
): [string, number] | null {
  const { tokens, declarators } = reading(code);
  const declarator = declarators[method](0, tokens.length - 1, null);
  if (declarator === null) return null;
  const lists = [...tokens].flatMap((token, index) =>
    token.text === "(" ? [index] : [],
  );
  return [tokens.text(declarator.name), lists.indexOf(declarator.parameters)];
}

describe("CompilationDeclarators.functionDeclaredBy", () => {
  /** The function `code`, one declaration to its last token, may declare, as `declaratorRead` gives it */
  function declaredFunction(code: string): [string, number] | null {
    return declaratorRead(code, "functionDeclaredBy");
  }

  it.each([
    ["a function's", "void setup(int pin);", ["setup", 0]],
    [
      "a function's name in parentheses",
      "void (setup)(int pin);",
      ["setup", 1],
    ],
    [
      "a function's name in parentheses twice",
      "void ((setup))(int pin);",
      ["setup", 2],
    ],
    [
      "one returning a pointer to a function",
      "int (*pick(int pin))(int);",
      ["pick", 1],
    ],
    [
      "an object's name in parentheses, which the parentheses after them may initialize",
      "Lamp (setup)(level);",
      ["setup", 1],
    ],
  ])("reads %s", (_what, code, expected) => {
    expect(declaredFunction(code)).toEqual(expected);
  });

  it.each([
    ["a pointer to a function", "void (*setup)(int pin);"],
    ["an object", "int setup;"],
    ["an object's name in parentheses", "int (setup);"],
    ["a later declarator's", "int pins, setup(int pin);"],
    ["a static assertion", 'static_assert(setup(1), "pins");'],
  ])("finds none for %s", (_what, code) => {
    expect(declaredFunction(code)).toBeNull();
  });
});

describe("CompilationDeclarators.firstDeclaratorOf", () => {
  it.each([
    ["an object's", "static Hook setup = idle;", ["setup", -1]],
    [
      "an object's name in parentheses",
      "static Hook (setup) = idle;",
      ["setup", -1],
    ],
    [
      "an object's name in parentheses twice",
      "static Hook ((setup));",
      ["setup", -1],
    ],
    ["a pointer's to a function", "void (*setup)(void);", ["setup", 1]],
    ["a function's name in parentheses", "void (setup)(void);", ["setup", 1]],
    ["one past a type's operand", "__typeof__(other) *setup;", ["setup", -1]],
    ["the first of several", "Hook (setup), (other);", ["setup", -1]],
    ["one past a pack's dots", "Args... setup;", ["setup", -1]],
  ])("reads %s", (_what, code, expected) => {
    expect(declaratorRead(code, "firstDeclaratorOf")).toEqual(expected);
  });

  it.each([
    ["a static assertion", '_Static_assert(1, "pins");'],
    ["a tag's declaration", "struct Board;"],
    [
      "an assignment to a member, whose `.` no declarator follows",
      "board.ready = 1;",
    ],
  ])("finds none in %s", (_what, code) => {
    expect(declaratorRead(code, "firstDeclaratorOf")).toBeNull();
  });
});

describe("CompilationDeclarators.declarationOf", () => {
  /**
   * `statement`, read to its last token after `types`, the declarations
   * that give its names their types, as C where `inC`: its tokens, and what
   * `declarationOf` proves of its declarators
   */
  function declarationIn(
    types: string,
    statement: string,
    inC = false,
  ): {
    tokens: CompilationTokens;
    declaration: ReturnType<CompilationDeclarators["declarationOf"]>;
  } {
    const file = inC ? "unit.c" : "unit.cpp";
    const tokens = CompilationTokens.of(`${types} ${statement}`, file, inC);
    const start = CompilationTokens.of(types, file, inC).length;
    const declaration = new CompilationDeclarators(tokens).declarationOf(
      start,
      tokens.length - 1,
    );
    return { tokens, declaration };
  }

  /** The name after each comma between the declarators of `statement`, as `declarationIn` reads it */
  function namesAfterCommas(
    types: string,
    statement: string,
    inC = false,
  ): string[] {
    const { tokens, declaration } = declarationIn(types, statement, inC);
    return (declaration?.commas ?? []).map((comma) => tokens.text(comma + 1));
  }

  /** The name of the first declarator of `statement`, as `declarationIn` reads it; null for none */
  function firstDeclared(types: string, statement: string): string | null {
    const { tokens, declaration } = declarationIn(types, statement);
    return declaration === null ? null : tokens.text(declaration.first.name);
  }

  it.each([
    [
      "past the type `decltype` gives, which a parenthesis ends",
      "void idle(void);",
      "decltype(&idle) setup(&idle);",
    ],
    [
      "past the type `__typeof__` gives, which a parenthesis ends",
      "void idle(void);",
      "__typeof__(&idle) setup(&idle);",
    ],
    [
      "past the body of a class it defines",
      "",
      "struct Hook { Hook(int) {} void operator()() const {} } setup(1);",
    ],
    [
      "past a GNU attribute after its type",
      "struct Hook;",
      "Hook __attribute__((unused)) setup(1);",
    ],
    ["right past its type", "struct Hook;", "Hook setup(1);"],
    ["in parentheses past its type", "struct Hook;", "Hook(setup);"],
  ])("proves the first declarator %s", (_what, types, statement) => {
    expect(firstDeclared(types, statement)).toBe("setup");
  });

  it("proves the first declarator of several, before the first comma", () => {
    expect(firstDeclared("struct Lamp;", "Lamp lamp, setup(level);")).toBe(
      "lamp",
    );
  });

  it.each([
    ["`&`", "ready & setup();"],
    ["`&&`", "ready && setup();"],
  ])(
    "proves no declaration past %s in C, which has no references, so that it operates",
    (_mark, statement) => {
      expect(
        declarationIn("typedef int ready;", statement, true).declaration,
      ).toBeNull();
    },
  );

  it("proves a reference's declarator past `&` in C++", () => {
    expect(firstDeclared("struct Hook;", "Hook &setup = hook;")).toBe("setup");
  });

  it("reads no comma in a declaration with one declarator", () => {
    const { declaration } = declarationIn("struct Lamp;", "Lamp setup(level);");

    expect(declaration?.commas).toEqual([]);
  });

  it.each([
    [
      "several declarators",
      "struct Lamp;",
      "Lamp lamp, setup(level), other;",
      ["setup", "other"],
    ],
    [
      "a type whose template arguments hold a comma",
      "template <int A, int B> struct Pins;",
      "Pins<1, 2> pins, setup(level);",
      ["setup"],
    ],
    [
      "an initializer whose parentheses hold a comma",
      "struct Lamp;",
      "Lamp lamp = pick(1, 2), setup(level);",
      ["setup"],
    ],
    ["several functions", "", "void idle(), setup();", ["setup"]],
    [
      "a pack's declarator past its dots",
      "template <class... Args> void run(Args... args);",
      "Args... args, setup(level);",
      ["setup"],
    ],
    [
      "a first declarator parentheses group, past a type a class's name spells",
      "struct Lamp;",
      "Lamp(lamp), setup(level);",
      ["setup"],
    ],
    [
      "a first declarator parentheses group, past a type the file's scope and a namespace qualify",
      "namespace vendor { struct Lamp; }",
      "::vendor::Lamp(lamp), setup(level);",
      ["setup"],
    ],
    [
      "a first declarator parentheses group, past a type template arguments follow",
      "template <class T> struct Lamp;",
      "Lamp<int>(lamp), setup(level);",
      ["setup"],
    ],
    [
      "a first declarator parentheses group, past a type `typename` names",
      "namespace vendor { struct Lamp; }",
      "typename vendor::Lamp(lamp), setup(level);",
      ["setup"],
    ],
    [
      "a first declarator parentheses group, past `__extension__` and a type",
      "struct Lamp;",
      "__extension__ Lamp(lamp), setup(level);",
      ["setup"],
    ],
    [
      "a first declarator parentheses group, past a fundamental type",
      "",
      "int(lamp), setup(level);",
      ["setup"],
    ],
    [
      "a first declarator parentheses group, past the type `decltype` gives",
      "",
      "decltype(level)(lamp), setup(level);",
      ["setup"],
    ],
    [
      "a first declarator parentheses group, past a type a name the implementation reserves spells",
      "",
      "__int128(lamp), setup(level);",
      ["setup"],
    ],
  ])(
    "reads the commas between the declarators of a declaration with %s",
    (_what, types, statement, expected) => {
      expect(namesAfterCommas(types, statement)).toEqual(expected);
    },
  );

  it("reads the commas between the declarators of a declaration with a first declarator parentheses group, past the type `_BitInt` gives, in C", () => {
    expect(
      namesAfterCommas("", "_BitInt(8)(lamp), setup(void);", true),
    ).toEqual(["setup"]);
  });

  it.each([
    ["an expression", "", "ready = 1, setup(level);"],
    [
      "an expression whose first operand is a member",
      "",
      "board.ready = 1, setup(level);",
    ],
    [
      "an expression whose first operand parentheses group, which no type comes before",
      "",
      "(pin) = 1, setup(level);",
    ],
    [
      "an expression whose first operand a pointer's mark starts",
      "",
      "*pin = 1, setup(level);",
    ],
    [
      "an expression whose first operand calls a function, whose name names no type",
      "void blink(int pin);",
      "blink(pin), setup();",
    ],
    [
      "an expression whose first operand calls a member function a class qualifies",
      "struct Board { static void blink(int pin); };",
      "Board::blink(pin), setup();",
    ],
    [
      "an expression whose first operand calls a member function a class's template arguments qualify",
      "template <class T> struct Board { static void blink(int pin); };",
      "Board<int>::blink(pin), setup();",
    ],
    [
      "an expression whose first operand converts to a type a member follows",
      "struct Lamp;",
      "Lamp(lamp).on(), setup();",
    ],
    [
      "an expression a word an operand follows starts",
      "",
      "sizeof(pin), setup();",
    ],
    [
      "an expression whose first operand a cast to void starts",
      "",
      "(void) setup();",
    ],
  ])("proves no declaration in %s", (_what, types, statement) => {
    expect(declarationIn(types, statement).declaration).toBeNull();
  });
});

describe("CompilationDeclarators.beforeDeclarator", () => {
  it.each([
    ["right before the name", "void setup(int pin);"],
    ["before parentheses around the name", "void (setup)(int pin);"],
    ["before parentheses around them twice", "void ((setup))(int pin);"],
    ["before a GNU attribute", "void __attribute__((cold)) setup(int pin);"],
    ["before an attribute", "void [[gnu::cold]] setup(int pin);"],
    [
      "before an attribute and parentheses around the name",
      "void __attribute__((cold)) (setup)(int pin);",
    ],
    ["before the scopes the name is named in", "void Board::setup(int pin);"],
  ])("finds the token %s", (_what, code) => {
    const { tokens, declarators } = reading(code);

    expect(declarators.beforeDeclarator(placeOf(tokens, "setup"))).toBe(
      placeOf(tokens, "void"),
    );
  });

  it("finds a pointer's mark, which no parentheses around the name hold alone", () => {
    const { tokens, declarators } = reading("void (*setup)(int pin);");

    expect(declarators.beforeDeclarator(placeOf(tokens, "setup"))).toBe(
      placeOf(tokens, "*"),
    );
  });
});

describe("CompilationDeclarators.parametersOf", () => {
  /** The names of the parameters `code`'s first parenthesis lists */
  function parameters(code: string): string[] {
    const { tokens, declarators } = reading(code);
    return declarators
      .parametersOf(placeOf(tokens, "("))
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

describe("CompilationDeclarators.listsVariadicOrTemplateParameters", () => {
  /** Whether the first parameter list in `code` is a variadic function's or a template's */
  function variadicOrTemplate(code: string): boolean {
    const { tokens, declarators } = reading(code);
    return declarators.listsVariadicOrTemplateParameters(placeOf(tokens, "("));
  }

  it.each([
    [
      "a variadic function's with no parameter before its `...`",
      "void f(...);",
    ],
    ["a variadic function's", "void f(int count, ...);"],
    [
      "a variadic function's with no comma before its `...`",
      "void f(int count...);",
    ],
    ["a template's whose parameter's type is `auto`", "void f(auto value);"],
    ["a template's whose pack's type is `auto`", "void f(auto... values);"],
    [
      "a template's whose parameter is a reference to `auto`",
      "void f(const auto &value);",
    ],
    [
      "a template's whose parameter's type a concept constrains",
      "void f(std::integral auto value);",
    ],
  ])("tells %s", (_what, code) => {
    expect(variadicOrTemplate(code)).toBe(true);
  });

  it.each([
    ["no parameter", "void f();"],
    ["`void`", "void f(void);"],
    ["parameters of named types", "void f(int count, char *name);"],
    ["a pointer to a function", "void f(void (*hook)(int));"],
    [
      "a pointer to a variadic function, whose own list the `...` ends",
      "void f(void (*log)(const char *format, ...), int level);",
    ],
  ])("tells no variadic function's or template's list in %s", (_what, code) => {
    expect(variadicOrTemplate(code)).toBe(false);
  });
});

describe("CompilationDeclarators.parameterTypesOf", () => {
  /**
   * The types the first parameter list in `code` declares, where only
   * `count_t` is proven to name no array, and `level_t` only where no
   * qualifier qualifies it
   */
  function typesOf(code: string): string {
    const { tokens, declarators } = reading(code);
    return declarators.parameterTypesOf(
      placeOf(tokens, "("),
      (name, qualified) =>
        name === "count_t" || (name === "level_t" && !qualified),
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
      "a type an assignment in its parentheses spells, without its default argument",
      "void f(decltype(level = 1) pin = level);",
      "decltype ( level = 1 )",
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
      "a value's whose type's name is proven to name no array where it stands alone",
      "void f(const level_t pin);",
      "level_t",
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
      "a name proven to name no array only where it stands alone, after a qualifier",
      "void f(const vendor::level_t pin);",
      "const vendor :: level_t",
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

/** True for the type's name `count_t` alone, the only one these tests prove names no array */
function namesCountType(name: string): boolean {
  return name === "count_t";
}

describe("CompilationDeclarators: the types a typedef gives its names", () => {
  /**
   * Each name the typedef `code`, to its last token, gives a type, with
   * whether that type is proven no array; null where the typedef's
   * declarator is not read here, so that it spells no type
   */
  function typesGiven(code: string): [string, boolean | null][] {
    const { tokens, declarators } = reading(code);
    return declarators
      .typeNamesOf(placeOf(tokens, "typedef") + 1, tokens.length - 1)
      .map(({ name, spelling }) => [
        tokens.text(name),
        spelling === null
          ? null
          : declarators.declaresTypeProvenNoArray(spelling, namesCountType),
      ]);
  }

  it.each([
    ["a fundamental type", "typedef unsigned int Count;", [["Count", true]]],
    [
      "a type by a name proven to name no array",
      "typedef count_t Count;",
      [["Count", true]],
    ],
    [
      "a pointer",
      "typedef unsigned int *CountPointer;",
      [["CountPointer", true]],
    ],
    [
      "a pointer to a type that may be an array",
      "typedef Pins *PinsPointer;",
      [["PinsPointer", true]],
    ],
    [
      "a pointer, its own `const` after its mark",
      "typedef int *const Fixed;",
      [["Fixed", true]],
    ],
    [
      "a pointer to a function, as a callback's typedef is",
      "typedef void (*Notify)(int);",
      [["Notify", true]],
    ],
    ["a pointer to an array", "typedef int (*Row)[4];", [["Row", true]]],
    ["a reference", "typedef int &Alias;", [["Alias", true]]],
    ["a reference to an array", "typedef int (&Pins)[4];", [["Pins", true]]],
    ["a function", "typedef void Handler(int);", [["Handler", true]]],
    [
      "a pointer to a member",
      "typedef int Board::*Member;",
      [["Member", true]],
    ],
    [
      "a pointer to a member function",
      "typedef void (Board::*Method)(int);",
      [["Method", true]],
    ],
    [
      "each declarator the type before the first, which they share",
      "typedef unsigned int Alternate, Count;",
      [
        ["Alternate", true],
        ["Count", true],
      ],
    ],
    [
      "a later declarator the type before the first one's pointer's mark",
      "typedef unsigned int *Pointer, Count;",
      [
        ["Pointer", true],
        ["Count", true],
      ],
    ],
    [
      "a later declarator the type before the first one's class a pointer to a member names",
      "typedef int Board::*Member, Count;",
      [
        ["Member", true],
        ["Count", true],
      ],
    ],
    [
      "a later declarator the type before the first one's class a pointer to a member names after the global scope's `::`",
      "typedef int ::Board::*Member, Count;",
      [
        ["Member", true],
        ["Count", true],
      ],
    ],
    [
      "a later declarator the type before the first one's class a pointer to a member names, a template's instance",
      "typedef int Row<4>::*Member, Count;",
      [
        ["Member", true],
        ["Count", true],
      ],
    ],
    [
      "a pointer, an attribute after its mark",
      "typedef int * [[gnu::aligned(8)]] Pointer;",
      [["Pointer", true]],
    ],
    [
      "a later declarator a pointer, an attribute before its mark",
      "typedef int Count, __attribute__((aligned(8))) *Pointer;",
      [
        ["Count", true],
        ["Pointer", true],
      ],
    ],
    [
      "a type the GNU attribute after its specifiers leaves as it is",
      "typedef unsigned int __attribute__((aligned(4))) Count;",
      [["Count", true]],
    ],
    [
      "a type the attribute after its specifiers leaves as it is",
      "typedef unsigned int [[gnu::aligned(16)]] Count;",
      [["Count", true]],
    ],
    [
      "a type the attribute after its name leaves as it is",
      "typedef unsigned int Count [[gnu::aligned(8)]];",
      [["Count", true]],
    ],
    [
      "a pointer to the type an operand gives",
      "typedef decltype(pins) *Pointer;",
      [["Pointer", true]],
    ],
    [
      "a type a class's body gives, though a mark is in it",
      "typedef struct { int *pin; } Board;",
      [["Board", true]],
    ],
    [
      "a later declarator the type a class's body gives",
      "typedef struct { int pin; } Board, *BoardPointer;",
      [
        ["Board", true],
        ["BoardPointer", true],
      ],
    ],
    [
      "no type by a name nothing proves names no array",
      "typedef Pins Row;",
      [["Row", false]],
    ],
    ["no array", "typedef unsigned int Pins[4];", [["Pins", false]]],
    [
      "no array of pointers",
      "typedef int *Pointers[4];",
      [["Pointers", false]],
    ],
    [
      "no array of pointers to functions",
      "typedef void (*Ticks[4])(int);",
      [["Ticks", false]],
    ],
    [
      "no array whose bound comes after an attribute",
      "typedef unsigned int Pins [[gnu::aligned(16)]] [4];",
      [["Pins", false]],
    ],
    [
      "no later declarator's array",
      "typedef unsigned int Count, Pins[4];",
      [
        ["Count", true],
        ["Pins", false],
      ],
    ],
    [
      "no type a declarator spells with a word not read here",
      "typedef int * _Nonnull Pointer;",
      [["Pointer", false]],
    ],
    [
      "no type to a name in parentheses with no mark, a declarator not read here",
      "typedef unsigned int (Pins)[4];",
      [["Pins", null]],
    ],
    [
      "no type to the name its type is spelled by, before a declarator not read here",
      "typedef Base (Alias);",
      [["Alias", null]],
    ],
    [
      "no type to the name its type is spelled by, past its key and the scopes it is named in",
      "typedef const struct shop::Base (Alias);",
      [["Alias", null]],
    ],
    [
      "no type to the name its type is spelled by, past the global scope's ::",
      "typedef ::Base (Alias);",
      [["Alias", null]],
    ],
    [
      "no type to each name of a declaration whose type no name spells first",
      "typedef enum : unsigned char { IDLE } Pins[4];",
      [
        ["IDLE", null],
        ["Pins", null],
      ],
    ],
    [
      "no type to any name after a declarator not read here",
      "typedef unsigned int Count, (Pins)[SIZE];",
      [
        ["Count", true],
        ["Pins", null],
        ["SIZE", null],
      ],
    ],
  ])("gives %s: %s", (_what, code, expected) => {
    expect(typesGiven(code)).toEqual(expected);
  });
});

describe("CompilationDeclarators.declaresTypeProvenNoArray", () => {
  /**
   * Whether the typedef `code` proves the type it gives `Pins` no array,
   * where its declarator, from its first `(` to its last token, has
   * parentheses that hold the name alone, as no declarator the reader
   * finds has, but a spelling may
   */
  function provesNoArray(code: string): boolean {
    const { tokens, declarators } = reading(code);
    const open = placeOf(tokens, "(");
    return declarators.declaresTypeProvenNoArray(
      {
        from: placeOf(tokens, "typedef") + 1,
        to: open,
        declarator: {
          from: open,
          to: tokens.length - 1,
          name: placeOf(tokens, "Pins"),
        },
      },
      namesCountType,
    );
  }

  it.each([
    [
      "no array, past parentheses that hold the name alone",
      "typedef unsigned int (Pins)[4];",
      false,
    ],
    [
      "a function, past parentheses that hold the name alone",
      "typedef void (Pins)(int);",
      true,
    ],
    [
      "the type of the specifiers, where parentheses hold the name alone",
      "typedef unsigned int (Pins);",
      true,
    ],
  ])("proves %s: %s", (_what, code, expected) => {
    expect(provesNoArray(code)).toBe(expected);
  });
});

describe("CompilationDeclarators: the type an alias declaration gives its name", () => {
  /** Whether the type the alias declaration `code`, to its last token, gives its name is proven no array */
  function provesNoArray(code: string): boolean {
    const { tokens, declarators } = reading(code);
    const spelling = declarators.typeIdSpelling(
      placeOf(tokens, "=") + 1,
      tokens.length - 1,
    );
    return declarators.declaresTypeProvenNoArray(spelling, namesCountType);
  }

  it.each([
    ["a fundamental type", "using Count = unsigned int;"],
    [
      "a type by a name proven to name no array",
      "using Count = vendor::count_t;",
    ],
    ["a pointer", "using CountPointer = unsigned int *;"],
    ["a pointer to a function", "using Notify = void (*)(int);"],
    ["a pointer to an array", "using Row = int (*)[4];"],
    ["a reference", "using Alias = int &;"],
    ["a reference to an array", "using Pins = int (&)[4];"],
    ["a function", "using Handler = void(int);"],
    ["a function with no parameters", "using Handler = void();"],
    ["a pointer to a member", "using Member = int Board::*;"],
    ["a pointer to a member function", "using Method = void (Board::*)(int);"],
    [
      "a pointer to a member function of a template's instance",
      "using Method = void (Row<4>::*)(int);",
    ],
    [
      "a function whose parameter has an attribute",
      "using Handler = void([[maybe_unused]] int);",
    ],
    [
      "a pointer to a member of a class the global scope's `::` qualifies",
      "using Member = int (::Board::*);",
    ],
    [
      "a function whose parameter's type a qualifier qualifies",
      "using Handler = void(Board::Pin);",
    ],
    [
      "a function whose parameter's type the global scope's `::` qualifies",
      "using Handler = void(::Board);",
    ],
    [
      "a function whose parameter's type a template's instance qualifies",
      "using Handler = void(Row<4>::Pin);",
    ],
  ])("proves %s no array: %s", (_what, code) => {
    expect(provesNoArray(code)).toBe(true);
  });

  it.each([
    ["by a name nothing proves names no array", "using Row = Pins;"],
    ["an array", "using Pins = unsigned int[4];"],
    ["an array of pointers", "using Pointers = int *[4];"],
    ["an array in parentheses", "using Pins = int ([4]);"],
    ["an array of pointers to members", "using Members = int (Board::*[4]);"],
    [
      "an array of pointers to members of a class the global scope's `::` qualifies",
      "using Members = int (::Board::*[4]);",
    ],
    [
      "an array of pointers to members of a template's instance",
      "using Members = int (Row<4>::*[4]);",
    ],
    [
      "an array of pointers to member functions of a template's instance",
      "using Methods = void (Row<4>::*[4])(int);",
    ],
    ["a type's operand", "using Pins = decltype(wired);"],
    ["a template's instance", "using Pins = Row<int, 4>;"],
    [
      "a type a declarator spells with a word not read here",
      "using Pointer = int * _Nonnull;",
    ],
  ])("proves no type %s no array: %s", (_what, code) => {
    expect(provesNoArray(code)).toBe(false);
  });
});

describe("CompilationDeclarators.templateParametersOf", () => {
  it("reads each parameter's name, but none for an item that names none", () => {
    const { tokens, declarators } = reading(
      "template <class T, typename U = int, int N, template <class> class TT, class... Ts, class = void, class V = Pick<T, N>> struct S;",
    );

    expect(
      declarators
        .templateParametersOf(placeOf(tokens, "<"))
        .map((name) => tokens.text(name)),
    ).toEqual(["T", "U", "N", "TT", "Ts", "V"]);
  });

  it("reads none in an unnamed pack, whose last name is its type", () => {
    const { tokens, declarators } = reading(
      "template <class T, T...> struct Sequence;",
    );

    expect(
      declarators
        .templateParametersOf(placeOf(tokens, "<"))
        .map((name) => tokens.text(name)),
    ).toEqual(["T"]);
  });

  it("reads a parameter's name before its default argument, past an assignment in its type's parentheses", () => {
    const { tokens, declarators } = reading(
      "template <decltype(level = 1) N = level> struct S;",
    );

    expect(
      declarators
        .templateParametersOf(placeOf(tokens, "<"))
        .map((name) => tokens.text(name)),
    ).toEqual(["N"]);
  });

  it("reads none in an explicit specialization's empty list", () => {
    const { tokens, declarators } = reading("template <> struct S<int>;");

    expect(declarators.templateParametersOf(placeOf(tokens, "<"))).toEqual([]);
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
    ["past parentheses around the name", "(setup)(int pin);", 1],
    ["past parentheses around them twice", "((setup))(int pin);", 2],
    [
      "past parentheses around the scopes it is named in",
      "(Rack::Board::setup)(int pin);",
      1,
    ],
    [
      "past parentheses around a scope's template arguments",
      "(Row<4>::setup)(int pin);",
      1,
    ],
    ["past parentheses around the global scope's ::", "(::setup)(int pin);", 1],
    [
      "past parentheses around a scope after the global scope's ::",
      "(::Board::setup)(int pin);",
      1,
    ],
    [
      "past parentheses around a GNU attribute and the name",
      "(__attribute__((cold)) setup)(int pin);",
      3,
    ],
    [
      "past parentheses around GNU attributes in a row and the name",
      "(__attribute__((cold)) __attribute__((used)) setup)(int pin);",
      5,
    ],
    [
      "past parentheses around the name and an attribute after it",
      "(setup [[gnu::cold]])(int pin);",
      1,
    ],
    [
      "past parentheses around a GNU attribute and the name in parentheses",
      "(__attribute__((cold)) (setup))(int pin);",
      4,
    ],
  ])("finds the list %s", (_what, code, parenthesis) => {
    const { tokens, declarators } = reading(code);

    expect(declarators.parameterListAfter(placeOf(tokens, "setup"))).toBe(
      placeOf(tokens, "(", parenthesis),
    );
  });

  it.each([
    ["an array's bound", "setup[4];"],
    ["an initializer", "setup = 1;"],
    ["an attribute before no list", "setup [[maybe_unused]];"],
    ["parentheses around a pointer's mark too", "(*setup)(int pin);"],
    [
      "parentheses around a pointer's mark and the name in parentheses",
      "(*(setup))(int pin);",
    ],
    ["parentheses around more than the name", "(setup + 1)(pin);"],
    ["parentheses after the name only", "setup)(pin);"],
    ["parentheses around an alignment too", "(alignas(8) setup)(int pin);"],
  ])("finds none before %s", (_what, code) => {
    const { tokens, declarators } = reading(code);

    expect(declarators.parameterListAfter(placeOf(tokens, "setup"))).toBe(-1);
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
    const [declarator] = declarators.memberDeclaratorsOf(
      0,
      tokens.length - 1,
      null,
    );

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
        .enumeratorsOf(placeOf(tokens, "{"))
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

    expect(declarators.bodyAfter(placeOf(tokens, "("))).toBe(
      placeOf(tokens, "{", brace),
    );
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

    expect(declarators.bodyAfter(placeOf(tokens, "("))).toBe(-1);
  });
});

describe("CompilationDeclarators.definitionEnd", () => {
  it("ends a definition after its body", () => {
    const { tokens, declarators } = reading("void f() { } int x;");

    expect(declarators.definitionEnd(placeOf(tokens, "{"))).toBe(
      placeOf(tokens, "int"),
    );
  });

  it("ends a function-try-block after its handlers", () => {
    const { tokens, declarators } = reading(
      "void f() try { } catch (A) { } catch (...) { } int x;",
    );

    expect(declarators.definitionEnd(placeOf(tokens, "{"))).toBe(
      placeOf(tokens, "int"),
    );
  });
});
