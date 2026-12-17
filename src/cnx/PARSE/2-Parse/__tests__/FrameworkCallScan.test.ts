import { describe, expect, it } from "vitest";

import CompilationTokens from "../CompilationTokens";
import FrameworkCallScan from "../FrameworkCallScan";
import type TFrameworkFlow from "../types/TFrameworkFlow";

/** The program's functions in these tests */
const NAMES = new Set(["setup", "loop"]);

/**
 * `flow` written out: a call as `callee(arguments)`, a sequence with spaces
 * and `-` for none, an unordered group in braces, a choice in parentheses
 */
function written(flow: TFrameworkFlow): string {
  switch (flow.kind) {
    case "call":
      return `${flow.callee}(${flow.arguments})`;
    case "sequence":
      return flow.parts.length === 0 ? "-" : flow.parts.map(written).join(" ");
    case "unordered":
      return `{${flow.parts.map(written).join(", ")}}`;
    case "choice":
      return `(${flow.parts.map(written).join(" | ")})`;
    case "loop": {
      const test = flow.test === null ? "ever" : written(flow.test);
      return flow.testFirst
        ? `while ${test} [${written(flow.body)}; ${written(flow.step)}]`
        : `do [${written(flow.body)}] while ${test}`;
    }
    case "switch":
      return `switch${flow.matchesNoCase ? "?" : ""} [${written(flow.body)}]`;
    case "goto":
      return `goto ${flow.label}`;
    case "label":
      return `${flow.label}:`;
    default:
      return flow.kind;
  }
}

/** Each caller as `name: flow`, of `code` compiled as C++, or as C when `inC` */
function read(
  code: string,
  inC = false,
): {
  calls: string[];
  unfollowed: readonly string[];
} {
  const result = FrameworkCallScan.of(
    CompilationTokens.of(code, inC ? "unit.c" : "unit.cpp"),
    (name) => NAMES.has(name),
    inC,
  );
  return {
    calls: result.callers.map(
      (caller) => `${caller.name}: ${written(caller.body)}`,
    ),
    unfollowed: result.unfollowed,
  };
}

/** `body` as the body of a function `run` at file scope */
function inRun(body: string): string {
  return `void run(void) { ${body} }`;
}

describe("FrameworkCallScan: the calls it reads", () => {
  it("reads each call a function at file scope makes, in order", () => {
    expect(read(inRun("setup(); loop();"))).toEqual({
      calls: ["run: setup(0) loop(0)"],
      unfollowed: [],
    });
  });

  it("reads a function in a linkage block as at file scope", () => {
    expect(read(`extern "C" { ${inRun("setup();")} }`).calls).toEqual([
      "run: setup(0)",
    ]);
  });

  it("counts the arguments at a call's own level, a call of no program function among them", () => {
    expect(read(inRun("setup(a, f(b, c), {d, e});")).calls).toEqual([
      "run: setup(3)",
    ]);
  });

  it.each([
    ["no parameters", "void setup(void);"],
    ["an empty list, which C++ reads as a function's", "Pin setup();"],
    ["words that only name a type", "void setup(unsigned long, char *);"],
    ["two names in a row", "void setup(uint32_t speed);"],
    ["a qualifier", "void setup(const Pin *pin);"],
  ])("reads a declaration with %s as a function's", (_what, declaration) => {
    expect(read(`${declaration} ${inRun("setup();")}`)).toEqual({
      calls: ["run: setup(0)"],
      unfollowed: [],
    });
  });
});

