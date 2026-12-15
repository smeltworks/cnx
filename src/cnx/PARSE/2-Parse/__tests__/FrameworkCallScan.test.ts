import { describe, expect, it } from "vitest";

import CompilationTokens from "../CompilationTokens";
import FrameworkCallScan from "../FrameworkCallScan";

/** The program's functions in these tests */
const NAMES = new Set(["setup", "loop"]);

/** Each caller as `name: callee(arguments)`, `?` marking a call some way through skips */
function read(code: string): {
  calls: string[];
  unfollowed: readonly string[];
} {
  const result = FrameworkCallScan.of(
    CompilationTokens.of(code, "unit.cpp"),
    (name) => NAMES.has(name),
  );
  return {
    calls: result.callers.map(
      (caller) =>
        `${caller.name}: ${caller.calls
          .map(
            (call) =>
              `${call.callee}${call.unconditional ? "" : "?"}(${call.arguments})`,
          )
          .join(" ")}`,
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

describe("FrameworkCallScan: a call some way through its body skips", () => {
  it.each([
    ["in a braced if", "if (x) { setup(); } loop();"],
    ["in an if", "if (x) setup(); loop();"],
    ["in a conditional expression", "x ? setup() : other(); loop();"],
    ["after ||", "x || setup(); loop();"],
    ["in a for statement's header", "if (x) for (; setup();) {} loop();"],
    ["as one operand of +", "setup() + other(); loop();"],
    ["as an initializer", "int n = setup(); loop();"],
    ["after do", "do setup(); while (x); loop();"],
  ])("is conditional %s", (_where, body) => {
    expect(read(inRun(body)).calls).toEqual(["run: setup?(0) loop(0)"]);
  });

  it("is conditional with another call in its arguments, which runs first", () => {
    expect(read(inRun("setup(loop());")).calls).toEqual([
      "run: setup?(1) loop?(0)",
    ]);
  });

  it("is unconditional after a block that closes", () => {
    expect(read(inRun("if (x) { other(); } setup();")).calls).toEqual([
      "run: setup(0)",
    ]);
  });

  it("is a call after return", () => {
    expect(read(inRun("return setup();")).calls).toEqual(["run: setup?(0)"]);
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

  it("reads no call in a body a goto runs through, and unfollows each", () => {
    expect(read(inRun("setup(); goto out; out: loop();"))).toEqual({
      calls: [],
      unfollowed: ["loop", "setup"],
    });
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
