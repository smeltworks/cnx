import { describe, expect, it } from "vitest";

import CompilationTokens from "../CompilationTokens";
import FrameworkCallScan from "../FrameworkCallScan";
import WalkCount from "../../../utils/__testUtils__/WalkCount";
import type IFrameworkCalls from "../types/IFrameworkCalls";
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

/** What `tokens` call of the program's functions */
function scanTokens(tokens: CompilationTokens): IFrameworkCalls {
  return FrameworkCallScan.of(tokens, (name) => NAMES.has(name));
}

/** The tokens of `code`, compiled as C++, or as C when `inC` */
function tokensOf(code: string, inC = false): CompilationTokens {
  return CompilationTokens.of(code, inC ? "unit.c" : "unit.cpp", inC);
}

/** What `code`, compiled as C++, or as C when `inC`, calls of the program's functions */
function scan(code: string, inC = false): IFrameworkCalls {
  return scanTokens(tokensOf(code, inC));
}

/** Each caller of `found` as `name: flow`, and the names it unfollows */
function listed(found: IFrameworkCalls): {
  calls: string[];
  unfollowed: readonly string[];
} {
  return {
    calls: found.callers.map(
      (caller) => `${caller.name}: ${written(caller.body)}`,
    ),
    unfollowed: found.unfollowed.map((use) => use.name),
  };
}

/** Each caller as `name: flow`, of `code` compiled as C++, or as C when `inC`, and the names it unfollows */
function read(code: string, inC = false): ReturnType<typeof listed> {
  return listed(scan(code, inC));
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

  it.each([
    ["a value an operator multiplies", "int n = x * setup();", "setup(0)"],
    [
      "a value a return gives",
      "return ready && setup();",
      "(setup(0) | -) end",
    ],
    ["a word an operand follows", "return *setup();", "setup(0) end"],
    [
      "a value in a condition",
      "if (ready && setup()) loop();",
      "(setup(0) | -) (loop(0) | -)",
    ],
  ])("reads a call after an operation's mark after %s", (_what, body, flow) => {
    expect(read(inRun(body))).toEqual({
      calls: [`run: ${flow}`],
      unfollowed: [],
    });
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
    ["its name in parentheses", "void (setup)(void);"],
    ["its name in parentheses twice", "void ((setup))(void);"],
    [
      "a linkage, and its name in parentheses",
      'extern "C" void (setup)(void);',
    ],
  ])("reads a declaration with %s as a function's", (_what, declaration) => {
    expect(read(`${declaration} ${inRun("setup();")}`)).toEqual({
      calls: ["run: setup(0)"],
      unfollowed: [],
    });
  });
});

describe("FrameworkCallScan: the functions it finds defined", () => {
  it("lists each of the program's names the unit defines a function by, in order", () => {
    expect(scan("void setup(void) {} void loop(void) {}").defined).toEqual([
      "loop",
      "setup",
    ]);
  });

  it("finds a function defined by its name in parentheses", () => {
    expect(scan("void (setup)(void) {}").defined).toEqual(["setup"]);
  });
});

describe("FrameworkCallScan: the definitions whose bodies it reads", () => {
  it.each([
    [
      "its name in parentheses",
      "void (run)(void) { setup(); }",
      "run: setup(0)",
    ],
    [
      "a pointer to a function it returns",
      "void (*pick(void))(int) { setup(); return 0; }",
      "pick: setup(0) end",
    ],
    [
      "a linkage its head names",
      'extern "C" void run(void) { setup(); }',
      "run: setup(0)",
    ],
  ])("reads a function's definition by %s", (_what, code, call) => {
    expect(read(code)).toEqual({ calls: [call], unfollowed: [] });
  });

  it.each([
    [
      "its declarator in parentheses",
      "struct Board { void setup(); void run(); }; void (Board::run)() { setup(); loop(); }",
      ["loop"],
    ],
    [
      "its declarator in parentheses after the type it returns, its own class",
      "struct Board { void setup(); Board make(); }; Board (Board::make)() { setup(); loop(); return {}; }",
      ["loop"],
    ],
    [
      "a typedef's name, which names its class",
      "struct Board { void setup(); void run(); }; typedef Board Kit; void (Kit::run(void)) { setup(); loop(); }",
      ["loop", "setup"],
    ],
    [
      "a destructor's",
      "struct Board { ~Board(); void setup(); }; Board::~Board() { setup(); loop(); }",
      ["loop"],
    ],
  ])(
    "reads no member's definition by %s, and unfollows its calls",
    (_what, code, unfollowed) => {
      expect(read(code)).toEqual({ calls: [], unfollowed });
    },
  );
});

describe("FrameworkCallScan: why a call is not credited", () => {
  /** Each caller's calls that are not credited, as `callee: why in file` */
  const uncreditedIn = (code: string, inC = false) =>
    scan(code, inC).callers.map((caller) =>
      caller.uncredited.map(
        (call) =>
          `${call.callee}(${call.arguments}): ${call.why} in ${call.file}`,
      ),
    );

  it("says its body uses the name in a way cnx does not follow", () => {
    expect(uncreditedIn(inRun("hook(setup); setup(); loop();"))).toEqual([
      ["setup(0): unfollowed in unit.cpp"],
    ]);
  });

  it("says which header the compilation uses the name in, the first to", () => {
    const unit = [
      '# 1 "board.hpp"',
      "void attach(void (*)(void) = setup);",
      '# 1 "pins.hpp"',
      "void (*handler)(void) = setup;",
      '# 1 "main.cpp"',
      inRun("setup(1); loop();"),
    ].join("\n");

    expect(uncreditedIn(unit)).toEqual([["setup(1): unfollowed in board.hpp"]]);
    expect(scan(unit).unfollowed).toEqual([
      { name: "setup", file: "board.hpp" },
    ]);
  });

  it("says the compilation declares one of its own by the name, in C", () => {
    expect(
      uncreditedIn(
        `static void setup(void) {} ${inRun("setup(); loop();")}`,
        true,
      ),
    ).toEqual([["setup(0): own in unit.c"]]);
  });

  it("says the call reaches a parameter or local by the name", () => {
    expect(
      uncreditedIn(
        "void run(void (*setup)(int)) { setup(2); { int loop = 0; } loop(); }",
      ),
    ).toEqual([["setup(1): local in unit.cpp"]]);
  });

  it("says the name is unfollowed in the head, before the body's own reasons", () => {
    expect(
      uncreditedIn("auto run(void) -> decltype(setup()) { setup(); loop(); }"),
    ).toEqual([["setup(0): unfollowed in unit.cpp"]]);
  });
});

