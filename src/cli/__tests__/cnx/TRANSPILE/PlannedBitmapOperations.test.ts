/**
 * ADR-034 (#2583): 2.2 plans each whole-bitmap operation in the type 2.1
 * decided for it, and each value written whole to a bitmap with an
 * enum-typed field through that field's clamp. These run the whole
 * transpile, so they fail if 2.2 decides the type again, or 2.3 converts
 * an operand 2.1 left alone.
 */
import { describe, it, expect } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import Transpiler from "../../../Transpiler";
import NodeFileSystem from "../../../../cnx/PARSE/1-Discover/NodeFileSystem";

async function generate(
  source: string,
  cppRequired = false,
  debugMode = false,
): Promise<string> {
  const transpiler = new Transpiler(
    {
      input: "",
      outDir: "",
      noCache: true,
      target: "host",
      cppRequired,
      debugMode,
    },
    NodeFileSystem.instance,
  );
  const result = await transpiler.transpile({ kind: "source", source });
  expect(result.errors.map((e) => e.message)).toEqual([]);
  return result.files[0]?.code ?? "";
}

/** The C for `source`, transpiled beside a header `macros.h` holding `macros` */
async function generateWithHeader(
  source: string,
  macros: string,
): Promise<string> {
  const directory = mkdtempSync(join(tmpdir(), "cnx-2583-"));
  try {
    writeFileSync(join(directory, "macros.h"), macros);
    const result = await new Transpiler(
      { input: "", outDir: "", noCache: true, target: "host" },
      NodeFileSystem.instance,
    ).transpile({
      kind: "source",
      source: `#include "macros.h"\n${source}`,
      sourcePath: join(directory, "main.cnx"),
    });
    expect(result.errors.map((e) => e.message)).toEqual([]);
    return result.files[0]?.code ?? "";
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

/** Each error's line and message for `source`, transpiled for host */
async function transpileErrors(
  source: string,
): Promise<Array<[number, string]>> {
  const result = await new Transpiler(
    { input: "", outDir: "", noCache: true, target: "host" },
    NodeFileSystem.instance,
  ).transpile({ kind: "source", source });
  return result.errors.map((e) => [e.line, e.message]);
}

const BYTE = "bitmap8 Byte { LOW[4], HIGH[4] }\n";
const CONTROL =
  "enum Mode { Idle, Run, Fault }\nbitmap8 Control { Mode MODE[2], COUNT[6] }\n";

describe("2.2 plans each whole-bitmap operation in the type 2.1 decided", () => {
  // ADR-044: operands the bitmap's width holds saturate there, through the
  // helper of that width, whose parameters take a `u16` product's operands
  // with no promotion to `int`
  it("saturates a `+`, `-` or `*` of operands that fit, a bitmap32 of u16 operands included", async () => {
    const code = await generate(
      "bitmap32 Word { LOW[16], HIGH[16] }\nvoid f(mut Word w, u16 a, u16 b) {\n    w <- a * b;\n    w <- w - a;\n    w +<- b;\n}\n",
    );
    expect(code).toContain("(*w) = cnx_clamp_mul_u32(a, b);");
    expect(code).toContain("(*w) = cnx_clamp_sub_u32((*w), a);");
    expect(code).toContain("(*w) = cnx_clamp_add_u32((*w), b);");
  });

  // An operand wider than the bitmap, or signed, is no value of it: the
  // operation is computed in the wider type and reduced to the width
  it("computes and reduces a `+`, `-` or `*` with an operand that does not fit", async () => {
    const code = await generate(
      `${BYTE}void f(mut Byte p, u16 wide, i8 signed) {\n    p <- p + wide;\n    p <- p - signed;\n    p *<- wide;\n}\n`,
    );
    expect(code).toContain(
      "(*p) = (uint8_t)((uint32_t)(*p) + (uint32_t)wide);",
    );
    expect(code).toContain(
      "(*p) = (uint8_t)((uint32_t)(*p) - (uint32_t)signed);",
    );
    expect(code).toContain(
      "(*p) = (uint8_t)((uint32_t)(*p) * (uint32_t)wide);",
    );
    expect(code).not.toContain("cnx_clamp_");
  });

  // ADR-044: under `--debug` an overflow panics, and a bitmap's is the
  // helper an integer's is, a bitmap24's naming its own width
  it("panics on a whole-bitmap overflow under --debug", async () => {
    const code = await generate(
      `${BYTE}bitmap24 Wide { LOW[12], HIGH[12] }\nvoid f(mut Byte p, mut Wide w, u8 x) {\n    p +<- x;\n    w <- w * x;\n}\n`,
      false,
      true,
    );
    expect(code).toContain("(*p) = cnx_clamp_add_u8((*p), x);");
    expect(code).toContain("(*w) = cnx_clamp_mul_u24((*w), x);");
    expect(code).toContain(
      'fprintf(stderr, "PANIC: Integer overflow in u8 addition\\n");',
    );
    expect(code).toContain(
      'fprintf(stderr, "PANIC: Integer overflow in u24 multiplication\\n");',
    );
    expect(code).not.toContain("return UINT8_MAX;");
    expect(code).not.toContain("return 0xFFFFFFU;");
  });

  // A bitmap24 saturates at 24 bits, in its 32-bit backing type
  it("saturates a bitmap24 at 0xFFFFFF", async () => {
    const code = await generate(
      "bitmap24 Wide { LOW[12], HIGH[12] }\nvoid f(mut Wide w, u16 a) {\n    w <- w + a;\n    w -<- a;\n    w <- w * a;\n}\n",
    );
    expect(code).toContain(
      "static inline uint32_t cnx_clamp_add_u24(uint32_t a, uint64_t b) {",
    );
    expect(code).toContain(
      "if (b > (uint64_t)(0xFFFFFFU - a)) return 0xFFFFFFU;",
    );
    expect(code).toContain("(*w) = cnx_clamp_add_u24((*w), a);");
    expect(code).toContain("(*w) = cnx_clamp_sub_u24((*w), a);");
    expect(code).toContain("(*w) = cnx_clamp_mul_u24((*w), a);");
  });

  it("computes in uint64_t for a 64-bit operand or a literal past 32 bits", async () => {
    const code = await generate(
      `${BYTE}void f(mut Byte p, i64 big) {\n    p <- p / big;\n    p <- p % 0x100000000;\n    p /<- 0x100000001;\n}\n`,
    );
    expect(code).toContain("(*p) = (uint8_t)((uint64_t)(*p) / (uint64_t)big);");
    expect(code).toContain(
      "(*p) = (uint8_t)((uint64_t)(*p) % (uint64_t)0x100000000);",
    );
    expect(code).toContain(
      "(*p) = (uint8_t)((uint64_t)(*p) / (uint64_t)0x100000001);",
    );
  });

  it("leaves a float operand and a shift's count as they are, on either side", async () => {
    const code = await generate(
      `${BYTE}void f(mut Byte p, f64 k, u64 n) {\n    p <- p * k;\n    p <- k * p;\n    p <- p << n;\n    p >><- n;\n}\n`,
    );
    expect(code).toContain("(*p) = (uint8_t)((uint32_t)(*p) * k);");
    expect(code).toContain("(*p) = (uint8_t)(k * (uint32_t)(*p));");
    expect(code).toContain("(*p) = (uint8_t)((uint32_t)(*p) << n);");
    expect(code).toContain("(*p) = (uint8_t)((uint32_t)(*p) >> n);");
  });

  // A nested operation is a value of the bitmap: `(uint8_t)` promoted to
  // `int` and shifted would overflow a bitmap16's `<< 15`
  it("takes a nested operation, a conditional and each later link as values of the bitmap", async () => {
    const code = await generate(
      `bitmap16 Half { LOW[8], HIGH[8] }\n${BYTE}void f(mut Half h, mut Byte p, bool c) {\n    h <- (h * h) << 15;\n    p <- p + ((c = true) ? 2 : 4);\n    p <- p * 2 * p;\n}\n`,
    );
    expect(code).toContain(
      "(*h) = (uint16_t)((uint32_t)(cnx_clamp_mul_u16((*h), (*h))) << 15);",
    );
    expect(code).toContain(
      "(*p) = cnx_clamp_add_u8((*p), ((c == true) ? 2 : 4));",
    );
    expect(code).toContain(
      "(*p) = cnx_clamp_mul_u8(cnx_clamp_mul_u8((*p), 2), (*p));",
    );
  });

  it("writes the same conversions in C++", async () => {
    const code = await generate(
      `${BYTE}void f(mut Byte p, i64 big) { p <- p / big; }\n`,
      true,
    );
    expect(code).toContain(
      "p = static_cast<uint8_t>(static_cast<uint64_t>(p) / static_cast<uint64_t>(big));",
    );
  });
});

describe("2.2 clamps a value written whole to a bitmap with an enum field", () => {
  it("clamps a run-time value, an operation at the width, and a conditional", async () => {
    const code = await generate(
      `${CONTROL}void f(mut Control c, u8 raw, bool k) {\n    c <- raw;\n    c <- c + 1;\n    c <- (k = true) ? raw : 0x01;\n}\n`,
    );
    expect(code).toContain(
      "(*c) = cnx_clamp_enum_field_u8(raw, 0x3U, 0U, cnx_enum_runs_Mode, 2U);",
    );
    expect(code).toContain(
      "(*c) = cnx_clamp_enum_field_u8(cnx_clamp_add_u8((*c), 1), 0x3U, 0U, cnx_enum_runs_Mode, 2U);",
    );
    expect(code).toContain(
      "(*c) = cnx_clamp_enum_field_u8((uint8_t)((k == true) ? raw : 0x01), 0x3U, 0U, cnx_enum_runs_Mode, 2U);",
    );
    expect(code).toContain("static inline uint8_t cnx_clamp_enum_field_u8(");
  });

  it("plans no clamp for a field its enum fills, and clamps a saturated bitmap24", async () => {
    const code = await generate(
      "enum Four { A, B, C, D }\nbitmap8 Full { Four F[2], U[6] }\nenum Mode { Idle, Run, Fault }\nbitmap24 Wide { Mode MODE[2], U[22] }\nvoid f(mut Full g, mut Wide w, u8 raw) {\n    g <- raw;\n    w +<- raw;\n}\n",
    );
    expect(code).toContain("(*g) = raw;");
    expect(code).toContain(
      "(*w) = cnx_clamp_enum_field_u32(cnx_clamp_add_u24((*w), raw), 0x3U, 0U, cnx_enum_runs_Mode, 2U);",
    );
    expect(code).not.toContain("cnx_clamp_enum_field_u8(");
  });

  it("writes a static initializer on constants as the value it folds to", async () => {
    const code = await generate(
      `${CONTROL}${BYTE}Control ONE <- 1;\nControl SUM <- ONE + 1;\nu8 A <- 5;\nu8 B <- 1;\nByte DIFFERENCE <- A - B;\n`,
    );
    expect(code).toContain("const Control SUM = 0x2U;");
    expect(code).toContain("const Byte DIFFERENCE = 0x4U;");
  });

  // An arm of a conditional is a value written to the bitmap too: its `+`
  // would be a call to ADR-044's helper, which C takes in no static
  // initializer, so it is written as the value it folds to, in a struct's
  // field and a list's element as well. An arm that is no operation, and
  // the condition, are written as they are.
  it("writes a static conditional's arm as the value it folds to", async () => {
    const code = await generate(
      `${BYTE}struct Holder { Byte b; }\nByte ARM <- (1 = 1) ? 1 + 2 : 0;\nByte GROUPED <- (1 = 1) ? (0xF0 | 1) : 3 * 4;\nHolder HELD <- { b: (1 = 1) ? 1 + 2 : 0 };\nByte[2] LISTED <- [(1 = 1) ? 1 + 2 : 0, 0x10 + 1];\n`,
    );
    expect(code).toContain("const Byte ARM = (1 == 1) ? 0x3U : 0;");
    expect(code).toContain("const Byte GROUPED = (1 == 1) ? 0xF1U : 0xCU;");
    expect(code).toContain("const Holder HELD = { .b = (1 == 1) ? 0x3U : 0 };");
    expect(code).toContain(
      "const Byte LISTED[2] = {(1 == 1) ? 0x3U : 0, 0x11U};",
    );
    expect(code).not.toContain("cnx_clamp_add_u8");
  });

  // NEGATIVE CONTROL: the same conditional in a function is no static
  // initializer, and saturates through the helper
  it("leaves a local conditional's arm to the helper", async () => {
    const code = await generate(
      `${BYTE}void f(u8 x) {\n    Byte local <- (x > 1) ? x + 2 : 0;\n}\n`,
    );
    expect(code).toContain("(x > 1) ? cnx_clamp_add_u8(x, 2) : 0;");
  });

  // An integer macro cnx reads, and a length property, is typed by its
  // value, as a literal is: one the bitmap holds is an operand of the
  // saturating helper, whose unsigned parameters take it, so C does not
  // compute `BIG * 3` in a signed `int`. A cast macro, and one
  // past `INT_MAX`, which cnx does not read, are integers of unknown width:
  // the operation is computed in `uint64_t`, each operand converted
  it("converts every integer macro, read or not", async () => {
    const code = await generateWithHeader(
      `${BYTE}bitmap32 Word { LOW[16], HIGH[16] }\nu8[4] buffer <- [0*];\nvoid f(mut Word w, mut Byte p) {\n    w <- BIG * 3;\n    p <- p * buffer.type_element_count;\n    p <- p / CAST_ONE;\n    p <- p / WIDE;\n}\n`,
      "#define BIG 0x10000\n#define CAST_ONE ((unsigned char)1)\n#define WIDE 0x100000001ULL\n",
    );
    expect(code).toContain("(*w) = cnx_clamp_mul_u32(BIG, 3);");
    expect(code).toContain("(*p) = cnx_clamp_mul_u8((*p), 4);");
    expect(code).toContain(
      "(*p) = (uint8_t)((uint64_t)(*p) / (uint64_t)CAST_ONE);",
    );
    expect(code).toContain(
      "(*p) = (uint8_t)((uint64_t)(*p) / (uint64_t)WIDE);",
    );
  });

  // Only an enum-typed field's bits decide the clamp: a value that fixes
  // them is written as it is, a static of one included. The static has no
  // operator that can clamp or wrap: with one, such as `CAST_ONE << 2`, it
  // is E0909 (ADR-044)
  it("clamps only where an enum-typed field's bits are unknown", async () => {
    const code = await generateWithHeader(
      `enum Mode { Idle, Run, Fault }\nenum Level { Low, High, Peak }\nbitmap8 Control { Mode MODE[2], COUNT[6] }\nbitmap8 Dual { Mode MODE[2], Level LEVEL[2], COUNT[4] }\nControl S <- (CAST_ONE & 0xFC) | 0x01;\nvoid f(mut Dual d, u8 x) {\n    d <- (x << 4) | 0x01;\n    d <- (x << 2) | 0x01;\n}\n`,
      "#define CAST_ONE ((unsigned char)1)\n",
    );
    expect(code).toContain(
      "const Control S = (uint8_t)((uint32_t)((uint8_t)((uint64_t)CAST_ONE & (uint64_t)0xFC)) | (uint32_t)0x01);",
    );
    expect(code).toContain(
      "(*d) = (uint8_t)((uint32_t)((uint8_t)((uint32_t)x << 4)) | (uint32_t)0x01);",
    );
    expect(code).toContain(
      "(*d) = cnx_clamp_enum_field_u8(cnx_clamp_enum_field_u8((uint8_t)((uint32_t)((uint8_t)((uint32_t)x << 2)) | (uint32_t)0x01)",
    );
  });

  // A divisor the known-bits fold knows is 0 is ADR-051's E0800 or E0802,
  // a static's included, which is then not E0909
  it("rejects a divisor the fold knows is 0", async () => {
    const result = await transpileErrors(
      `${CONTROL}${BYTE}Byte NOTHING <- 0x00;\nControl S <- 0x05 / NOTHING;\nvoid f(mut Byte b, u8 x) {\n    b %<- x & 0x00;\n    b <- b / (x | 0x01);\n}\n`,
    );
    expect(result).toEqual([
      [
        5,
        "error[E0800]: Division by zero: the divisor is 0 at the bitmap's width",
      ],
      [
        7,
        "error[E0802]: Modulo by zero: the divisor is 0 at the bitmap's width",
      ],
    ]);
  });

  // ADR-044 "Compile time first": an operation the fold knows exactly whose
  // result leaves the bitmap's width is E0910, at file scope and in a
  // function; one that fits, and a run-time operand, are not
  it("rejects an exact whole-bitmap result past the bitmap's width", async () => {
    const result = await transpileErrors(
      `${BYTE}u8 A <- 1;\nu8 B <- 5;\nByte S <- A - B;\nByte FITS <- 0x7F << 1;\nvoid f(mut Byte b, u8 x) {\n    b <- 0x81 << 1;\n    b <- 0xFE + 1;\n    b <- x + 0xFF;\n}\n`,
    );
    expect(result).toEqual([
      [
        4,
        "error[E0910]: Value overflows the bitmap 'Byte' at compile time: 'A - B' is -4, outside its 8 bits; the arithmetic would clamp or wrap (ADR-044)",
      ],
      [
        7,
        "error[E0910]: Value overflows the bitmap 'Byte' at compile time: '0x81 << 1' is 258, outside its 8 bits; the arithmetic would clamp or wrap (ADR-044)",
      ],
    ]);
  });

  // A register member read whole holds the device's bits, so a copy of it is
  // clamped; a copy of a variable the program wrote is not
  it("clamps a register member copied whole, not a variable", async () => {
    const code = await generate(
      `enum Mode { Idle, Run, Fault }\nbitmap32 Status { Mode MODE[2], Reserved[30] }\nregister Dev { 0x00 ro Status SR, }\nDev DEV(0x40000000);\nmut Status copy;\nmut Status other;\nvoid sample() {\n    copy <- DEV.SR;\n    other <- copy;\n}\n`,
    );
    expect(code).toContain(
      "copy = cnx_clamp_enum_field_u32(DEV__SR, 0x3U, 0U, cnx_enum_runs_Mode, 2U);",
    );
    expect(code).toContain("other = copy;");
  });
});
