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
    ["initializers that compare", "int a = b < c, d = e > f;", ["a", "d"]],
    ["a braced initializer", "Board a{1, 2}, b;", ["a", "b"]],
    ["a function", "void setup(int pin);", ["setup()"]],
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
  ])("reads %s", (_what, code, expected) => {
    expect(declared(code)).toEqual(expected);
  });

  it("reads a constructor its class names", () => {
    expect(declared("Board(int pin);", "Board")).toEqual(["Board()"]);
    expect(declared("explicit Board(int pin);", "Board")).toEqual(["Board()"]);
  });

  it("reads a constructor defined outside its class", () => {
    expect(declared("Board::Board(int pin);")).toEqual(["Board()"]);
  });

  it.each([
    ["no type", "setup;"],
    ["a call", "setup(x);"],
    ["parentheses that group no declarator", "int (setup);"],
    ["an operator", "bool operator<(Board a, Board b);"],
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