describe("FrameworkCallScan: the ways through a body", () => {
  it.each([
    ["a braced if", "if (x) { setup(); } loop();", "(setup(0) | -) loop(0)"],
    ["an if", "if (x) setup(); loop();", "(setup(0) | -) loop(0)"],
    [
      "an if and its else",
      "if (x) setup(); else loop();",
      "(setup(0) | loop(0))",
    ],
    [
      "C++'s if with a statement",
      "if (setup(); x) loop();",
      "setup(0) (loop(0) | -)",
    ],
    [
      "a conditional expression",
      "x ? setup() : loop();",
      "(setup(0) | loop(0))",
    ],
    [
      "GNU's conditional with no middle",
      "setup() ?: loop();",
      "setup(0) (loop(0) | -)",
    ],
    ["what follows ||", "setup() || loop();", "setup(0) (loop(0) | -)"],
    ["the operands of +", "setup() + loop();", "{setup(0), loop(0)}"],
    ["an assignment's sides", "a[setup()] = loop();", "{setup(0), loop(0)}"],
    [
      "a call's arguments, then the call",
      "other(setup(), loop());",
      "{setup(0), loop(0)}",
    ],
    ["the argument of a program's call", "setup(loop());", "loop(0) setup(1)"],
    ["a comma, in order", "setup(), loop();", "setup(0) loop(0)"],
    [
      "a declaration's initializers, in order",
      "int a = setup(), b = loop();",
      "setup(0) loop(0)",
    ],
    [
      "a braced initializer's items",
      "int a[] = {setup(), loop()};",
      "{setup(0), loop(0)}",
    ],
    [
      "a local initialized once",
      "static int n = setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    ["a while loop", "while (x) setup();", "while - [setup(0); -]"],
    [
      "a loop that never ends",
      "for (;;) { loop(); }",
      "while ever [loop(0); -]",
    ],
    ["while (1)", "while (1) loop();", "while ever [loop(0); -]"],
    ["a do loop", "do setup(); while (loop());", "do [setup(0)] while loop(0)"],
    [
      "a for loop",
      "for (setup(); x; loop()) {}",
      "setup(0) while - [-; loop(0)]",
    ],
    [
      "a range for",
      "for (auto v : items(setup())) loop();",
      "setup(0) while - [loop(0); -]",
    ],
    [
      "break and continue",
      "for (;;) { if (x) break; if (y) continue; loop(); }",
      "while ever [(break | -) (continue | -) loop(0); -]",
    ],
    [
      "a switch with no default",
      "switch (setup()) { case 1: loop(); break; }",
      "setup(0) switch? [case loop(0) break]",
    ],
    [
      "a switch with a default",
      "switch (x) { case A ? 1 : 2: setup(); default: loop(); }",
      "switch [case setup(0) case loop(0)]",
    ],
    [
      "a return",
      "if (x) return setup(); loop();",
      "(setup(0) end | -) loop(0)",
    ],
    ["a throw", "x ? throw setup() : loop();", "(setup(0) end | loop(0))"],
    [
      "a goto and its label",
      "setup(); goto out; out: loop();",
      "setup(0) goto out out: loop(0)",
    ],
    [
      "sizeof's operand, which may run",
      "n = sizeof(setup()); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "decltype's operand, which never runs",
      "decltype(setup()) n; loop();",
      "loop(0)",
    ],
    [
      "a case value, which is a constant",
      "switch (x) { case setup(): loop(); }",
      "switch? [case loop(0)]",
    ],
    [
      "a local type with no program name",
      "struct P { int a; } p = {setup()};",
      "setup(0)",
    ],
    [
      "a designated initializer",
      "struct P p = {.a = setup(), [1] = loop()};",
      "{setup(0), loop(0)}",
    ],
  ])("reads %s", (_what, body, flow) => {
    expect(read(inRun(body)).calls).toEqual([`run: ${flow}`]);
  });

  it("orders nothing || and , sequence in a unit that overloads one of them", () => {
    const unit = `Flag operator||(Flag a, Flag b); ${inRun("setup() || loop(); setup(), loop();")}`;
    expect(read(unit).calls).toEqual([
      "run: {setup(0), loop(0)} {setup(0), loop(0)}",
    ]);
  });

  it("still sequences || in a unit that overloads only bitwise |", () => {
    const unit = `Flag operator|(Flag a, Flag b); ${inRun("setup() || loop();")}`;
    expect(read(unit).calls).toEqual(["run: setup(0) (loop(0) | -)"]);
  });
});

describe("FrameworkCallScan: what it unfollows", () => {
  it.each([
    ["a value", inRun("hook(setup);")],
    ["a call qualified by a namespace", inRun("Vendor::setup();")],
    ["a namespace's function", "namespace Vendor { void setup(void); }"],
    ["a class's member", "struct Board { void setup(); };"],
    ["a template's body", "template <class T> void run(T) { setup(); }"],
    ["a function the unit defines", "static void setup(void) {}"],
    ["a type", "typedef void (*setup)(void);"],
    ["an initializer", "void (*handler)(void) = setup;"],
    ["an object C++ initializes", "Lamp setup(5);"],
    ["an object a value initializes", "Lamp setup(level);"],
    [
      "an object a cast initializes",
      "Lamp setup(static_cast<unsigned int>(x));",
    ],
    ["an object an operator word initializes", "Lamp setup(x and y);"],
    ["a declaration whose type a name alone gives", "void setup(Pin *pin);"],
    [
      "a function-try-block's body",
      "void run(void) try { setup(); } catch (...) {}",
    ],
    ["an operator's body", "Pin operator+(Pin a, Pin b) { return setup(a); }"],
    ["a name in a return type", "struct setup *run(void) { return 0; }"],
    ["a declaration in a body", inRun("Pin *setup(void);")],
    ["what a body multiplies", inRun("int n = x * setup();")],
    ["what follows &&, which may declare a reference", inRun("x && setup();")],
    ["text whose brackets do not balance", "void run(void) { setup();"],
  ])("unfollows %s", (_what, code) => {
    expect(read(code)).toEqual({ calls: [], unfollowed: ["setup"] });
  });

  it("drops each call of a name the unit unfollows anywhere", () => {
    expect(
      read(`static void setup(void) {} ${inRun("setup(); loop();")}`),
    ).toEqual({ calls: ["run: loop(0)"], unfollowed: ["setup"] });
  });

  it.each([
    ["a computed goto", "setup(); goto *where; loop();"],
    ["a lambda", "setup(); auto f = [] { loop(); };"],
    ["a try block", "try { setup(); } catch (...) { loop(); }"],
    [
      "a function that may return twice",
      "if (setjmp(buffer)) setup(); loop();",
    ],
    ["a statement expression", "int n = ({ setup(); 1; }); loop();"],
    [
      "a local type that names one",
      "struct P { void m() { setup(); } }; loop();",
    ],
    ["assembly that may jump", 'asm goto ("" :::: out); setup(); out: loop();'],
    [
      "an attribute that names one",
      "int n __attribute__((cleanup(setup))); loop();",
    ],
  ])("reads no call in a body with %s, and unfollows each", (_what, body) => {
    expect(read(inRun(body))).toEqual({
      calls: [],
      unfollowed: ["loop", "setup"],
    });
  });

  it.each([
    ["calls", `${"loop(".repeat(1000)}${")".repeat(1000)};`],
    ["parentheses", `loop(${"(".repeat(1000)}1${")".repeat(1000)});`],
    ["blocks", `loop(); ${"{".repeat(1000)}${"}".repeat(1000)}`],
    ["assignments", `${"x = ".repeat(20000)}loop();`],
    ["conditional operators", `${"c ? 1 : ".repeat(20000)}loop();`],
  ])(
    "reads no call in a body whose %s nest past what is read, and unfollows each",
    (_what, body) => {
      expect(read(inRun(`setup(); ${body}`))).toEqual({
        calls: [],
        unfollowed: ["loop", "setup"],
      });
    },
  );

  it("reads a class whose one declaration names many members in time", () => {
    const members = "member, ".repeat(100_000);
    const started = performance.now();
    expect(
      read(`struct S { int ${members}setup; }; ${inRun("setup();")}`)
        .unfollowed,
    ).toEqual(["setup"]);
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it("reads a body with a long chain of else if", () => {
    const chain = `${"if (c) {} else ".repeat(150)}{}`;
    expect(read(inRun(`setup(); ${chain} loop();`))).toEqual({
      calls: ["run: setup(0) loop(0)"],
      unfollowed: [],
    });
  });

  it("reads a body whose calls nest as deep as is read", () => {
    expect(
      read(inRun(`${"loop(".repeat(40)}${")".repeat(40)};`)).calls,
    ).toHaveLength(1);
  });

  it("drops a body's calls of a name a local declares", () => {
    expect(read(inRun("Shadow setup; setup(); loop();"))).toEqual({
      calls: ["run: loop(0)"],
      unfollowed: ["setup"],
    });
  });

  it("drops a body's calls of a name a parameter declares", () => {
    expect(read("void run(Hook setup) { setup(); loop(); }")).toEqual({
      calls: ["run: loop(0)"],
      unfollowed: ["setup"],
    });
  });

  it("neither reads nor unfollows a member", () => {
    expect(read(inRun("board.setup(); board->loop();"))).toEqual({
      calls: [],
      unfollowed: [],
    });
  });
});

describe("FrameworkCallScan: what C keeps apart from a function", () => {
  it.each([
    ["a declaration whose type a name alone gives", "void setup(Pin *pin);"],
    ["a tag in a return type", "struct setup *run(void) { return 0; }"],
    [
      "a tag in a parameter",
      "int run(const char *path, struct setup *buffer);",
    ],
    ["a structure's tag", "struct setup { int mode; };"],
    [
      "a structure's members",
      "struct Board { int setup; void (*loop)(void); unsigned bits : 3; };",
    ],
    ["a union's members", "union Word { int setup[2]; char loop; };"],
  ])("neither reads nor unfollows %s", (_what, code) => {
    expect(read(code, true)).toEqual({ calls: [], unfollowed: [] });
  });

  it.each([
    ["an enumerator", "enum Mode { other, setup = 1 };"],
    ["a type", "typedef int setup;"],
    ["a structure's type", "typedef struct { int mode; } setup;"],
    ["an object", "int (*setup)(void);"],
    ["a function it keeps", "static int setup(int x);"],
    ["a function it defines", "static int setup(int x) { return x; }"],
    [
      "a function an assembler label renames",
      'void setup(void) __asm__("other");',
    ],
  ])(
    "drops the unit's calls of a name it gives %s, and unfollows none",
    (_what, code) => {
      expect(read(`${code} ${inRun("setup(); loop();")}`, true)).toEqual({
        calls: ["run: loop(0)"],
        unfollowed: [],
      });
    },
  );

  it.each([
    ["an initializer", "void (*handler)(void) = setup;"],
    ["a list's initializer", "void (*table[])(void) = { setup };"],
    ["an array's bound", "char text[sizeof setup];"],
    ["an enumerator's value", "enum Mode { other = sizeof setup };"],
  ])("unfollows a name it uses in %s", (_what, code) => {
    expect(read(code, true)).toEqual({ calls: [], unfollowed: ["setup"] });
  });

  it("neither keeps nor unfollows a parameter's name in a declaration", () => {
    expect(
      read(`void hook(int setup); ${inRun("setup(); loop();")}`, true),
    ).toEqual({ calls: ["run: setup(0) loop(0)"], unfollowed: [] });
  });

  it("reads a call of a name a local's tag spells", () => {
    expect(read(inRun("struct setup s; setup();"), true)).toEqual({
      calls: ["run: setup(0)"],
      unfollowed: [],
    });
  });

  it("unfollows a structure's tag in C++, where a class may share a function's name", () => {
    expect(read("struct setup { int mode; };").unfollowed).toEqual(["setup"]);
  });

  it("unfollows a function an assembler label renames in C++ too", () => {
    expect(read('void setup(void) __asm__("other");').unfollowed).toEqual([
      "setup",
    ]);
  });
});

describe("FrameworkCallScan: what C++ keeps apart from a function", () => {
  const calling = inRun("setup();");

  it.each([
    ["a data member a class declares", "struct S { int setup; };"],
    [
      "a data member after an access specifier",
      "class S { public: int setup : 3; };",
    ],
    ["one of several data members", "struct S { int other, setup[4]; };"],
    [
      "a using-declaration of the function at file scope",
      "namespace std { using ::setup; }",
    ],
    [
      "a declaration noexcept proves a function's",
      "void setup(Level *level) noexcept;",
    ],
    [
      "a declaration throw() proves a function's",
      "void setup(Level *level) throw();",
    ],
  ])("neither reads nor unfollows %s", (_what, code) => {
    expect(read(`${code} ${calling}`)).toEqual({
      calls: ["run: setup(0)"],
      unfollowed: [],
    });
  });

  it.each([
    ["a data member's initializer", "struct S { Handler hook = &setup; };"],
    [
      "an argument in a class's body",
      "struct S { static_assert(check(0, setup, 1)); };",
    ],
    ["a template's argument", "struct S { Pick<int, setup, 3> pick; };"],
    ["a member function's body", "struct S { void go() { setup(); } };"],
    ["an anonymous union at file scope", "static union { Handler setup; };"],
    [
      "an anonymous union in a body",
      "void go(void) { union { Handler setup; }; setup(); }",
    ],
    ["a using-declaration of a namespace's function", "using Vendor::setup;"],
    ["a declaration nothing proves a function's", "void setup(Level *level);"],
  ])("unfollows a name in %s", (_what, code) => {
    expect(read(`${code} ${calling}`).unfollowed).toEqual(["setup"]);
  });
});
