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
const answer = (argument: string): Promise<string> =>
  answerIn("i32", (value) => `printf("%lld", ${value})`, argument);

/** What cnx says about `value` as a variable's, or writes for it */
const landed = (type: string, value: string): Promise<string> =>
  answerIn(type, (written) => written, value);

async function answerIn(
  type: string,
  around: (value: string) => string,
  value: string,
): Promise<string> {
  const transpiler = new Transpiler(
    { input: "", outDir: "", noCache: true },
    NodeFileSystem.instance,
  );
  const result = await transpiler.transpile({
    kind: "source",
    source: [
      "#pragma target host",
      "#include <stdint.h>",
      "#include <stdio.h>",
      "i32 one <- 1;",
      "void show(bool flag, u32 count, i32 low, u8 small, i64 wide, f32 real, u32[4] list) {",
      `    ${type} result <- ${around(value)};`,
      "    if (result = 0) { return; }",
      "}",
      "",
    ].join("\n"),
  });
  const [error] = result.errors;
  if (error !== undefined) return error.message;
  const code = result.files[0]?.code ?? "";
  const written = / result = (.*);/.exec(code)?.[1] ?? "not written";
  const [before, after] = around("|").split("|");
  return written.slice(before.length, written.length - after.length);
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
    // #2768 review: with no object of the type, C types the ternary from
    // the numbers, and a 64-bit number may outrank an `int64_t`
    [
      "(flag = true) ? 4000000000u32 : 1",
      "(uint32_t)((flag == true) ? 4000000000U : 1U)",
    ],
    // and signed beside signed
    [
      "(flag = true) ? 4000000000 : wide",
      "(int64_t)((flag == true) ? 4000000000 : wide)",
    ],
    ["(flag = true) ? low : 1", "(flag == true) ? low : 1"],
  ])("takes the type beside it: %s", async (argument, code) => {
    expect(await answer(argument)).toBe(code);
  });

  it.each([
    ["17", "17"],
    ["-2147483648", "(int32_t)INT32_MIN"],
    // #2768: C's type for the digits is the target's, so a cast names cnx's
    ["4000000000u32", "(uint32_t)4000000000U"],
    ["18446744073709551615u64", "(uint64_t)18446744073709551615ULL"],
    ["5u8", "(uint8_t)5U"],
    ["-5i16", "(int16_t)-5"],
    // and C computes at `int` what operands narrower than it give
    ["(flag = true) ? small : 1", "(uint8_t)((flag == true) ? small : 1U)"],
    ["small & 0x0F", "(uint8_t)(small & 0x0FU)"],
    ["~small", "(uint8_t)~small"],
    ["small + 1", "cnx_clamp_add_u8(small, 1U)"],
    ["count + 1", "cnx_clamp_add_u32(count, 1U)"],
    ["small", "small"],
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

// glibc and newlib: `#define INT32_C(c) c`, and `#define UINT32_C(c) c ## U`
describe("a plain number in a macro's argument", () => {
  it.each([
    // MISRA C:2012 Rule 10.4: C puts the number where the macro stands
    ["u32", "count & INT32_C(255)", "count & INT32_C(255U)"],
    ["u32", "INT32_C(4000000000)", "INT32_C(4000000000U)"],
    ["i32", "low & INT32_C(3)", "low & INT32_C(3)"],
    ["u32", "(count & INT32_C(3)) | 1", "(count & INT32_C(3U)) | 1U"],
    ["u32", "INT32_C(INT32_C(5))", "INT32_C(INT32_C(5U))"],
    // a cast is where the value it encloses lands
    ["i32", "(i32)INT32_C(5)", "(int32_t)INT32_C(5)"],
    // the macro may narrow what it is passed
    ["u8", "small & INT32_C(300)", "small & INT32_C(300U)"],
    ["i64", "wide & INT32_C(4000000000)", "wide & INT32_C(4000000000)"],
    // a type the number names, or that stands beside it, is its own
    ["u32", "INT32_C(-3i32)", "INT32_C(-3)"],
    ["u32", "INT32_C(count & 3)", "INT32_C(count & 3U)"],
    // text
    ["u32", "UINT32_C(5)", "UINT32_C(5)"],
    // an argument of another call does not take the type this one lands in
    [
      "u32",
      'INT32_C(printf("%f", real * 5))',
      'INT32_C(printf("%f", real * 5))',
    ],
    // no integer's type is beside it, so none comes from further out
    [
      "u32",
      "(u32)((f32)INT32_C(-3))",
      "cnx_cast_sat_f32_u32(((float)INT32_C(-3)))",
    ],
    [
      "u32",
      "(u32)(real * INT32_C(-3))",
      "cnx_cast_sat_f32_u32((real * INT32_C(-3)))",
    ],
    // The operand beside it gives the sign, the wider destination the width
    ["u64", "count + INT32_C(5)", "cnx_clamp_add_u32(count, INT32_C(5ULL))"],
    ["u64", "count + 5", "cnx_clamp_add_u32(count, 5ULL)"],
    ["u32", "INT32_C(-3).total", "INT32_C(-3).total"],
    ["u32", "INT32_C(-3)[1]", "INT32_C(-3)[1U]"],
    // MISRA C:2012 Rules 10.1 and 10.4: C shifts and masks what a range reads
    ["u32", "INT32_C(5)[0, 8]", "((INT32_C(5U)) & 0xFFU)"],
    ["u32", "INT32_C(5)[4, 8]", "((INT32_C(5U) >> 4U) & 0xFFU)"],
    // an index has its own type
    ["u32", "list[INT32_C(1)]", "list[INT32_C(1U)]"],
    // no integer lands here
    ["f32", "INT32_C(5)", "INT32_C(5)"],
  ])("lands in a %s: %s", async (type, value, code) => {
    expect(await landed(type, value)).toBe(code);
  });

  it.each([
    // #2768 review: what a macro's text is typed as is not known, so the
    // operation is cast to the type it is evaluated at
    ["count & INT32_C(255)", "(uint32_t)(count & INT32_C(255U))"],
    ["INT32_C(5)", "INT32_C(5)"],
    ["INT32_C(count & 3)", "INT32_C(count & 3U)"],
    ["INT32_C(INT32_C(3) & count)", "INT32_C(INT32_C(3U) & count)"],
    ["UINT32_C(5)", "UINT32_C(5)"],
    ["real * INT32_C(4000000000)", "real * INT32_C(4000000000)"],
    ["(f32)INT32_C(4000000000)", "(float)INT32_C(4000000000)"],
  ])("stands behind `...`: %s", async (value, code) => {
    expect(await answer(value)).toBe(code);
  });

  it.each([
    ["u32", "INT32_C(-3)", "Negative value -3"],
    ["u32", "count & INT32_C(-3)", "Negative value -3"],
    ["u32", "(u32)INT32_C(-3)", "Negative value -3"],
    ["i32", "INT32_C(4000000000)", "exceeds i32 range"],
    ["u32", "INT32_C(small + 300)", "exceeds u8 range"],
    ["i32", "INT32_C(-3)[0, 8]", "Negative value -3"],
    // the cast is the place, though the value then lands in a wider one
    ["u64", "(u32)INT32_C(5000000000)", "exceeds u32 range"],
  ])("is E0868 in a %s: %s", async (type, value, message) => {
    const said = await landed(type, value);
    expect(said).toContain("error[E0868]");
    expect(said).toContain(message);
  });

  it.each([
    "(INT32_C(-3)) ? 1 : 0",
    "(flag && INT32_C(-3)) ? 1 : 0",
    "(!INT32_C(-3)) ? 1 : 0",
  ])("does not land where a ternary it chooses for does: %s", async (value) => {
    expect(await landed("u32", value)).toContain("error[E0702]");
  });

  it.each(["INT32_C(4000000000)", "INT32_C(INT32_C(4000000000))"])(
    "is E0868 past i32 behind `...`: %s",
    async (value) => {
      expect(await answer(value)).toContain("exceeds i32 range");
    },
  );
});
