import { describe, expect, it } from "vitest";
import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import ScopeText from "../../cnx/TRANSPILE/3-Render/codegen/helpers/ScopeText";
import type ITranspilerResult from "../types/ITranspilerResult";

/**
 * #2275 (ADR-016): a scope is written once, from every block of it: its
 * types, its variables, then its functions, private before public. So the
 * body of a function names any type of its scope. Through a real run, so
 * where 2.2 planned the scope is where the C has it.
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

  it("holds a signature, a variable and a field to the types declared above them", async () => {
    const result = await transpile(
      "scope Motor {",
      "    public Gear pick() {",
      "        Gear gear <- { teeth: 3 };",
      "        return gear;",
      "    }",
      "    Gear spare;",
      "    struct Train {",
      "        Gear first;",
      "    }",
      "    struct Gear {",
      "        u32 teeth;",
      "    }",
      "}",
    );

    const early =
      "type 'Gear' is not defined here: it is used before its definition at line 10 (ADR-030: define before use)";
    expect(messagesOf(result)).toEqual([
      `error[E0426]: ${early}`,
      `error[E0426]: ${early}`,
      `error[E0426]: ${early}`,
    ]);
    expect(result.errors.map((error) => error.line)).toEqual([2, 6, 8]);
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
