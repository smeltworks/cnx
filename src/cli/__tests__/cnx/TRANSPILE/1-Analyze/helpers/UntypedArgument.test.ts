/**
 * ADR-024 "Positions without a destination": an argument behind `...` is
 * evaluated at the widest of its typed operands, or at `i32` beside none, and
 * every plain number in it takes that type and must fit it. 2.1 decides the
 * type once (`IEvaluations.untypedArguments`); E0868 and the `U` both read it.
 */
import { describe, it, expect } from "vitest";
import Transpiler from "../../../../../Transpiler";
import NodeFileSystem from "../../../../../../cnx/PARSE/1-Discover/NodeFileSystem";

/** What cnx says about `argument` behind `printf`'s format, or writes for it */
async function answer(argument: string): Promise<string> {
  const transpiler = new Transpiler(
    { input: "", outDir: "", noCache: true },
    NodeFileSystem.instance,
  );
  const result = await transpiler.transpile({
    kind: "source",
    source: [
      "#pragma target host",
      "#include <stdio.h>",
      "i32 one <- 1;",
      "void show(bool flag, u32 count, i32 low, u8 small, i64 wide, f32 real) {",
      `    i32 length <- printf("%lld", ${argument});`,
      "    if (length = 0) { return; }",
      "}",
      "",
    ].join("\n"),
  });
  const [error] = result.errors;
  if (error !== undefined) return error.message;
  const code = result.files[0]?.code ?? "";
  return /printf\("%lld", (.*)\);/.exec(code)?.[1] ?? "not written";
}

describe("a plain number in an argument no parameter types", () => {
  it.each([
    // MISRA C:2012 Rule 10.4: unsigned beside unsigned
    [
      "(flag = true) ? 4000000000 : count",
      "(flag == true) ? 4000000000U : count",
    ],
    ["(flag = true) ? count : 1", "(flag == true) ? count : 1U"],
    ["count & 0xFF", "count & 0xFFU"],
    ["(flag = true) ? 4000000000u32 : 1", "(flag == true) ? 4000000000U : 1U"],
    // and signed beside signed
    ["(flag = true) ? 4000000000 : wide", "(flag == true) ? 4000000000 : wide"],
    ["(flag = true) ? low : 1", "(flag == true) ? low : 1"],
  ])("takes the type beside it: %s", async (argument, code) => {
    expect(await answer(argument)).toBe(code);
  });

  it.each([
    ["17", "17"],
    ["-2147483648", "(int32_t)INT32_MIN"],
    ["4000000000u32", "4000000000U"],
    ["18446744073709551615u64", "18446744073709551615ULL"],
    ["(u32)4000000000", "(uint32_t)4000000000U"],
    [
      "(i64)((flag = true) ? 4000000000 : -1)",
      "(int64_t)((flag == true) ? 4000000000 : -1)",
    ],
    ["(i64)(4000000000 + 4000000000)", "(int64_t)(8000000000)"],
  ])("is an i32, or what is written on it: %s", async (argument, code) => {
    expect(await answer(argument)).toBe(code);
  });

  it.each([
    ["1.5", "1.5"],
    ["real * 2.0", "real * 2.0"],
    // the float types the number
    ["real * 4000000000", "real * 4000000000"],
    ["'A'", "'A'"],
    ["true", "true"],
    ["EOF", "EOF"],
  ])("leaves what is no integer number alone: %s", async (argument, code) => {
    expect(await answer(argument)).toBe(code);
  });

  it.each([
    ["4000000000", "4000000000", "i32"],
    ["0xDEADBEEF", "0xDEADBEEF", "i32"],
    ["-4000000000", "-4000000000", "i32"],
    ["(flag = true) ? 4000000000 : 1", "4000000000", "i32"],
    ["(flag = true) ? 4000000000 : -1", "4000000000", "i32"],
    ["(flag = true) ? 4000000000 : (i32)1", "4000000000", "i32"],
    ["(flag = true) ? 4000000000 : one", "4000000000", "i32"],
    ["(flag = true) ? 4000000000 : low", "4000000000", "i32"],
    ["low + 4000000000", "4000000000", "i32"],
    ["small + 300", "300", "u8"],
  ])("is E0868 where it does not fit: %s", async (argument, value, type) => {
    expect(await answer(argument)).toContain(
      `error[E0868]: Value ${value} exceeds ${type} range`,
    );
  });

  it("is E0910 where the numbers alone overflow", async () => {
    expect(await answer("2147483647 + 1")).toContain("error[E0910]");
  });
});
