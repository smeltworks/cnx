import { describe, expect, it } from "vitest";
import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import ScopeText from "../../cnx/TRANSPILE/3-Render/codegen/helpers/ScopeText";
import type ITranspilerResult from "../types/ITranspilerResult";

/**
 * #2275 (ADR-016): a scope is written once, from every block of it: its
 * types, its variables, then its functions, private before public. So a
 * declaration of a scope names any type of it. Through a real run, so where
 * 2.2 planned the scope is where the C has it.
 */
describe("the functions of a scope, written last (#2275)", () => {
  function transpile(...lines: string[]): Promise<ITranspilerResult> {
    return new Transpiler(
      { input: "", outDir: "", target: "host" },
      NodeFileSystem.instance,
    ).transpile({
      kind: "source",
      source: lines.join("\n"),
      sourcePath: "/virtual/last.cnx",
      workingDir: "/virtual",
    });
  }

  const messagesOf = (result: ITranspilerResult): string[] =>
    result.errors.map((error) => error.message);

  const codeOf = (result: ITranspilerResult): string => result.files[0].code;

  /** Where each of `needles` is in `code`, which must hold them all */
  function placesOf(code: string, needles: readonly string[]): number[] {
    const places = needles.map((needle) => code.indexOf(needle));
    expect(
      needles.filter((_needle, index) => places[index] === -1),
      "every line is in the C",
    ).toEqual([]);
    return places;
  }

  const inOrder = (places: readonly number[]): boolean =>
    places.every((place, index) => index === 0 || place > places[index - 1]);

  it("writes a block's types, then its variables, then its private functions, then its public ones", async () => {
    const result = await transpile(
      "scope Motor {",
      "    public u32 run() {",
      "        return trim() + limit;",
      "    }",
      "    private u32 trim() {",
      "        return 1;",
      "    }",
      "    public mut u32 limit <- 4;",
      "    public u32 stop() {",
      "        return 0;",
      "    }",
      "    struct Gear {",
      "        u32 teeth;",
      "    }",
      "}",
    );

    expect(messagesOf(result)).toEqual([]);
    const code = codeOf(result);
    expect(
      inOrder(
        placesOf(code, [
          "/* Scope: Motor */",
          "} Motor__Gear;",
          ScopeText.PRIVATE_PROTOTYPES_NOTE,
          "static uint32_t Motor__trim(void);",
          "Motor__limit = 4U;",
          "static uint32_t Motor__trim(void) {",
          "uint32_t Motor__run(void) {",
          "uint32_t Motor__stop(void) {",
        ]),
      ),
    ).toBe(true);
    // One block is the scope as it was declared: no note says it was joined
    expect(code).not.toContain(ScopeText.MERGED_NOTE);
    expect(code.split("/* Scope: Motor */")).toHaveLength(2);
  });

  it("writes every block of a scope as one where its last block stands, with the note that says why", async () => {
    const result = await transpile(
      "scope Motor {",
      "    public u32 run() {",
      "        return limit;",
      "    }",
      "}",
      "u32 between() {",
      "    return Motor.run();",
      "}",
      "scope Motor {",
      "    public mut u32 limit <- 4;",
      "    private u32 trim() {",
      "        return 1;",
      "    }",
      "}",
      "u32 after() {",
      "    return 2;",
      "}",
    );

    expect(messagesOf(result)).toEqual([]);
    const code = codeOf(result);
    expect(
      inOrder(
        placesOf(code, [
          "uint32_t between(void) {",
          "/* Scope: Motor */",
          ScopeText.MERGED_NOTE,
          "static uint32_t Motor__trim(void);",
          "Motor__limit = 4U;",
          "static uint32_t Motor__trim(void) {",
          "uint32_t Motor__run(void) {",
          "uint32_t after(void) {",
        ]),
      ),
    ).toBe(true);
    expect(code.split("/* Scope: Motor */")).toHaveLength(2);
    expect(code.split(ScopeText.MERGED_NOTE)).toHaveLength(2);
  });

  it("writes a variable of a later block above the functions of an earlier one", async () => {
    const result = await transpile(
      "scope Motor {",
      "    public u32 run() {",
      "        return limit;",
      "    }",
      "}",
      "scope Motor {",
      "    public mut u32 limit <- 4;",
      "}",
    );

    expect(messagesOf(result)).toEqual([]);
    expect(
      inOrder(
        placesOf(codeOf(result), [
          "/* Scope: Motor */",
          "Motor__limit = 4U;",
          "Motor__run(void) {",
        ]),
      ),
    ).toBe(true);
  });

  it("keeps the comments above the first block above the scope, and those above a later block above its first line", async () => {
    const result = await transpile(
      "// The first block",
      "scope Motor {",
      "    public u32 run() {",
      "        return limit;",
      "    }",
      "}",
      "// The second block",
      "scope Motor {",
      "    public mut u32 limit <- 4;",
      "}",
    );

    expect(messagesOf(result)).toEqual([]);
    expect(
      inOrder(
        placesOf(codeOf(result), [
          "// The first block",
          "/* Scope: Motor */",
          ScopeText.MERGED_NOTE,
          "// The second block",
          "Motor__limit = 4U;",
          "uint32_t Motor__run(void) {",
        ]),
      ),
    ).toBe(true);
  });

  it("declares a private function above a variable of its scope that holds its address, wherever the scope declares it", async () => {
    const result = await transpile(
      "struct Hook {",
      "    Latch.onTrip handler;",
      "}",
      "scope Latch {",
      "    public void onTrip() {",
      "    }",
      "    Hook armed <- { handler: quiet };",
      "    public void fire() {",
      "        armed.handler();",
      "    }",
      "}",
      "scope Latch {",
      "    private void quiet() {",
      "    }",
      "}",
    );

    expect(messagesOf(result)).toEqual([]);
    expect(
      inOrder(
        placesOf(codeOf(result), [
          "static void Latch__quiet(void);",
          "Latch__armed =",
          "static void Latch__quiet(void) {",
        ]),
      ),
    ).toBe(true);
  });

  it("lets the body of a function name a type its scope declares below it, in its block or a later one", async () => {
    const result = await transpile(
      "scope Motor {",
      "    public u32 run() {",
      "        Gear gear <- { teeth: 3 };",
      "        Shaft shaft <- { turns: 4 };",
      "        return gear.teeth + shaft.turns;",
      "    }",
      "    struct Gear {",
      "        u32 teeth;",
      "    }",
      "}",
      "scope Motor {",
      "    struct Shaft {",
      "        u32 turns;",
      "    }",
      "}",
    );

    expect(messagesOf(result)).toEqual([]);
    expect(
      inOrder(
        placesOf(codeOf(result), [
          "} Motor__Gear;",
          "} Motor__Shaft;",
          "Motor__Gear gear =",
        ]),
      ),
    ).toBe(true);
  });

  it("lets a signature, a variable and a field name a type declared below them, and writes each struct after the structs it holds", async () => {
    const result = await transpile(
      "scope Motor {",
      "    private Gear pick() {",
      "        Gear gear <- { teeth: 3 };",
      "        return gear;",
      "    }",
      "    Gear spare <- { teeth: 4 };",
      "    struct Train {",
      "        Gear first;",
      "    }",
      "    struct Gear {",
      "        u32 teeth;",
      "    }",
      "    public u32 teeth() {",
      "        Train train <- { first: pick() };",
      "        return train.first.teeth + spare.teeth;",
      "    }",
      "}",
    );

    expect(messagesOf(result)).toEqual([]);
    expect(
      inOrder(
        placesOf(codeOf(result), [
          "} Motor__Gear;",
          "} Motor__Train;",
          "static Motor__Gear Motor__pick(void);",
          "Motor__Gear Motor__spare =",
          "static Motor__Gear Motor__pick(void) {",
        ]),
      ),
    ).toBe(true);
  });

  it("writes the enums and bitmaps of a scope above its structs, so the first struct of a run names one declared below it", async () => {
    const result = await transpile(
      "scope Motor {",
      "    private struct Train {",
      "        Mode mode;",
      "        Flags flags;",
      "    }",
      "    private bitmap8 Flags {",
      "        hot,",
      "        spare[7]",
      "    }",
      "    private enum Mode { IDLE, RUN }",
      "    public u32 mode() {",
      "        Train train <- { mode: Mode.RUN, flags: 0 };",
      "        return (train.mode = Mode.RUN) ? 1 : 0;",
      "    }",
      "}",
    );

    expect(messagesOf(result)).toEqual([]);
    expect(
      inOrder(
        placesOf(codeOf(result), [
          "} Motor__Mode;",
          "Motor__Flags;",
          "} Motor__Train;",
          "uint32_t Motor__mode(void) {",
        ]),
      ),
    ).toBe(true);
  });

  it("refuses the structs of a scope that hold each other, at each field on the way round", async () => {
    const result = await transpile(
      "scope Motor {",
      "    struct Train {",
      "        Gear first;",
      "    }",
      "    struct Gear {",
      "        Train train;",
      "    }",
      "    struct Shaft {",
      "        Train train;",
      "    }",
      "}",
    );

    expect(messagesOf(result)).toEqual([
      "error[E0426]: type 'Gear' is not defined here: 'Motor.Train' holds 'Motor.Gear', which holds 'Motor.Train' (ADR-030: a type cannot hold itself)",
      "error[E0426]: type 'Train' is not defined here: 'Motor.Gear' holds 'Motor.Train', which holds 'Motor.Gear' (ADR-030: a type cannot hold itself)",
    ]);
    expect(result.errors.map((error) => error.line)).toEqual([3, 6]);
  });

  it("holds a function outside the scope to the types declared above it", async () => {
    const result = await transpile(
      "u32 outside() {",
      "    Motor.Gear gear <- { teeth: 3 };",
      "    return gear.teeth;",
      "}",
      "scope Motor {",
      "    public struct Gear {",
      "        u32 teeth;",
      "    }",
      "}",
    );

    expect(messagesOf(result)).toEqual([
      "error[E0426]: type 'Motor.Gear' is not defined here: it is used before its definition at line 6 (ADR-030: define before use)",
    ]);
  });
});
