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

async function transpiled(source: string) {
  const transpiler = new Transpiler(
    { input: "", outDir: "", noCache: true, target: "host" },
    NodeFileSystem.instance,
  );
  return transpiler.transpile({ kind: "source", source });
}

async function generate(source: string): Promise<string> {
  const result = await transpiled(source);
  expect(result.errors.map((e) => e.message)).toEqual([]);
  return result.files[0]?.code ?? "";
}

/** Each error a source is rejected with, as its line and message */
async function rejected(source: string): Promise<[number, string][]> {
  const result = await transpiled(source);
  return result.errors.map((e) => [e.line, e.message]);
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

  it("each link of a clamp operation is narrowed, and its store is not narrowed again", async () => {
    const code = await generate(
      `${PLACES}\nmut clamp(0, 100) u8 other <- 0;\nvoid f() {\n    percentage <- other + other - other;\n}\n`,
    );
    expect(code).toContain(
      "percentage = cnx_clamp_bounds_u8(cnx_clamp_sub_u8(cnx_clamp_bounds_u8(cnx_clamp_add_u8(other, other), 0U, 100U), other), 0U, 100U);",
    );
  });

  it("a reduced operation is narrowed again into a place of narrower bounds", async () => {
    const code = await generate(
      `${PLACES}\nmut clamp(0, 100) u8 other <- 0;\nmut clamp(0, 50) u8 half <- 0;\nvoid f() {\n    half <- other + other;\n}\n`,
    );
    expect(code).toContain(
      "half = cnx_clamp_bounds_u8(cnx_clamp_bounds_u8(cnx_clamp_add_u8(other, other), 0U, 100U), 0U, 50U);",
    );
  });

  it("a mix, and a bitwise operation, reduce nothing: only the store narrows", async () => {
    const code = await generate(
      `${PLACES}\nmut clamp(0, 100) u8 other <- 0;\nmut clamp(0, 50) u8 half <- 0;\nvoid f(u8 raw) {\n    half <- other + raw;\n    percentage <- other | other;\n}\n`,
    );
    expect(code).toContain(
      "half = cnx_clamp_bounds_u8(cnx_clamp_add_u8(other, raw), 0U, 50U);",
    );
    expect(code).toContain(
      "percentage = cnx_clamp_bounds_u8(other | other, 0U, 100U);",
    );
  });

  it("a wrap operation computes each link's exact value in its helper", async () => {
    const code = await generate(
      "mut wrap(0, 9) u8 digit <- 0;\nmut wrap(10, 20) u64 big <- 10;\nvoid f() {\n    digit <- digit - 1;\n    big <- big * big - big;\n}\n",
    );
    expect(code).toContain(
      "digit = cnx_wrap_bounds_sub_u8(digit, 1U, 0U, 9U);",
    );
    expect(code).toContain(
      "big = cnx_wrap_bounds_sub_u64(cnx_wrap_bounds_mul_u64(big, big, 10ULL, 20ULL), big, 10ULL, 20ULL);",
    );
    expect(code).toContain(
      "static inline uint8_t cnx_wrap_bounds_sub_u8(uint8_t a, uint8_t b, uint8_t low, uint8_t high)",
    );
    expect(code).toContain("const int32_t value = (int32_t)a - (int32_t)b;");
    expect(code).toContain(
      "static inline uint64_t cnx_wrap_bounds_mul_u64(uint64_t a, uint64_t b, uint64_t low, uint64_t high)",
    );
  });

  // `x op<- v` is `x <- x op v` (ADR-044): one decision, so one C value
  it("a compound write is its expanded form's value", async () => {
    const pairs: readonly [string, string][] = [
      ["circle -<- 1", "circle <- circle - 1"],
      ["circle +<- reading", "circle <- circle + reading"],
      ["circle |<- 8", "circle <- circle | 8"],
      ["percentage *<- 2", "percentage <- percentage * 2"],
      ["percentage +<- level", "percentage <- percentage + level"],
    ];
    for (const [compound, expanded] of pairs) {
      const body = (write: string) =>
        `${PLACES}\nvoid f(u8 reading, clamp(0, 100) u8 level) {\n    ${write};\n}\n`;
      const written = (code: string) =>
        /\n {4}((?:circle|percentage) = .*;)\n/.exec(code)?.[1];
      const ofCompound = written(await generate(body(compound)));
      expect(ofCompound).toBeDefined();
      expect(ofCompound).toBe(written(await generate(body(expanded))));
    }
  });

  it("a compound write reduces into its place's bounds, or is narrowed into them", async () => {
    const code = await generate(
      `${PLACES}\nvoid f(u8 reading, u8 i) {\n    circle -<- 1;\n    circle +<- reading;\n    digits[i] -<- 1;\n    mixer.level |<- 1;\n}\n`,
    );
    expect(code).toContain(
      "circle = cnx_wrap_bounds_sub_u8(circle, 1U, 10U, 20U);",
    );
    expect(code).toContain(
      "circle = cnx_wrap_bounds_u8(cnx_clamp_add_u8(circle, reading), 10U, 20U);",
    );
    expect(code).toContain(
      "digits[i] = cnx_wrap_bounds_sub_u8(digits[i], 1U, 0U, 9U);",
    );
    expect(code).toContain(
      "mixer.level = cnx_clamp_bounds_u8(mixer.level | 1U, 0U, 100U);",
    );
  });

  it("a cast that names bounds narrows its value into them", async () => {
    const code = await generate(
      `${PLACES}\nu8 f(u8 raw) {\n    return (clamp(0, 100) u8)raw;\n}\nu8 g(u8 raw) {\n    return (wrap(0, 9) u8)raw;\n}\n`,
    );
    expect(code).toContain(
      "return cnx_clamp_bounds_u8((uint8_t)raw, 0U, 100U);",
    );
    expect(code).toContain("return cnx_wrap_bounds_u8((uint8_t)raw, 0U, 9U);");
  });

  it("a cast's bounds are trusted by the store it is written to", async () => {
    const code = await generate(
      `${PLACES}\nvoid f(u8 raw) {\n    percentage <- (clamp(0, 100) u8)raw;\n    circle <- (wrap(10, 20) u8)raw;\n    percentage <- (wrap(10, 20) u8)raw;\n}\n`,
    );
    // narrowed once, by the cast
    expect(code).toContain(
      "percentage = cnx_clamp_bounds_u8((uint8_t)raw, 0U, 100U);",
    );
    expect(code).toContain(
      "circle = cnx_wrap_bounds_u8((uint8_t)raw, 10U, 20U);",
    );
    // 10 to 20 lies inside 0 to 100
    expect(code).toContain(
      "percentage = cnx_wrap_bounds_u8((uint8_t)raw, 10U, 20U);",
    );
  });

  it("a bare cast keeps its operand's bounds; a cast that names a modifier does not", async () => {
    const code = await generate(
      `${PLACES}\nmut clamp(0, 100) u16 wide <- 0;\nmut clamp(0, 1000) u16 wider <- 0;\nvoid f(u16 raw) {\n    wide <- (u16)percentage;\n    wide <- (clamp u16)percentage;\n    wide <- (u16)wider;\n}\n`,
    );
    expect(code).toContain("wide = (uint16_t)percentage;");
    expect(code).toContain(
      "wide = cnx_clamp_bounds_u16((uint16_t)percentage, 0U, 100U);",
    );
    expect(code).toContain(
      "wide = cnx_clamp_bounds_u16((uint16_t)wider, 0U, 100U);",
    );
  });

  it("a bounded parameter passed by value is narrowed on entry, and its body reads the narrowed local", async () => {
    const code = await generate(
      `${PLACES}\nvoid f(clamp(0, 100) u8 given, wrap(1, 12) u8 month, u8 plain) {\n    percentage <- given;\n    digits[0] <- month[0, 3];\n    mixer.tag <- plain;\n}\n`,
    );
    expect(code).toContain(
      "void f(const uint8_t given, const uint8_t month, const uint8_t plain) {",
    );
    expect(code).toContain(
      "const uint8_t cnx_narrowed_given = cnx_clamp_bounds_u8(given, 0U, 100U);",
    );
    expect(code).toContain(
      "const uint8_t cnx_narrowed_month = cnx_wrap_bounds_u8(month, 1U, 12U);",
    );
    // the store trusts the narrowed local, which lies inside 0 to 100
    expect(code).toContain("percentage = cnx_narrowed_given;");
    expect(code).toContain("cnx_narrowed_month) & 0x7U");
    // an unbounded parameter is read as it was passed
    expect(code).toContain("mixer.tag = plain;");
    expect(code).not.toContain("cnx_narrowed_plain");
  });

  it("a parameter the body never reads, or passes by address, is not narrowed on entry", async () => {
    const code = await generate(
      `${PLACES}\nvoid unread(clamp(0, 100) u8 given) {\n}\nvoid byAddress(mut clamp(0, 100) u8 written) {\n    written <- 5;\n}\n`,
    );
    expect(code).not.toContain("cnx_narrowed_");
  });

  // #2817: a `mut` C string's local comes from the same plan, under a comment
  // of its own
  it("a bounded parameter is narrowed beside a `mut` C string that is copied", async () => {
    const code = await generate(
      `${PLACES}\ncstring louder <- "louder";\nvoid onNote(mut cstring unread) {\n}\nmut onNote handler <- onNote;\nvoid f(mut cstring name, clamp(0, 100) u8 given) {\n    percentage <- given;\n    name <- louder;\n}\n`,
    );
    expect(code).toContain(
      [
        "narrowed copy. */",
        "    const uint8_t cnx_narrowed_given = cnx_clamp_bounds_u8(given, 0U, 100U);",
        "    /* MISRA C:2012 Rule 17.8: each `mut` C string parameter copied into a local on entry (the body can point it at another string, and a function should not modify its own parameter). */",
        "    const char* cnx_copied_name = name;",
        "    percentage = cnx_narrowed_given;",
        "    cnx_copied_name = louder;",
      ].join("\n"),
    );
    // one its body never names is given no local
    expect(code).not.toContain("cnx_copied_unread");
  });

  it("a signed bound at the type's minimum is spelled with its limit macro", async () => {
    const code = await generate(
      "mut clamp(-128, 0) i8 low <- 0;\nvoid f(i8 v) {\n    low <- v;\n}\n",
    );
    expect(code).toContain("low = cnx_clamp_bounds_i8(v, INT8_MIN, 0);");
  });

  // ADR-051: `safe_div(out, n, d, k)` is `out <- n / d`, or `out <- k`
  it("a safe division reduces into its operands' bounds, narrows into its output's, and narrows its default", async () => {
    const code = await generate(
      `${PLACES}
mut clamp(0, 5) u8 small <- 0;
void f(u8 raw, u8 by) {
    bool shared <- safe_div(circle, circle, circle, 10);
    bool other <- safe_mod(small, circle, circle, 0);
    bool plain <- safe_div(percentage, raw, by, raw);
    if (shared = other) {
        circle <- 10;
    }
    if (plain = true) {
        circle <- 20;
    }
}
`,
    );
    expect(code).toContain(
      "cnx_safe_div_u8_wrap_bounds(&circle, circle, circle, 10, 10U, 20U)",
    );
    expect(code).toContain(
      "cnx_safe_mod_u8_wrap_bounds_into_clamp_bounds(&small, circle, circle, 0, 10U, 20U, 0U, 5U)",
    );
    expect(code).toContain(
      "cnx_safe_div_u8_into_clamp_bounds(&percentage, raw, by, cnx_clamp_bounds_u8(raw, 0U, 100U), 0U, 100U)",
    );
    expect(code).toContain(
      "*output = cnx_wrap_bounds_div_u8(numerator, divisor, low, high);",
    );
  });

  it("a write of part of a bounded place narrows the whole value it stores", async () => {
    const code = await generate(
      `${PLACES}\nvoid f(bool on, u8 nibble, u16 pair) {\n    percentage[7] <- on;\n    circle[0, 4] <- nibble;\n    digits[0, 2] <- pair;\n}\n`,
    );
    expect(code).toContain(
      "percentage = cnx_clamp_bounds_u8((uint8_t)((percentage & ~(1U << 7)) | ((on ? 1U : 0U) << 7)), 0U, 100U);",
    );
    expect(code).toContain(
      "circle = cnx_wrap_bounds_u8((uint8_t)((circle & ~(0xFU << 0)) | ((nibble & 0xFU) << 0)), 10U, 20U);",
    );
    expect(code).toMatch(
      /digits\[1\] = cnx_wrap_bounds_u8\(\(uint8_t\)\(cnx_tmp\d+ >> 8U\), 0U, 9U\);/,
    );
  });

  it("a whole array copied into a bounded array is narrowed element by element", async () => {
    const code = await generate(
      `${PLACES}
mut u8[4] raw <- [0*];
u8[4] filled(u8 v) {
    return [v, v, v, v];
}
wrap(0, 9) u8[4] bounded(u8[4] values) {
    return values;
}
u8 f(u8 v) {
    digits <- raw;
    wrap(0, 9) u8[4] local <- raw;
    wrap(0, 9) u8[4] fromCall <- filled(v);
    return local[0] + fromCall[0];
}
`,
    );
    expect(code).toMatch(
      /digits\[(cnx_tmp\d+)\] = cnx_wrap_bounds_u8\(raw\[\1\], 0U, 9U\);/,
    );
    expect(code).toMatch(
      /local\[(cnx_tmp\d+)\] = cnx_wrap_bounds_u8\(raw\[\1\], 0U, 9U\);/,
    );
    expect(code).toMatch(
      /fromCall\[(cnx_tmp\d+)\] = cnx_wrap_bounds_u8\(cnx_tmp\d+\[\1\], 0U, 9U\);/,
    );
    expect(code).toMatch(
      /cnx_return\[(cnx_tmp\d+)\] = cnx_wrap_bounds_u8\(values\[\1\], 0U, 9U\);/,
    );
  });

  it("a negation of a signed bounded operand reduces into its bounds", async () => {
    const code = await generate(
      "mut clamp(-10, 5) i8 level <- 0;\nmut wrap(-10, 5) i8 swing <- 0;\nvoid f() {\n    level <- -level;\n    swing <- -swing;\n}\n",
    );
    expect(code).toContain(
      "cnx_clamp_bounds_i8(cnx_clamp_neg_i8(level), (-10), 5)",
    );
    expect(code).toContain("cnx_wrap_bounds_sub_i8(0, swing, (-10), 5)");
  });

  it("a string given a bounded array is copied in, each character narrowed", async () => {
    const code = await generate(
      `struct Label {
    clamp(65, 90) u8[4] letters;
}
mut clamp(65, 90) u8[4] upper <- [65*];
clamp(65, 90) u8[4] shouted() {
    return "aZ";
}
u8 f() {
    upper <- "aZ";
    clamp(32, 126) u8[4] text <- "hi";
    Label label <- { letters: "AB" };
    return text[0] + label.letters[0];
}
`,
    );
    expect(code).toMatch(
      /upper\[(cnx_tmp\d+)\] = cnx_clamp_bounds_u8\(cnx_tmp\d+\[\1\], 65U, 90U\);/,
    );
    expect(code).toMatch(
      /text\[(cnx_tmp\d+)\] = cnx_clamp_bounds_u8\(cnx_tmp\d+\[\1\], 32U, 126U\);/,
    );
    expect(code).toContain(".letters = { 0 }");
    expect(code).toMatch(
      /cnx_tmp\d+\.letters\[(cnx_tmp\d+)\] = cnx_clamp_bounds_u8\(cnx_tmp\d+\[\1\], 65U, 90U\);/,
    );
    expect(code).toMatch(
      /cnx_return\[(cnx_tmp\d+)\] = cnx_clamp_bounds_u8\(cnx_tmp\d+\[\1\], 65U, 90U\);/,
    );
    expect(code).not.toContain('cnx_clamp_bounds_u8("');
  });

  it("a string given a bounded array in a static initializer is E0909; an unbounded one is not", async () => {
    const errors = await rejected(
      'clamp(32, 126) u8[4] TEXT <- "hi";\nu8[4] PLAIN <- "hi";\n',
    );
    expect(errors).toEqual([
      [
        1,
        expect.stringContaining(
          'error[E0909]: Static initializer must be known at compile time: "hi" is a string',
        ),
      ],
    ]);
  });
});
