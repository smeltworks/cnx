/**
 * E0982 through a real declared and resolved program: what each way to call a
 * function says of a wrong count, and the calls that stay silent.
 */
import { describe, it, expect } from "vitest";
import ArgumentCountAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/ArgumentCountAnalyzer";
import testAnalysisContextFor from "./testAnalysisContextFor";

const DECLARED = `
u32 none() { return 1; }

u32 one(u32 a) { return a; }

u32 two(u32 a, u32 b) { return a + b; }

void onTick() { }

struct Steps {
    one step;
    one[2] list;
}

scope Panel {
    u32 width(u32 scale) { return scale; }

    public u32 height(u32 scale, u32 offset) { return scale + offset; }
}
`;

/** What E0982 says of the calls in `source`, declared after `DECLARED` */
function saysOf(
  source: string,
  options: Partial<Parameters<typeof testAnalysisContextFor>[1]> = {},
): string[] {
  const { syntax, context } = testAnalysisContextFor(`${DECLARED}\n${source}`, {
    cppMode: false,
    ...options,
  });
  return new ArgumentCountAnalyzer(context)
    .analyze(syntax)
    .map((error) => `${error.code} ${error.message}`);
}

/** The same, of one expression in `main` */
const saysOfCall = (
  call: string,
  options: Partial<Parameters<typeof testAnalysisContextFor>[1]> = {},
): string[] => saysOf(`u32 main() { u32 value <- ${call}; }`, options);

describe("ArgumentCountAnalyzer", () => {
  it.each([
    ["none(5)", "'none' takes 0 arguments, not 1"],
    ["one()", "'one' takes 1 argument, not 0"],
    ["two(1)", "'two' takes 2 arguments, not 1"],
    ["two(1, 2, 3)", "'two' takes 2 arguments, not 3"],
    ["global.two(1)", "'two' takes 2 arguments, not 1"],
    ["Panel.height(1)", "'height' takes 2 arguments, not 1"],
    ["one(two(1))", "'two' takes 2 arguments, not 1"],
    ["(1 = 1) ? none(1) : 2", "'none' takes 0 arguments, not 1"],
  ])("%s", (call, message) => {
    expect(saysOfCall(call)).toEqual([`E0982 ${message}`]);
  });

  it.each([
    "none()",
    "one(1)",
    "two(1, 2)",
    "two(one(1), none())",
    "global.two(1, 2)",
    "Panel.height(1, 2)",
  ])("a right count is silent: %s", (call) => {
    expect(saysOfCall(call)).toEqual([]);
  });

  it("a scope's function, bare and through `this`", () => {
    expect(
      saysOf(
        "scope Panel2 { u32 inner(u32 a) { return a; } " +
          "public u32 outer() { return inner() + this.inner(1, 2) + inner(1); } }",
      ),
    ).toEqual([
      "E0982 'inner' takes 1 argument, not 0",
      "E0982 'inner' takes 1 argument, not 2",
    ]);
  });

  it("a value of a callback type takes what its function does", () => {
    expect(
      saysOf(
        "u32 through(one callback, Steps steps) { " +
          "one local <- callback; " +
          "return callback() + local(1, 2) + steps.step() + steps.list[0](1, 2) " +
          "+ callback(1) + local(1) + steps.step(1) + steps.list[1](1); }",
      ),
    ).toEqual([
      "E0982 'callback' takes 1 argument, not 0",
      "E0982 'local' takes 1 argument, not 2",
      "E0982 'steps.step' takes 1 argument, not 0",
      "E0982 'steps.list[0]' takes 1 argument, not 2",
    ]);
  });

  it("an `ISR` value takes no arguments", () => {
    expect(
      saysOf("void handle(ISR handler) { handler(1); handler(); }"),
    ).toEqual(["E0982 'handler' takes 0 arguments, not 1"]);
  });

  it("names the parameters, or says there are none", () => {
    const { syntax, context } = testAnalysisContextFor(
      `${DECLARED}\nu32 main() { return two(1) + none(1); }`,
      { cppMode: false },
    );
    expect(
      new ArgumentCountAnalyzer(context)
        .analyze(syntax)
        .map((error) => error.helpText),
    ).toEqual([
      "Pass one argument for each of its parameters: 'a', 'b'.",
      "It has no parameters, so call it with no arguments.",
    ]);
  });

  describe("an argument that names a macro (`#define PAIR 1, 2`)", () => {
    const replacements = { PAIR: " 1, 2", CAST: " ((uint32_t)5)" };

    it.each([
      "two(PAIR)",
      "two(global.PAIR)",
      "two(PAIR + 1)",
      "two((PAIR))",
      "two(one(PAIR))",
    ])("may hold several, so too few are silent: %s", (call) => {
      expect(saysOfCall(call, { replacements })).toEqual([]);
    });

    it.each([
      ["two(CAST)", "'two' takes 2 arguments, not 1"],
      ["none(PAIR)", "'none' takes 0 arguments, not 1"],
      ["one(PAIR, 1)", "'one' takes 1 argument, not 2"],
    ])("is counted where it cannot help: %s", (call, message) => {
      expect(saysOfCall(call, { replacements })).toEqual([`E0982 ${message}`]);
    });
  });
});
