/**
 * Which literals keep their `U` in an argument no parameter types (C11
 * 6.5.2.2p6). C calculates without a sign beside one, so a `U` that changes
 * a value on the way is a wrong program with no message.
 */
import { describe, it, expect } from "vitest";
import Transpiler from "../../../../Transpiler";
import NodeFileSystem from "../../../../../cnx/PARSE/1-Discover/NodeFileSystem";

/** What cnx writes behind `printf`'s format for `argument` */
async function written(argument: string): Promise<string | undefined> {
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
      "i32 below <- -1;",
      "void show(bool flag, u32 count, i32 low, wrap u32 turn) {",
      `    i32 length <- printf("%lld", ${argument});`,
      "    if (length = 0) { return; }",
      "}",
      "",
    ].join("\n"),
  });
  expect(result.errors.map((error) => error.message)).toEqual([]);
  return /printf\("%lld", (.*)\);/.exec(result.files[0]?.code ?? "")?.[1];
}

describe("a literal that only an unsigned type holds, behind `...`", () => {
  it.each([
    ["4000000000", "4000000000U"],
    ["(4000000000)", "(4000000000U)"],
    ["(u32)4000000000", "(uint32_t)4000000000U"],
    ["18446744073709551615", "18446744073709551615ULL"],
    ["4000000000 + 1", "4000000000U + 1"],
    ["4000000000 + turn", "4000000000U + turn"],
    ["(flag = true) ? 4000000000 : 1", "(flag == true) ? 4000000000U : 1"],
    [
      "(flag = true) ? 4000000000 : count",
      "(flag == true) ? 4000000000U : count",
    ],
    // A signed type, and a value both types hold
    [
      "(flag = true) ? 4000000000 : (i32)1",
      "(flag == true) ? 4000000000U : (int32_t)1",
    ],
    ["(flag = true) ? 4000000000 : one", "(flag == true) ? 4000000000U : one"],
    [
      "(i64)((flag = true) ? 4000000000 : 1)",
      "(int64_t)((flag == true) ? 4000000000U : 1)",
    ],
  ])("keeps its `U` in %s", async (argument, code) => {
    expect(await written(argument)).toBe(code);
  });

  it.each([
    // `-1` beside it would be 4294967295
    ["(flag = true) ? 4000000000 : -1", "(flag == true) ? 4000000000 : -1"],
    ["(flag = true) ? 4000000000 : low", "(flag == true) ? 4000000000 : low"],
    [
      "(flag = true) ? 4000000000 : (i32)-1",
      "(flag == true) ? 4000000000 : (int32_t)-1",
    ],
    [
      "(flag = true) ? 4000000000 : below",
      "(flag == true) ? 4000000000 : below",
    ],
    [
      "(i64)((flag = true) ? 4000000000 : -1)",
      "(int64_t)((flag == true) ? 4000000000 : -1)",
    ],
    // 32 bits do not hold the sum, nor any unsigned type a negative
    ["(i64)(4000000000 + 4000000000)", "(int64_t)(8000000000)"],
    ["-4000000000", "-4000000000"],
    ["-(4000000000)", "-(4000000000)"],
    ["-(4000000000 + 1)", "-(4000000001)"],
    ["~4000000000", "~4000000000"],
  ])("has none in %s, where it changes the value", async (argument, code) => {
    expect(await written(argument)).toBe(code);
  });
});
