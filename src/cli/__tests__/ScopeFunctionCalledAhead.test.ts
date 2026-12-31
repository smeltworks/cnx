import { describe, expect, it } from "vitest";
import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import ScopeText from "../../cnx/TRANSPILE/3-Render/codegen/helpers/ScopeText";
import type ITranspilerResult from "../types/ITranspilerResult";

/**
 * #2275 (ADR-030): a function of a scope is called from anywhere in the scope,
 * and a chain of calls that leads back to its start is an E0423. Through a
 * real run, so the call 2.1 judges and the call the C makes are the one 1.4
 * settled.
 */
describe("a function of a scope called from above it (#2275)", () => {
  function transpile(source: string): Promise<ITranspilerResult> {
    return new Transpiler(
      { input: "", outDir: "", target: "host" },
      NodeFileSystem.instance,
    ).transpile({
      kind: "source",
      source,
      sourcePath: "/virtual/ahead.cnx",
      workingDir: "/virtual",
    });
  }

  const messagesOf = (result: ITranspilerResult): string[] =>
    result.errors.map((error) => error.message);

  const codeOf = (result: ITranspilerResult): string => result.files[0].code;

  it("accepts the call, and declares the private callee above every function of the scope", async () => {
    const result = await transpile(
      [
        "scope Motor {",
        "    public u32 run() {",
        "        return helper();",
        "    }",
        "    private u32 helper() {",
        "        return deeper();",
        "    }",
        "    private u32 deeper() {",
        "        return 2;",
        "    }",
        "}",
      ].join("\n"),
    );

    expect(messagesOf(result)).toEqual([]);
    const code = codeOf(result);
    const declared = code.indexOf("static uint32_t Motor__deeper(void);");
    const called = code.indexOf("return Motor__deeper();");
    const defined = code.indexOf("static uint32_t Motor__deeper(void) {");
    expect(declared).toBeGreaterThanOrEqual(0);
    expect(called).toBeGreaterThan(declared);
    expect(defined).toBeGreaterThan(called);
    expect(code).toContain(ScopeText.PRIVATE_PROTOTYPES_NOTE);
  });

  it("leaves a scope whose callee is public as written: its header declares the function", async () => {
    const result = await transpile(
      [
        "scope Motor {",
        "    public u32 run() {",
        "        return helper();",
        "    }",
        "    public u32 helper() {",
        "        return 2;",
        "    }",
        "}",
      ].join("\n"),
    );

    expect(messagesOf(result)).toEqual([]);
    expect(codeOf(result)).not.toContain("ADR-016");
    expect(codeOf(result)).toContain("return Motor__helper();");
  });

  it("calls the scope's function, not a global of its name defined above (#2909)", async () => {
    const result = await transpile(
      [
        "u32 helper() {",
        "    return 8;",
        "}",
        "scope Motor {",
        "    public u32 run() {",
        "        return helper();",
        "    }",
        "    public u32 viaGlobal() {",
        "        return global.helper();",
        "    }",
        "    private u32 helper() {",
        "        return 2;",
        "    }",
        "}",
      ].join("\n"),
    );

    expect(messagesOf(result)).toEqual([]);
    expect(codeOf(result)).toMatch(
      /Motor__run\(void\) \{\s+return Motor__helper\(\);/,
    );
    expect(codeOf(result)).toMatch(
      /Motor__viaGlobal\(void\) \{\s+return helper\(\);/,
    );
  });

  it("rejects a call from outside the scope, above the function, as one before definition", async () => {
    const result = await transpile(
      [
        "u32 early() {",
        "    return Motor.helper();",
        "}",
        "scope Motor {",
        "    public u32 helper() {",
        "        return 2;",
        "    }",
        "}",
      ].join("\n"),
    );

    expect(messagesOf(result)).toEqual([
      "error[E0422]: function 'Motor.helper' called before definition",
    ]);
  });

  it("rejects each call of a chain that leads back to its start, naming the rest of it", async () => {
    const result = await transpile(
      [
        "scope Motor {",
        "    public u32 start(u32 n) {",
        "        return ramp(n);",
        "    }",
        "    public u32 ramp(u32 n) {",
        "        return this.start(n);",
        "    }",
        "}",
      ].join("\n"),
    );

    expect(messagesOf(result)).toEqual([
      "error[E0423]: recursive call to 'ramp' is forbidden: 'Motor.ramp' calls 'Motor.start' (MISRA C:2012 Rule 17.2)",
      "error[E0423]: recursive call to 'this.start' is forbidden: 'Motor.start' calls 'Motor.ramp' (MISRA C:2012 Rule 17.2)",
    ]);
  });

  it("words a function that calls itself as before, under a global of its name too (#2909)", async () => {
    const result = await transpile(
      [
        "u32 again() {",
        "    return 1;",
        "}",
        "scope Motor {",
        "    public u32 again() {",
        "        return again();",
        "    }",
        "}",
      ].join("\n"),
    );

    expect(messagesOf(result)).toEqual([
      "error[E0423]: recursive call to 'again' is forbidden (MISRA C:2012 Rule 17.2)",
    ]);
  });
});
