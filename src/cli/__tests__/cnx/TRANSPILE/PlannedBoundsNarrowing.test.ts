/**
 * ADR-044 (#2602): every store into a bounded place narrows its value into
 * the place's bounds. 2.1 folds each stored value at the place's type, 2.2
 * plans a helper for each one known only at run time, and 2.3 calls it.
 * These run the whole transpile, so they fail if a store is skipped, or if
 * a helper is planned and never called.
 */
import { describe, it, expect } from "vitest";
import Transpiler from "../../../Transpiler";
import NodeFileSystem from "../../../../cnx/PARSE/1-Discover/NodeFileSystem";

async function generate(source: string): Promise<string> {
  const transpiler = new Transpiler(
    { input: "", outDir: "", noCache: true, target: "host" },
    NodeFileSystem.instance,
  );
  const result = await transpiler.transpile({ kind: "source", source });
  expect(result.errors.map((e) => e.message)).toEqual([]);
  return result.files[0]?.code ?? "";
}

const PLACES = [
  "mut clamp(0, 100) u8 percentage <- 0;",
  "mut wrap(10, 20) u8 circle <- 20;",
  "mut wrap(0, 9) u8[4] digits <- [0*];",
  "struct Mixer {\n    clamp(0, 100) u8 level;\n    u8 tag;\n}",
  "mut Mixer mixer <- { level: 5, tag: 1 };",
].join("\n");

describe("2.2 narrows every store into a bounded place", () => {
  it("an assignment narrows into a variable's, an element's and a field's bounds", async () => {
    const code = await generate(
      `${PLACES}\nvoid f(u8 reading) {\n    percentage <- reading;\n    circle <- reading;\n    digits[1] <- reading;\n    mixer.level <- reading;\n}\n`,
    );
    expect(code).toContain(
      "percentage = cnx_clamp_bounds_u8(reading, 0U, 100U);",
    );
    expect(code).toContain("circle = cnx_wrap_bounds_u8(reading, 10U, 20U);");
    expect(code).toContain("digits[1] = cnx_wrap_bounds_u8(reading, 0U, 9U);");
    expect(code).toContain(
      "mixer.level = cnx_clamp_bounds_u8(reading, 0U, 100U);",
    );
    expect(code).toContain("static inline uint8_t cnx_clamp_bounds_u8(");
    expect(code).toContain("static inline uint8_t cnx_wrap_bounds_u8(");
  });

  it("an initializer narrows, element by element and field by field", async () => {
    const code = await generate(
      `${PLACES}\nu8 f(u8 reading, u8 k) {\n    clamp(0, 100) u8 local <- reading;\n    wrap(0, 9) u8[2] pair <- [reading, k];\n    Mixer m <- { level: reading, tag: 2 };\n    return local + pair[0] + m.level;\n}\n`,
    );
    expect(code).toContain(
      "const uint8_t local = cnx_clamp_bounds_u8(reading, 0U, 100U);",
    );
    expect(code).toContain(
      "{cnx_wrap_bounds_u8(reading, 0U, 9U), cnx_wrap_bounds_u8(k, 0U, 9U)}",
    );
    expect(code).toContain(
      ".level = cnx_clamp_bounds_u8(reading, 0U, 100U), .tag = 2U",
    );
  });

  it("a return narrows into the function's result bounds", async () => {
    const code = await generate(
      "clamp(0, 100) u8 percentOf(u8 raw) {\n    return raw;\n}\n",
    );
    expect(code).toContain("return cnx_clamp_bounds_u8(raw, 0U, 100U);");
  });

  it("a value fixed at compile time is written as it is", async () => {
    const code = await generate(
      `${PLACES}\nvoid f() {\n    percentage <- 40;\n    circle <- 15;\n}\n`,
    );
    expect(code).toContain("percentage = 40U;");
    expect(code).toContain("circle = 15U;");
    expect(code).toContain(".level = 5U, .tag = 1U");
    expect(code).not.toContain("_bounds_");
  });

  it("a read of a place inside the bounds is not narrowed again", async () => {
    const code = await generate(
      `${PLACES}\nmut clamp(0, 100) u8 other <- 0;\nmut wrap(20, 30) u8 outside <- 20;\nclamp(0, 100) u8 fraction(u8 raw) {\n    return raw;\n}\nvoid f(u8 raw) {\n    percentage <- other;\n    percentage <- fraction(raw);\n    circle <- outside;\n}\n`,
    );
    expect(code).toContain("percentage = other;");
    expect(code).toContain("percentage = fraction(raw);");
    expect(code).toContain("circle = cnx_wrap_bounds_u8(outside, 10U, 20U);");
  });

  it("a parameter and an operation are narrowed, until they narrow themselves", async () => {
    const code = await generate(
      `${PLACES}\nmut clamp(0, 100) u8 other <- 0;\nvoid f(clamp(0, 100) u8 given) {\n    percentage <- given;\n    percentage <- other + other;\n}\n`,
    );
    expect(code).toContain(
      "percentage = cnx_clamp_bounds_u8(given, 0U, 100U);",
    );
    expect(code).toContain(
      "percentage = cnx_clamp_bounds_u8(cnx_clamp_add_u8(other, other), 0U, 100U);",
    );
  });

  it("a signed bound at the type's minimum is spelled with its limit macro", async () => {
    const code = await generate(
      "mut clamp(-128, 0) i8 low <- 0;\nvoid f(i8 v) {\n    low <- v;\n}\n",
    );
    expect(code).toContain("low = cnx_clamp_bounds_i8(v, INT8_MIN, 0);");
  });
});