describe("FrameworkCallScan: the ways through a body", () => {
  it.each([
    ["an empty statement", "; setup();", "setup(0)"],
    ["a braced if", "if (x) { setup(); } loop();", "(setup(0) | -) loop(0)"],
    [
      "C++'s if constexpr",
      "if constexpr (x) setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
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
      "a compound assignment's sides",
      "a[setup()] += loop();",
      "{setup(0), loop(0)}",
    ],
    [
      "the operands of a comparison, whose = assigns nothing",
      "n = setup() == loop();",
      "{setup(0), loop(0)}",
    ],
    [
      "a call's arguments, then the call",
      "other(setup(), loop());",
      "{setup(0), loop(0)}",
    ],
    [
      "a call's arguments after a template's arguments",
      "pick<int>(setup(), loop());",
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
      "a do loop that never ends",
      "do setup(); while (1);",
      "do [setup(0)] while ever",
    ],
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
      "a range for with a statement first",
      "for (setup(); auto v : items) loop();",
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
    ["a throw with no operand", "if (x) throw; loop();", "(end | -) loop(0)"],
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
      "sizeof's operand after an operator, which may run",
      "n = sizeof -setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a bracket in sizeof's operand after an operator, which may run",
      "n = sizeof *(pins + setup()); loop();",
      "(setup(0) | -) loop(0)",
    ],
    ["sizeof's literal operand", "n = sizeof 1; loop();", "loop(0)"],
    [
      "a member's call in sizeof's operand, which may run",
      "n = sizeof pin.read(setup()); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call that goes on with sizeof's operand in parentheses, which may run",
      "n = sizeof (read)(setup()); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a member's call that goes on with sizeof's operand in parentheses, which may run",
      "n = sizeof (pin).read(setup()); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a comparison after sizeof's operand in parentheses",
      "if (sizeof(pins) < n) setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a comparison after a pack's size, as an abbreviated function template's body has it",
      "if (sizeof...(pins) < 2) setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a comparison after a pack's size, before a `>`",
      "if (sizeof...(pins) < n && count > 1) setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a comparison after sizeof's operand with no parentheses, whose `<` no `>` follows",
      "if (sizeof pins < n) setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a comparison for less or equal after sizeof's operand with no parentheses",
      "if (sizeof pins <= n) setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a shift after sizeof's operand with no parentheses",
      "n = sizeof pins << setup(); loop();",
      "setup(0) loop(0)",
    ],
    [
      "a shift after sizeof's operand with no parentheses, before a `>`",
      "if (sizeof pins << 2 > n) setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a comparison for less or equal after sizeof's operand, before a `>`",
      "if (sizeof pins <= n && count > 1) setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a comparison after sizeof's operand, before a `>` in a later statement",
      "n = sizeof pins < m; ok = count > 1; setup(); loop();",
      "setup(0) loop(0)",
    ],
    [
      "a comparison after sizeof's operand, before a `>` past the parentheses around it",
      "if ((sizeof pins < m) || count > 1) setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a comparison after sizeof's operand, before a `>` in parentheses",
      "if (sizeof pins < (count > 1)) setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a comparison after sizeof's operand, before a `>` only a number follows, which closes no template's arguments",
      "if (sizeof pins < n && count > 1) setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a comparison after sizeof's operand, before a `>` only a name follows",
      "if (sizeof pins < n && count > limit) setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a comparison after sizeof's operand, before a `>` only a `!` that spells no `!=` follows",
      "if (sizeof pins < n && count > !ready) setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call of an operator function a member's name gives in sizeof's operand, which may run",
      "n = sizeof board.operator<=((setup(), 0)); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call of an operator function a pointer's member gives in sizeof's operand, which may run",
      "n = sizeof board->operator<<((setup(), 0)); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call of an operator function in sizeof's operand, which may run",
      "n = sizeof operator+((setup(), 0)); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call of the operator function for a pointer to a member in sizeof's operand, which may run",
      "n = sizeof board.operator->*((setup(), 0)); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call of an operator function template a member's name gives, past its template's arguments, in sizeof's operand, which may run",
      "n = sizeof board.operator()<1>((setup(), 0)); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call past the group an operator function's name ends, its own call following none",
      "pick(&Board::operator<)(setup()); loop();",
      "setup(0) loop(0)",
    ],
    [
      "a call past an operator function's name no call follows",
      "sort(pins, &Board::operator<); setup(); loop();",
      "setup(0) loop(0)",
    ],
    [
      "a call in the arguments of an operator function template's call, whose template's arguments hold a `||` that orders nothing here",
      "board.operator()<true || false>(setup()); loop();",
      "setup(0) loop(0)",
    ],
    [
      "a call in the operand of `||` after an operator function's address, its name followed by no call",
      "ready = &Board::operator+ || (setup(), false); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call in the operand of `||` after an operator function's address, its symbol `|` and `||` spelled by the tokens",
      "ready = &Board::operator| || (setup(), false); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call in an operand of the conditional operator after an operator function's address",
      "ready = &Board::operator+ ? (setup(), true) : false; loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call in an operand of a comparison with an operator function's address, whose name ends at its own `&&`",
      "ready = &Flag::operator&& == (setup(), p); loop();",
      "setup(0) loop(0)",
    ],
    [
      "a call in an operand of a comparison with an operator function's address, whose symbol `||` the tokens may spell as `|` and `|`",
      "ready = &Flag::operator|| == (setup(), p); loop();",
      "setup(0) loop(0)",
    ],
    [
      "a call in the operand of `&&` after an operator function's address, whose name ends at its own `&&`",
      "ready = &Flag::operator&& && (setup(), true); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call in an operand of the conditional operator after an operator function's address, whose name ends at its own `&&`",
      "ready = &Flag::operator&& ? (setup(), true) : false; loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call in an operand of a comparison with an operator function's address, whose symbol `==` its two touching tokens spell, before `&&`",
      "ready = (setup(), guard) == &Flag::operator== && loop();",
      "setup(0) (loop(0) | -)",
    ],
    [
      "a call in the operand of `&&` after an allocation function's address, whose name ends at its word",
      "ready = alloc == &Pool::operator new && !setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call in the operand of `&&` after the address of an array's deallocation function, whose name ends at its `[]`",
      "ready = alloc == &Pool::operator delete[] && !setup(); loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "a call in an operand of a comparison with an operator function's address, whose symbol an alternative spelling spells as a token of its own",
      "ready = &Flag::operator bitor== (setup(), p); loop();",
      "setup(0) loop(0)",
    ],
    [
      "a call in the arguments of an explicit call of an operator function, whose symbol makes no operation",
      "ready = board.operator||(setup(), false); loop();",
      "setup(0) loop(0)",
    ],
    [
      "a call in the arguments of the call of the operator function the longest symbol names, before a comparison",
      "if (board.operator<<(setup()) > (limit)) loop();",
      "setup(0) (loop(0) | -)",
    ],
    [
      "typeof's operand, which may run",
      "__typeof__(setup()) n; loop();",
      "(setup(0) | -) loop(0)",
    ],
    [
      "noexcept with no operand",
      "void (*handler)(void) noexcept = 0; loop();",
      "loop(0)",
    ],
    [
      "inline assembly, which calls nothing",
      '__asm__ volatile ("nop"); setup();',
      "setup(0)",
    ],
    [
      "an attribute that names none",
      "int n __attribute__((unused)) = 0; loop();",
      "loop(0)",
    ],
    [
      "an attribute word no parentheses follow",
      "int n __attribute__; loop();",
      "loop(0)",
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

  it.each(["||", "&&", ","])(
    "orders nothing ||, && and , sequence in a unit that overloads %s, and runs the right operand of || and && only maybe, as the built-in operators do",
    (operator) => {
      const unit = `Flag operator${operator}(Flag a, Flag b); ${inRun("x = setup() || loop(); x = setup() && loop(); setup(), loop();")}`;
      expect(read(unit).calls).toEqual([
        "run: {setup(0), (loop(0) | -)} {setup(0), (loop(0) | -)} {setup(0), loop(0)}",
      ]);
    },
  );

  it.each([
    [
      "a case value whose structure's body holds a bit-field's colon",
      "switch (x) { case sizeof(struct { int a : 4; }): setup(); } loop();",
      { calls: ["run: switch? [case setup(0)] loop(0)"], unfollowed: [] },
    ],
    [
      "a for's declaration whose structure's body holds semicolons",
      "for (int n = sizeof(struct { int a; int b; }); n > 0; n--) setup(); loop();",
      { calls: ["run: while - [setup(0); -] loop(0)"], unfollowed: [] },
    ],
    [
      "no call past a compound literal that goes on with sizeof's operand, and unfollows each",
      "n = sizeof (struct Pin){setup()}; loop();",
      { calls: [], unfollowed: ["loop", "setup"] },
    ],
    [
      "a comparison after sizeof's operand with no parentheses",
      "if (sizeof pins < n) setup(); loop();",
      { calls: ["run: (setup(0) | -) loop(0)"], unfollowed: [] },
    ],
    [
      "a comparison after sizeof's operand with no parentheses, before a `>`, since C has no templates",
      "if (sizeof pins < n && count > 1) setup(); loop();",
      { calls: ["run: (setup(0) | -) loop(0)"], unfollowed: [] },
    ],
    [
      "a call after `operator`, a name sizeof's operand ends at, since C has no operator functions",
      "n = sizeof operator < (setup(), 1); loop();",
      { calls: ["run: setup(0) loop(0)"], unfollowed: [] },
    ],
  ])("reads, in C, %s", (_what, body, expected) => {
    expect(read(inRun(body), true)).toEqual(expected);
  });

  it.each(["sizeof", "alignof", "_Alignof", "__alignof__", "__alignof"])(
    "reads a subscript that goes on with %s's operand in parentheses as part of the operand, which may run",
    (word) => {
      expect(read(inRun(`n = ${word} (pins)[setup()]; loop();`)).calls).toEqual(
        ["run: (setup(0) | -) loop(0)"],
      );
    },
  );

  it.each([
    "typeof",
    "__typeof__",
    "__typeof",
    "typeof_unqual",
    "__typeof_unqual__",
  ])(
    "reads, in C, a variable length array's bound in the declarator after %s's operand, which runs",
    (word) => {
      expect(
        read(inRun(`${word}(int) (copy)[setup()]; loop();`), true),
      ).toEqual({ calls: ["run: setup(0) loop(0)"], unfollowed: [] });
    },
  );

  it("still sequences || in a unit that overloads only bitwise |", () => {
    const unit = `Flag operator|(Flag a, Flag b); ${inRun("setup() || loop();")}`;
    expect(read(unit).calls).toEqual(["run: setup(0) (loop(0) | -)"]);
  });
});

describe("FrameworkCallScan: what it unfollows", () => {
  it.each([
    ["a value", inRun("hook(setup);")],
    ["a value `return` gives", "Hook run(void) { return setup; }"],
    ["a value `throw` gives", inRun("throw setup;")],
    ["a call qualified by a namespace", inRun("Vendor::setup();")],
    ["a call a template's class qualifies", inRun("Box<int>::setup();")],
    ["a namespace's function", "namespace Vendor { void setup(void); }"],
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
    [
      "an object whose name parentheses group, which a value initializes",
      "Lamp (setup)(level);",
    ],
    [
      "a pointer to a function whose name parentheses group with its mark",
      "void (*setup)(void);",
    ],
    ["a declaration whose type a name alone gives", "Lamp setup(Pin *pin);"],
    [
      "a declaration whose type is a pointer, which an object may have",
      "void *setup(Pin *pin);",
    ],
    [
      "a function-try-block's body",
      "void run(void) try { setup(); } catch (...) {}",
    ],
    ["an operator's body", "Pin operator+(Pin a, Pin b) { return setup(a); }"],
    ["a name in a return type", "struct setup *run(void) { return 0; }"],
    ["a declaration in a body", `struct Pin; ${inRun("Pin *setup(void);")}`],
    [
      "a statement's name after a mark, which may declare a function that returns a pointer",
      `typedef int x; ${inRun("x * setup();")}`,
    ],
    [
      "a declaration in a body past its attribute",
      inRun("void setup [[deprecated]] ();"),
    ],
    [
      "what follows &&, which may declare a reference",
      `typedef int x; ${inRun("x && setup();")}`,
    ],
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
    [
      "a head uses after its declarator",
      "auto run() -> decltype(setup()) { loop(); }",
      false,
    ],
    [
      "a head in C uses after its declarator, in a parameter's bound",
      "int setup(void); void run(int pins[setup()]) { loop(); }",
      true,
    ],
    [
      "a body uses as a value",
      "void (*hook)(void); void run(void) { hook = setup; loop(); }",
      false,
    ],
  ])(
    "drops every function's calls of a name %s, as of any name the compilation unfollows",
    (_what, code, inC) => {
      expect(read(`${code} void go(void) { setup(); loop(); }`, inC)).toEqual({
        calls: ["run: loop(0)", "go: loop(0)"],
        unfollowed: ["setup"],
      });
    },
  );

  it("drops every function's calls of a name a body that is not read uses, which may use it as a value", () => {
    expect(
      read(
        "void run(void) { try { hook = setup; } catch (...) {} } void go(void) { setup(); loop(); }",
      ),
    ).toEqual({ calls: ["go: loop(0)"], unfollowed: ["setup"] });
  });

  it("unfollows no overload of a name no program function has", () => {
    expect(
      read(`void other(int); void other(long); ${inRun("setup();")}`),
    ).toEqual({ calls: ["run: setup(0)"], unfollowed: [] });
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
      "a statement expression that starts a statement",
      "({ while (loop()) {} }); setup();",
    ],
    [
      "template arguments that go on with sizeof's operand",
      "n = sizeof pick<int>(setup()); loop();",
    ],
    [
      "a member template's arguments that go on with sizeof's operand",
      "n = sizeof pin.template read<int>(setup()); loop();",
    ],
    [
      "a name that goes on with sizeof's operand, as one after new does",
      "n = sizeof new Pin(setup()); loop();",
    ],
    [
      "a qualifier that goes on with sizeof's operand",
      "n = sizeof Vendor::make(setup()); loop();",
    ],
    [
      "braces that go on with sizeof's operand",
      "n = sizeof Pin{setup()}; loop();",
    ],
    [
      "a `<` after sizeof's operand that a `>` a parenthesis follows, which may close a template's arguments",
      "if (sizeof pins < n && count > (1)) setup(); loop();",
    ],
    [
      "a `<` after sizeof's operand that a `>` before `!=` follows, which may close a template's arguments",
      "n = sizeof probe<int> != 0; setup(); loop();",
    ],
    [
      "template arguments with a shift in them, which go on with sizeof's operand",
      "n = sizeof probe<1 << 2>(setup()); loop();",
    ],
    [
      "template arguments with a comparison for less or equal in them, which go on with sizeof's operand",
      "n = sizeof probe<1 <= 2>(setup()); loop();",
    ],
    [
      "template arguments with a comparison in them, which go on with sizeof's operand",
      "n = sizeof probe<a < b>(setup()); loop();",
    ],
    [
      "a local type that names one",
      "struct P { void m() { setup(); } }; loop();",
    ],
    ["assembly that may jump", 'asm goto ("" :::: out); setup(); out: loop();'],
    [
      "assembly whose qualifiers say it may jump",
      'asm volatile goto ("" :::: out); setup(); out: loop();',
    ],
    ["assembly that names one", '__asm__ ("" : : "r"(setup)); loop();'],
    [
      "C++'s if consteval, which has no condition",
      "if consteval { setup(); } loop();",
    ],
    ["a condition with no parentheses", "switch setup() { } loop();"],
    ["a condition with a statement too many", "if (setup(); x; y) loop();"],
    ["a do with no while", "do { setup(); } loop();"],
    ["a for with no parentheses", "for setup(); loop();"],
    ["a for with one part", "for (setup()) loop();"],
    ["a for with four parts", "for (;;;) setup(); loop();"],
    [
      "a for whose step stops before its parenthesis",
      "for (;; setup() : x) loop();",
    ],
    ["a case outside a switch", "case 1: setup(); loop();"],
    ["a default outside a switch", "default: setup(); loop();"],
    ["a default no colon follows", "switch (x) { default setup(); } loop();"],
    ["a goto no label follows", "goto (out); setup(); out: loop();"],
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

  /** A declaration that takes the address of an operator function for each of `items` */
  const takingOperators = (items: number) =>
    `auto ${"member = &Board::operator+, ".repeat(items)}last = 0;`;

  /** What `read` finds in a body that calls `setup` as often as `calls` says */
  const callingSetup = (calls: number, unfollowed: readonly string[] = []) => ({
    calls: [`run: ${"setup(0) ".repeat(calls).trimEnd()}`],
    unfollowed,
  });

  /**
   * What the reading of `code`, which holds `items` items, finds and costs:
   * how often it looks at a token, each read of its text or of another fact
   * of it by itself, and how often it goes through a list with an entry for
   * every second item, or more. The tokens are made before the count starts.
   */
  const readingOf = (code: string, items: number) => {
    const tokens = tokensOf(code);
    let looks = 0;
    for (const token of tokens) {
      for (const [fact, value] of Object.entries(token)) {
        const look = () => {
          looks += 1;
          return value;
        };
        Object.defineProperty(token, fact, { get: look });
      }
    }
    const { result, walks } = WalkCount.during(
      () => scanTokens(tokens),
      items / 2,
    );
    return { found: listed(result), looks, walks };
  };

  it.each([
    [
      "a class whose one declaration names many members",
      (items: number) =>
        `struct S { int ${"member, ".repeat(items)}setup; }; ${inRun("setup();")}`,
      () => callingSetup(1),
    ],
    [
      "a declaration that initializes many members by comparisons",
      (items: number) =>
        `struct S { bool ${"member = a < b, ".repeat(items)}setup; }; ${inRun("setup();")}`,
      () => callingSetup(1),
    ],
    // The reading of a file's scope does not look ahead from an `operator`
    // today: this case is for a look that comes back. The reading of a body
    // asks what follows the name of each, which the next case guards
    [
      "a declaration that takes many operators' addresses",
      (items: number) => `${takingOperators(items)} ${inRun("setup();")}`,
      () => callingSetup(1),
    ],
    [
      "a declaration that takes many operators' addresses in a body",
      (items: number) => inRun(`${takingOperators(items)} setup();`),
      () => callingSetup(1),
    ],
    [
      "a declaration that names a function at file scope as many items' values",
      (items: number) =>
        `bool ${"member = ::loop, ".repeat(items)}last; ${inRun("setup();")}`,
      () => callingSetup(1, ["loop"]),
    ],
    [
      "a body of many statements a comma joins, each started by a name that names no type",
      (items: number) => inRun("blink(pin), setup(); ".repeat(items)),
      (items: number) => callingSetup(items),
    ],
    // Each may declare a function `setup`, where the module has a type
    // `blink`: any word may name one, and the reader lists the words once
    [
      "a body of many statements a comma joins, each started by a name that may spell an imported type",
      (items: number) =>
        `import board; ${inRun("blink(pin), setup(); ".repeat(items))}`,
      () => ({ calls: [], unfollowed: ["setup"] }),
    ],
    [
      "a body of many calls after an operation's mark in parentheses",
      (items: number) => inRun("x = (a * setup()); ".repeat(items)),
      (items: number) => callingSetup(items),
    ],
  ])(
    "reads %s with a bounded number of looks at each token",
    (_what, code, expected) => {
      const [hundred, twoHundred, threeHundred] = [100, 200, 300].map(
        (items) => {
          const reading = readingOf(code(items), items);
          expect(reading.found).toEqual(expected(items));
          return reading;
        },
      );
      const second = twoHundred.looks - hundred.looks;
      const third = threeHundred.looks - twoHundred.looks;
      expect(second).toBeGreaterThan(0);
      // With a bounded number of looks at each token, the third hundred items
      // take no more looks than the second. The first are not compared: they
      // come with what stands around the items, and have less to look back on.
      // Where each item looks at the rest of its declaration, or of the file,
      // the third hundred take toward 5 looks for each 3 of the second
      expect(third).toBeLessThanOrEqual(second);
      // A look at a list the reader keeps for itself is no look at a token.
      // Where each item goes through one, or copies it, the walks are as many
      // as the items
      expect(threeHundred.walks).toBeLessThanOrEqual(twoHundred.walks);
    },
  );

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

  it("takes a body's calls of a name a local declares for the local's, and unfollows none", () => {
    expect(read(inRun("Shadow setup; setup(); loop();"))).toEqual({
      calls: ["run: loop(0)"],
      unfollowed: [],
    });
  });

  it("takes a body's calls of a name a parameter declares for the parameter's, and unfollows none", () => {
    expect(read("void run(Hook setup) { setup(); loop(); }")).toEqual({
      calls: ["run: loop(0)"],
      unfollowed: [],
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
  ])(
    "neither reads nor unfollows %s, and credits a call of its name",
    (_what, code) => {
      expect(read(`${code} void go(void) { setup(); }`, true)).toEqual({
        calls: ["go: setup(0)"],
        unfollowed: [],
      });
    },
  );

  it.each([
    ["an enumerator", "enum Mode { other, setup = 1 };"],
    ["a type", "typedef int setup;"],
    ["a structure's type", "typedef struct { int mode; } setup;"],
    ["an object", "int (*setup)(void);"],
    ["an object after an array", "static int buffer[4], setup;"],
    ["a function it keeps", "static int setup(int x);"],
    ["a function it defines", "static int setup(int x) { return x; }"],
    [
      "a function an assembler label renames",
      'void setup(void) __asm__("other");',
    ],
    ["an object, its name in parentheses", "static Hook (setup) = idle;"],
    ["an object, its name in parentheses twice", "static Hook ((setup));"],
    [
      "a function it keeps, its name in parentheses",
      "static int (setup)(int x);",
    ],
    ["a type, its name in parentheses", "typedef int (setup)(int x);"],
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

  it("drops the unit's calls of a name parentheses group after a type's name, whose type may yet be a function's", () => {
    expect(read(`Hook (setup); ${inRun("setup(); loop();")}`, true)).toEqual({
      calls: ["run: loop(0)"],
      unfollowed: [],
    });
  });

  it.each([
    ["its name in parentheses", "void (setup)(void);"],
    ["its name in parentheses twice", "int ((setup))(int pins);"],
    [
      "a parameter whose array's bound holds a structure's body",
      "int setup(int pins[sizeof(struct { int b; })]);",
    ],
  ])("reads a declaration with %s as a function's", (_what, declaration) => {
    expect(read(`${declaration} ${inRun("setup();")}`, true)).toEqual({
      calls: ["run: setup(0)"],
      unfollowed: [],
    });
  });

  it("reads a call of a name a type's operand before the first declarator holds", () => {
    expect(read(`__typeof__(setup) *hook; ${inRun("setup();")}`, true)).toEqual(
      { calls: ["run: setup(0)"], unfollowed: [] },
    );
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

describe("FrameworkCallScan: the words only C++ keeps, which C leaves to names", () => {
  /** What the scan reads, in C, of each way a file may use `word` as a name */
  function readAsName(word: string): Record<string, unknown> {
    return {
      "the type a declaration in a body gives a function": read(
        `typedef struct Task ${word}; void run(void) { extern ${word} *setup(); loop(); }`,
        true,
      ),
      "the type of a function the file defines": read(
        `typedef int ${word}; static ${word} setup(void) { return 0; } void run(void) { setup(); loop(); }`,
        true,
      ),
      "the type a declaration at file scope gives a function": read(
        `typedef int ${word}; ${word} setup(void); void run(void) { setup(); loop(); }`,
        true,
      ),
      "the type of a local": read(
        `typedef int ${word}; void run(void) { ${word} *setup = 0; loop(); }`,
        true,
      ),
      "the type of an object whose name is in parentheses": read(
        `typedef void (*${word})(void); ${word} (setup); void run(void) { setup(); loop(); }`,
        true,
      ),
      "the type of a cast": read(
        `typedef int ${word}; void run(void) { x = (${word}) setup(); loop(); }`,
        true,
      ),
      "a structure's tag": read(
        `struct ${word} { int a; }; void run(void) { struct ${word} *p = 0; setup(); loop(); }`,
        true,
      ),
      "a structure's member": read(
        `struct Pin { int ${word}; }; void run(struct Pin *pin) { pin->${word} = 1; setup(); loop(); }`,
        true,
      ),
      "a function called with a call's value": read(
        `int ${word}(int); void run(void) { ${word}(setup()); loop(); }`,
        true,
      ),
      "a variable compared": read(
        `int ${word}; void run(void) { if (${word} > 1) setup(); loop(); }`,
        true,
      ),
      "a variable before `<`": read(
        `int ${word}, y; void run(void) { if (${word} < y) setup(); loop(); }`,
        true,
      ),
      "a variable before `<<`": read(
        `int ${word}, y; void run(void) { x = ${word} << setup(); loop(); }`,
        true,
      ),
      "a variable before `||`": read(
        `int ${word}; void run(void) { if (${word} || setup()) loop(); }`,
        true,
      ),
      "a variable a declaration lists before others, before calls a comma orders":
        read(`int ${word}, y; void run(void) { setup(), loop(); }`, true),
      "a local a declaration lists before another": read(
        `typedef void (*Callback)(void); void run(void) { Callback ${word}, setup = 0; setup(); loop(); }`,
        true,
      ),
      "the type of a local a declaration lists second": read(
        `typedef void (*${word})(void); void run(void) { ${word} first, setup = 0; setup(); loop(); }`,
        true,
      ),
      "a function whose argument multiplies by a call's value": read(
        `int ${word}(int); int x; void run(void) { ${word}(x * setup()); loop(); }`,
        true,
      ),
    };
  }

  it("reads each way C may use a name a typedef gives", () => {
    expect(readAsName("Task")).toEqual({
      "the type a declaration in a body gives a function": {
        calls: ["run: loop(0)"],
        unfollowed: ["setup"],
      },
      "the type of a function the file defines": {
        calls: ["run: loop(0)"],
        unfollowed: [],
      },
      "the type a declaration at file scope gives a function": {
        calls: ["run: setup(0) loop(0)"],
        unfollowed: [],
      },
      "the type of a local": { calls: ["run: loop(0)"], unfollowed: [] },
      "the type of an object whose name is in parentheses": {
        calls: ["run: loop(0)"],
        unfollowed: [],
      },
      "the type of a cast": {
        calls: ["run: setup(0) loop(0)"],
        unfollowed: [],
      },
      "a structure's tag": { calls: ["run: setup(0) loop(0)"], unfollowed: [] },
      "a structure's member": {
        calls: ["run: setup(0) loop(0)"],
        unfollowed: [],
      },
      "a function called with a call's value": {
        calls: ["run: setup(0) loop(0)"],
        unfollowed: [],
      },
      "a variable compared": {
        calls: ["run: (setup(0) | -) loop(0)"],
        unfollowed: [],
      },
      "a variable before `<`": {
        calls: ["run: (setup(0) | -) loop(0)"],
        unfollowed: [],
      },
      "a variable before `<<`": {
        calls: ["run: setup(0) loop(0)"],
        unfollowed: [],
      },
      "a variable before `||`": {
        calls: ["run: (setup(0) | -) (loop(0) | -)"],
        unfollowed: [],
      },
      "a variable a declaration lists before others, before calls a comma orders":
        { calls: ["run: setup(0) loop(0)"], unfollowed: [] },
      "a local a declaration lists before another": {
        calls: ["run: loop(0)"],
        unfollowed: [],
      },
      "the type of a local a declaration lists second": {
        calls: ["run: loop(0)"],
        unfollowed: [],
      },
      "a function whose argument multiplies by a call's value": {
        calls: ["run: setup(0) loop(0)"],
        unfollowed: [],
      },
    });
  });

  it.each([
    "and",
    "and_eq",
    "bitand",
    "bitor",
    "catch",
    "class",
    "co_await",
    "co_return",
    "co_yield",
    "compl",
    "concept",
    "const_cast",
    "consteval",
    "constinit",
    "decltype",
    "delete",
    "dynamic_cast",
    "explicit",
    "export",
    "friend",
    "mutable",
    "namespace",
    "new",
    "noexcept",
    "not",
    "not_eq",
    "operator",
    "or",
    "or_eq",
    "private",
    "protected",
    "public",
    "reinterpret_cast",
    "requires",
    "static_cast",
    "template",
    "this",
    "throw",
    "try",
    "typeid",
    "typename",
    "using",
    "virtual",
    "xor",
    "xor_eq",
  ])(
    "reads `%s`, which only C++ keeps, the ways C may use a name, as it reads any name",
    (word) => {
      expect(readAsName(word)).toEqual(readAsName("Task"));
    },
  );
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
    ["a member function a class declares", "struct Board { void setup(); };"],
    [
      "a member function a class declares, its name in parentheses",
      "struct Board { void (setup)(void); };",
    ],
    [
      "a static member function, its name in parentheses",
      "struct Board { static int (setup)(void); };",
    ],
    [
      "a member function template after a requires-clause in parentheses",
      "struct Board { template <class T> requires (sizeof(T) > 1) void setup(T); };",
    ],
    [
      "a member function and its parameter, named alike after an access specifier",
      "class Module { public: virtual bool setup(Request &setup) = 0; };",
    ],
    [
      "a member function's parameter",
      "struct Port { int read(Request &setup); };",
    ],
    [
      "a static member function",
      "struct Board { static void setup(int pin); };",
    ],
    [
      "a parameter's name in a declaration at file scope",
      "void configure(int setup);",
    ],
    [
      "a declaration whose type void proves a function's",
      "void setup(Level *level);",
    ],
    [
      "a declaration whose type void proves a function's, its name in parentheses",
      "void (setup)(Level *level);",
    ],
    [
      "a declaration whose type void proves a function's, past a GNU attribute",
      "void __attribute__((cold)) setup(Level *level);",
    ],
    [
      "a declaration whose type void proves a function's, past an attribute",
      "void [[gnu::cold]] setup(Level *level);",
    ],
    [
      "a parameter of a declaration whose type void proves a function's",
      "void attach(Level *setup);",
    ],
    [
      "declarations that spell one function's parameters alike, but for their names",
      "void setup(int pin); void setup(int);",
    ],
    [
      "declarations of one function, one with `(void)` and one with `()`",
      "void setup(void); void setup();",
    ],
    [
      "declarations of one function, one with a parameter's top-level `const`",
      "void setup(int pin); void setup(const int pin);",
    ],
    [
      "declarations of one function, one with a parameter's `const` after its type",
      "void setup(int pin); void setup(int const pin);",
    ],
    [
      "declarations of one function, one with a pointer's own `const`",
      "void setup(char *name); void setup(char *const name);",
    ],
    [
      "declarations of one function, but for the names in a pointer to a function's parameters",
      "void setup(void (*done)(int code)); void setup(void (*done)(int));",
    ],
    [
      "declarations of one function, one with a pointer to a function's own `const` and one in its parameters",
      "void setup(void (*done)(int)); void setup(void (*const done)(const int code));",
    ],
    [
      "declarations of one function, one with the top-level `const` of a type a typedef names",
      "typedef unsigned int count_t; void setup(count_t pin); void setup(const count_t pin);",
    ],
    [
      "declarations of one function, one with the top-level `const` of a pointer to a function a typedef names, as a callback's",
      "typedef void (*Notify)(int); void setup(Notify done); void setup(const Notify done);",
    ],
    [
      "declarations of one function, one with the top-level `const` of a pointer a typedef names",
      "typedef unsigned int *Pointer; void setup(Pointer pin); void setup(const Pointer pin);",
    ],
    [
      "declarations of one function, one with the top-level `const` of a type a typedef's later declarator names",
      "typedef unsigned int Width, Count; void setup(Count pin); void setup(const Count pin);",
    ],
    [
      "declarations of one function, one with the top-level `const` of a type at file scope a namespace names an array",
      "typedef unsigned int Count; namespace vendor { using Count = unsigned int[4]; } void setup(Count pin); void setup(const Count pin);",
    ],
    [
      "a declaration whose parameter points to a variadic function, whose `...` ends that function's list and not the declaration's",
      "void setup(void (*log)(const char *format, ...));",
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
    ["a declaration nothing proves a function's", "Lamp setup(Level *level);"],
    [
      "a friend a class declares, which a call's arguments may find",
      "struct Board { friend void setup(Board &board); };",
    ],
    [
      "a member function's default argument",
      "struct Board { void go(int mode = setup()); };",
    ],
    ["a default argument at file scope", "void configure(int mode = setup());"],
    [
      "an overload's declaration, which a call may reach in place of the program's function",
      'extern "C" { void setup(void); } void setup(const char *name);',
    ],
    [
      "a variadic function's declaration, which no function cnx writes is, so a call reaches another function by the name",
      "void setup(...);",
    ],
    [
      "a template's declaration, which a parameter's `auto` makes it, and no function cnx writes is",
      "void setup(auto... values);",
    ],
    [
      "an overload's declaration whose parameter's pointee is `const`",
      "void setup(char *name); void setup(const char *name);",
    ],
    [
      "an overload's declaration whose parameter's referee is `const`",
      "void setup(int &pin); void setup(const int &pin);",
    ],
    [
      "an overload's declaration whose parameter's pointee is `const`, before another word after the `*`",
      "void setup(char *__restrict name); void setup(const char *__restrict name);",
    ],
    [
      "an overload's declaration whose `const` before an array's alias qualifies its elements",
      "using Pins = unsigned int[4]; void setup(Pins pins); void setup(const Pins pins);",
    ],
    [
      "an overload's declaration whose `const` qualifies a type nothing proves no array, as `__builtin_va_list` is one on some targets",
      "typedef __builtin_va_list list_t; void setup(list_t list); void setup(const list_t list);",
    ],
    [
      "an overload's declaration whose `const` before an array of pointers to functions qualifies its elements",
      "typedef void (*Ticks[4])(int); void setup(Ticks ticks); void setup(const Ticks ticks);",
    ],
    [
      "an overload's declaration whose `const` before an array a typedef's later declarator names qualifies its elements",
      "typedef unsigned int Count, Pins[4]; void setup(Pins pins); void setup(const Pins pins);",
    ],
    [
      "an overload's declaration whose `const` before an array a using-directive brings to file scope qualifies its elements",
      "namespace vendor { using Pins = unsigned int[4]; } using namespace vendor; void setup(Pins pins); void setup(const Pins pins);",
    ],
    [
      "an overload's declaration whose `const` before an array a qualifier names qualifies its elements, though one at file scope has its name",
      "typedef unsigned int Pins; namespace vendor { using Pins = unsigned int[4]; } void setup(vendor::Pins pins); void setup(const vendor::Pins pins);",
    ],
  ])("unfollows a name in %s", (_what, code) => {
    expect(read(`${code} ${calling}`).unfollowed).toEqual(["setup"]);
  });

  it("reads no call the qualifier `::` alone names where an overload may take it", () => {
    expect(
      read(
        `void setup(void); void setup(const char *name); ${inRun('::setup("board");')}`,
      ),
    ).toEqual({ calls: [], unfollowed: ["setup"] });
  });
});

describe("FrameworkCallScan: what a function's scope keeps apart", () => {
  it.each([
    [
      "a parameter that points to a function, in C++",
      "void attach(void (*loop)(void)) { setup(); loop(); }",
      false,
      ["attach: setup(0)"],
    ],
    [
      "a parameter that points to a function, in C",
      "void attach(void (*loop)(void)) { setup(); loop(); }",
      true,
      ["attach: setup(0)"],
    ],
    [
      "a for loop's counter, in C++",
      "void run(void) { for (int loop = 0; loop < 3; loop++) setup(); }",
      false,
      ["run: while - [setup(0); -]"],
    ],
    [
      "a for loop's counter, in C",
      "void run(void) { for (int loop = 0; loop < 3; loop++) setup(); }",
      true,
      ["run: while - [setup(0); -]"],
    ],
    [
      "a range for's element",
      "void run(void) { for (auto setup : hooks) setup(); loop(); }",
      false,
      ["run: while - [-; -] loop(0)"],
    ],
    [
      "a local an if declares",
      "void run(void) { if (Hook setup = next()) setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local a while declares",
      "void run(void) { while (Hook setup = next()) setup(); loop(); }",
      false,
      ["run: while - [-; -] loop(0)"],
    ],
    [
      "a local a switch declares",
      "void run(void) { switch (Mode setup = next()) { default: setup(); } loop(); }",
      false,
      ["run: switch [case] loop(0)"],
    ],
    [
      "a local an inline function declares",
      "inline void blink(void) { int loop = 0; loop++; setup(); }",
      false,
      ["blink: setup(0)"],
    ],
    [
      "a local that points to a type's keyword",
      "void run(void) { char *const setup = name; setup[0]; loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local that refers to a type's keyword",
      "void run(void) { int &setup = count; setup++; loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local that points to a function",
      "void run(void) { void (*setup)(void) = hook; setup(); (*setup)(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local a condition declares past a type's keyword and a pointer's mark, which no `;` ends",
      "void run(void) { if (auto *setup = next()) setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local a condition declares past a type's keyword and a pointer's mark in parentheses, which no `;` ends",
      "void run(void) { while (void (*setup)(void) = next()) setup(); loop(); }",
      false,
      ["run: while - [-; -] loop(0)"],
    ],
    [
      "a local a condition declares past a type's keyword and two pointer marks, which no `;` ends",
      "void run(void) { if (char **setup = next()) setup[0]; loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local a brace initializes",
      "void run(void) { Hook setup{hook}; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a later declarator's local, past the comma before it",
      "typedef void (*Hook)(void); void run(void) { Hook hook = idle, setup = other; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a later declarator's pointer, past the comma before its mark",
      "typedef void (*Hook)(void); void run(void) { Hook hook = idle, *setup = &other; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a later declarator's pointer to a function, past the comma before its parentheses",
      "typedef void (*Hook)(void); void run(void) { Hook hook = idle, (*setup)(void) = other; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local that points to a pointer, a type's keyword before both",
      "void run(void) { char **setup = names; setup[0]; loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a member a pointer to a member names",
      "void run(void) { (board->*method)(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a parameter of a declaration an attribute starts",
      "__attribute__((weak)) void attach(int setup); void run(void) { loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a type in C a function's return type names",
      "setup *run(void) { loop(); }",
      true,
      ["run: loop(0)"],
    ],
    [
      "a member template's name",
      "void run(void) { board.template setup<int>(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local whose type `decltype` gives, past the parenthesis that ends it",
      "void idle(void); void run(void) { decltype(&idle) setup = &idle; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local whose type `__typeof__` gives, past the parenthesis that ends it",
      "void idle(void); void run(void) { __typeof__(&idle) setup = &idle; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local past the body of the class its declaration defines",
      "void run(void) { struct Pump { void operator()() const {} } setup; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local past an attribute after its type",
      "struct Hook; void run(void) { Hook __attribute__((unused)) setup = hook; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local structure's name, in C++",
      "void run(void) { struct setup { int unused; }; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local class's name",
      "void run(void) { class setup { int unused; }; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local union's name, in C++",
      "void run(void) { union setup { int whole; char part; }; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local enumeration's name, in C++",
      "void run(void) { enum setup { first }; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local scoped enumeration's name, past its `class`",
      "void run(void) { enum class setup { first }; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "a local scoped enumeration's name, past its `struct`",
      "void run(void) { enum struct setup { first }; setup(); loop(); }",
      false,
      ["run: loop(0)"],
    ],
    [
      "nothing for a local structure's tag in C, which names no function, so the call after it runs",
      "void run(void) { struct setup { int unused; }; setup(); loop(); }",
      true,
      ["run: setup(0) loop(0)"],
    ],
  ])("neither reads nor unfollows %s", (_what, code, inC, calls) => {
    expect(read(code, inC)).toEqual({ calls, unfollowed: [] });
  });

  it.each([
    [
      "a block's local, after the block",
      "{ Hook setup; setup(); } setup();",
      ["run: setup(0)"],
    ],
    [
      "a substatement's local, after the statement",
      "if (c) Hook setup = next(); setup();",
      ["run: setup(0)"],
    ],
    [
      "a local, before it is declared",
      "setup(); Hook setup; setup();",
      ["run: setup(0)"],
    ],
    [
      "the function at file scope a qualifier names past a local",
      "Hook setup; ::setup();",
      ["run: setup(0)"],
    ],
    [
      "the function at file scope a qualifier names after a word an operand follows",
      "return ::setup();",
      ["run: setup(0) end"],
    ],
    [
      "a later declarator's initializer",
      "int pins = 0, count = setup(); loop();",
      ["run: setup(0) loop(0)"],
    ],
    [
      "an expression's, past a comma after a member's assignment, which declares nothing",
      "board.ready = 1, setup(); loop();",
      ["run: setup(0) loop(0)"],
    ],
    [
      "a condition's, past a comma, as a condition declares one declarator at most",
      "if (pins * count, setup()) loop();",
      ["run: setup(0) (loop(0) | -)"],
    ],
    [
      "a condition's, past a comma after a type's cast, which no `;` ends, so it declares nothing",
      "typedef int Pins; if (Pins(count), setup()) loop();",
      ["run: setup(0) (loop(0) | -)"],
    ],
    [
      "an expression's, past a comma after a call of a function, whose name names no type",
      "blink(pin), setup(); loop();",
      ["run: setup(0) loop(0)"],
    ],
    [
      "an expression's, past a comma after parentheses, which no type comes before",
      "(pin) = 1, setup(); loop();",
      ["run: setup(0) loop(0)"],
    ],
    [
      "an expression's, past a comma after a word an operand follows",
      "sizeof(pin), setup(); loop();",
      ["run: setup(0) loop(0)"],
    ],
  ])("reads a call of %s", (_what, body, calls) => {
    expect(read(inRun(body))).toEqual({ calls, unfollowed: [] });
  });

  it("reads a call of an expression's, past a comma after a call of a function, whose name names no type, in C", () => {
    expect(read(inRun("blink(pin), setup(); loop();"), true)).toEqual({
      calls: ["run: setup(0) loop(0)"],
      unfollowed: [],
    });
  });

  it("reads a call of an expression's, past a comma after a type's conversion a member follows, which no declarator does", () => {
    expect(
      read(`struct Lamp; ${inRun("Lamp(lamp).on(), setup(); loop();")}`),
    ).toEqual({ calls: ["run: setup(0) loop(0)"], unfollowed: [] });
  });

  it.each([
    [
      "a local whose type a name gives, which may be a multiplication",
      inRun("Hook *setup = hook; setup(); loop();"),
    ],
    [
      "a local a condition declares past a name's type and two pointer marks, which may be a multiplication",
      inRun("if (Hook **setup = hooks) setup(); loop();"),
    ],
    [
      "a local a name's reference refers to, which may be a bitwise and",
      inRun("Hook &setup = hook; setup(); loop();"),
    ],
    [
      "a pointer to a function whose type a name gives",
      inRun("Hook (*setup)(int) = hook; setup(1); loop();"),
    ],
    [
      "a name in a trailing return type",
      "auto run(void) -> decltype(setup()) { setup(); loop(); }",
    ],
    [
      "a later declarator a parenthesis follows, which may declare an object or a function",
      `struct Lamp; ${inRun("Lamp lamp, setup(level); setup(); loop();")}`,
    ],
    [
      "a later declarator past a type whose template arguments hold a comma",
      `template <int A, int B> struct Pins; ${inRun("Pins<1, 2> pins, setup(level); loop();")}`,
    ],
    [
      "a later declarator after a first one parentheses group, past a type a class's name spells",
      `struct Lamp; ${inRun("Lamp(lamp), setup(level); loop();")}`,
    ],
    [
      "a later declarator after a first one parentheses group, past a type `typename` names",
      `namespace vendor { struct Lamp; } ${inRun("typename vendor::Lamp(lamp), setup(level); loop();")}`,
    ],
    [
      "a function a declaration of several declares past the first",
      inRun("void idle(), setup(); loop();"),
    ],
    [
      "a first declarator a parenthesis follows past the type `decltype` gives, which may declare an object or a function",
      `void idle(void); ${inRun("decltype(&idle) setup(&idle); setup(); loop();")}`,
    ],
    [
      "a first declarator a parenthesis follows past the type `__typeof__` gives",
      `void idle(void); ${inRun("__typeof__(&idle) setup(&idle); setup(); loop();")}`,
    ],
    [
      "a first declarator a parenthesis follows past the body of the class its declaration defines",
      inRun(
        "struct Hook { Hook(int) {} void operator()() const {} } setup(1); setup(); loop();",
      ),
    ],
    [
      "a first declarator a parenthesis follows past an attribute after its type",
      `struct Hook; ${inRun("Hook __attribute__((unused)) setup(1); setup(); loop();")}`,
    ],
  ])("unfollows %s", (_what, code) => {
    expect(read(code)).toEqual({
      calls: ["run: loop(0)"],
      unfollowed: ["setup"],
    });
  });

  it("unfollows a function a declaration of several declares past the first, in C", () => {
    expect(read(inRun("void idle(void), setup(void); loop();"), true)).toEqual({
      calls: ["run: loop(0)"],
      unfollowed: ["setup"],
    });
  });

  it("unfollows a function a declaration declares past a first declarator parentheses group, whose type a typedef names, in C", () => {
    expect(
      read(
        `typedef int Lamp; ${inRun("Lamp(lamp), setup(void); loop();")}`,
        true,
      ),
    ).toEqual({ calls: ["run: loop(0)"], unfollowed: ["setup"] });
  });

  it.each([
    [
      "a for's header",
      "for (Lamp lamp, setup(level); ;) loop();",
      "run: while ever [loop(0); -]",
    ],
    [
      "a range for's header",
      "for (Lamp lamp, setup(level); Pin pin : pins) loop();",
      "run: while - [loop(0); -]",
    ],
    [
      "an if's header",
      "if (Lamp lamp, setup(level); lamp) loop();",
      "run: (loop(0) | -)",
    ],
    [
      "a switch's header",
      "switch (Lamp lamp, setup(level); lamp.mode) { default: loop(); }",
      "run: switch [case loop(0)]",
    ],
  ])(
    "unfollows a later declarator a parenthesis follows in %s",
    (_what, body, calls) => {
      expect(read(`struct Lamp; ${inRun(body)}`)).toEqual({
        calls: [calls],
        unfollowed: ["setup"],
      });
    },
  );

  it("unfollows a name in a declaration the text ends before its end", () => {
    expect(read("int mode = setup()")).toEqual({
      calls: [],
      unfollowed: ["setup"],
    });
  });

  it("drops the unit's calls of a name C gives a declarator after an initialized one", () => {
    expect(
      read(`int mode = 1, setup; ${inRun("setup(); loop();")}`, true),
    ).toEqual({
      calls: ["run: loop(0)"],
      unfollowed: [],
    });
  });

  it("unfollows a parameter's name in a body that is not read", () => {
    expect(read("void run(Hook setup) { setup(); auto f = [] {}; }")).toEqual({
      calls: [],
      unfollowed: ["setup"],
    });
  });

  it("refuses a range for whose declaration names one of the program's functions before its name", () => {
    expect(read(inRun("for (setup x : hooks) loop();"))).toEqual({
      calls: [],
      unfollowed: ["loop", "setup"],
    });
  });
});

describe("FrameworkCallScan: what C++ keeps apart, as a framework writes it", () => {
  const calling = inRun("setup(); loop();");
  const read_ = ["run: setup(0) loop(0)"];

  it.each([
    [
      "a pluggable module's member and parameter, in a namespace",
      "namespace arduino { struct USBSetup { int request; }; class PluggableUSBModule { public: PluggableUSBModule(int numEps) : numEndpoints(numEps) {} protected: virtual bool setup(USBSetup &setup) = 0; int numEndpoints; }; }",
    ],
    [
      "the definition of a member outside its class, and its loop over others",
      "namespace arduino { class PluggableUSB_ { public: bool setup(USBSetup &setup); PluggableUSBModule *rootNode; }; } using namespace arduino; bool PluggableUSB_::setup(USBSetup &setup) { PluggableUSBModule *node; for (node = rootNode; node; node = node->next) { if (node->setup(setup)) { return true; } } return false; }",
    ],
    [
      "a constructor that calls a member",
      "class HardwareTimer { public: HardwareTimer(TIM_TypeDef *instance); void setup(TIM_TypeDef *instance); private: timerObj_t _timerObj; }; HardwareTimer::HardwareTimer(TIM_TypeDef *instance) { _timerObj.instance = nullptr; setup(instance); }",
    ],
    [
      "a structure a typedef names",
      "typedef struct { void (*loop)(void); int setup; } Settings;",
    ],
    [
      "a member that points to a function",
      "struct Task { void (*setup)(void); void (*loop)(void); };",
    ],
    ["a final class's member", "class Board final { public: void setup(); };"],
    [
      "a derived class's member and its call of a base's",
      "struct Base { void loop(); }; struct Board : public Base { void setup() { loop(); } };",
    ],
    [
      "a member defined outside its class",
      "struct Board { void setup(); }; void Board::setup() { }",
    ],
    [
      "a member's call of its own class's member",
      "struct Board { void setup(); void run() { setup(); } };",
    ],
    [
      "a member a constructor initializes",
      "struct Board { Board() : loop(0) {} int loop; };",
    ],
    [
      "a data member's default initializer",
      "struct Board { int setup = 0; int loop{1}; };",
    ],
    [
      "a member's call after `&&`",
      "struct Board { bool ready; bool setup(); bool readyToRun() { return ready && setup(); } };",
    ],
    [
      "a member's call after `*`",
      "struct Board { int scale; int setup(); int gained() { return scale * setup(); } };",
    ],
    [
      "a member's call after `&&` in a condition",
      "struct Board { bool armed; bool setup(); void fire() { if (armed && setup()) { } } };",
    ],
    [
      "an operator's parameter past its attributes",
      "struct Board { Board operator+ [[deprecated, nodiscard]] (Board setup) const { return setup; } };",
    ],
    [
      "an operator's parameter past an attribute's argument",
      'struct Board { Board operator+ [[deprecated("old")]] (Board setup) const { return setup; } };',
    ],
    [
      "a function's parameter past its attribute",
      "int measure [[nodiscard]] (int setup) { return setup; }",
    ],
    [
      "a member's call in a definition past its attribute",
      "struct Board { void loop(); void begin(); }; void Board::begin [[gnu::cold]] () { loop(); }",
    ],
  ])("neither reads nor unfollows %s", (_what, code) => {
    expect(read(`${code} ${calling}`)).toEqual({
      calls: read_,
      unfollowed: [],
    });
  });

  it.each([
    [
      "a lambda's call after a pointer to a member operator, in a file-scope initializer",
      "struct Board { void operator()(); void loop(int ticks); }; auto handler = subscribe(&Board::operator(), []() { loop(); });",
    ],
    [
      "a member's call after its body declares the function past an attribute",
      "struct Board { bool loop(); void fire() { void loop [[deprecated]] (); loop(); } };",
    ],
    [
      "a member's call after its body declares the function returning a reference",
      "struct Board { bool loop(); void fire() { Board &&loop(); loop(); } };",
    ],
    [
      "a member's call after its body declares the function returning a pointer",
      "struct Board { bool loop(); void fire() { Board *loop(); loop(); } };",
    ],
  ])("unfollows %s, which the function at file scope may be", (_what, code) => {
    expect(read(`${code} ${calling}`)).toEqual({
      calls: ["run: setup(0)"],
      unfollowed: ["loop"],
    });
  });

  it("reads the calls past a digraph's braces", () => {
    expect(read(inRun("if (c) <% setup(); %> loop();"))).toEqual({
      calls: ["run: (setup(0) | -) loop(0)"],
      unfollowed: [],
    });
  });

  it("reads an operator word as the operator it spells", () => {
    expect(read(inRun("c or setup(); loop();"))).toEqual({
      calls: ["run: (setup(0) | -) loop(0)"],
      unfollowed: [],
    });
  });
});

describe("FrameworkCallScan: a mark after a name, which a declaration may start with only where it spells a type", () => {
  it.each([
    [
      "`&&` after a variable, in a `for`'s condition",
      `int ready; ${inRun("for (; ready && setup(); ) loop();")}`,
      false,
      "while (setup(0) | -) [loop(0); -]",
    ],
    [
      "`&&` after a variable whose name GCC spells with a universal character name, in a `for`'s condition",
      String.raw`bool \U000000e9tat; ` +
        inRun(String.raw`for (; \U000000e9tat && setup(); ) loop();`),
      false,
      "while (setup(0) | -) [loop(0); -]",
    ],
    [
      "`&&` after a variable, in a `for`'s step",
      `int ready; ${inRun("for (;; ready && setup()) loop();")}`,
      false,
      "while ever [loop(0); (setup(0) | -)]",
    ],
    [
      "`&&` after a variable, in a statement",
      `int ready; ${inRun("ready && setup(); loop();")}`,
      false,
      "(setup(0) | -) loop(0)",
    ],
    [
      "`*` after a variable, in a statement",
      `int ready; ${inRun("ready * setup(); loop();")}`,
      false,
      "setup(0) loop(0)",
    ],
    [
      "`&` after a variable, after a comma",
      `int ready, x; ${inRun("x = 1, ready & setup(); loop();")}`,
      false,
      "setup(0) loop(0)",
    ],
    [
      "`&&` after a C variable named `new`, which C leaves to names, in a `for`'s condition",
      `int new; ${inRun("for (; new && setup(); ) loop();")}`,
      true,
      "while (setup(0) | -) [loop(0); -]",
    ],
    [
      "`&&` after a C variable that hides a type of its name, in a `for`'s condition, since C has no references",
      `typedef int ready; ${inRun("int ready = 1; for (; ready && setup(); ) loop();")}`,
      true,
      "while (setup(0) | -) [loop(0); -]",
    ],
    [
      "`&` after a C variable that hides a type of its name, since C has no references",
      `typedef int ready; ${inRun("int ready = 1; ready & setup(); loop();")}`,
      true,
      "setup(0) loop(0)",
    ],
  ])(
    "reads %s as an operator, so the call after it runs",
    (_what, code, inC, flow) => {
      expect(read(code, inC)).toEqual({
        calls: [`run: ${flow}`],
        unfollowed: [],
      });
    },
  );

  it.each([
    [
      "`*` after a C type's name, which may declare a function that returns a pointer",
      `typedef int ready; ${inRun("ready * setup(); loop();")}`,
      true,
    ],
    [
      "`&&` after a type's name, which may declare a function that returns a reference",
      `typedef int ready; ${inRun("ready && setup(); loop();")}`,
      false,
    ],
    [
      "`*` after a name a qualifier qualifies, which may name a type no declaration names",
      inRun("vendor::type * setup(); loop();"),
      false,
    ],
    [
      "`*` after a type's name GCC spells with a universal character name",
      String.raw`struct \U000000c9Board {}; ` +
        inRun(String.raw`\U000000c9Board *setup(); loop();`),
      false,
    ],
    [
      "`*` after a type's name with a character outside the basic set, as clang spells it",
      `struct ÉBoard {}; ${inRun("ÉBoard *setup(); loop();")}`,
      false,
    ],
  ])(
    "reads %s as a declarator's mark, so the name after it calls nothing",
    (_what, code, inC) => {
      expect(read(code, inC)).toEqual({
        calls: ["run: loop(0)"],
        unfollowed: ["setup"],
      });
    },
  );
});
