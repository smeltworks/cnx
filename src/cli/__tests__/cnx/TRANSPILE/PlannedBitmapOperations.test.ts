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

async function generate(source: string, cppRequired = false): Promise<string> {
  const transpiler = new Transpiler(
    { input: "", outDir: "", noCache: true, target: "host", cppRequired },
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

const BYTE = "bitmap8 Byte { LOW[4], HIGH[4] }\n";
const CONTROL =
  "enum Mode { Idle, Run, Fault }\nbitmap8 Control { Mode MODE[2], COUNT[6] }\n";

describe("2.2 plans each whole-bitmap operation in the type 2.1 decided", () => {
  it("converts every integer operand, a bitmap32 of u16 operands included", async () => {
    const code = await generate(
      "bitmap32 Word { LOW[16], HIGH[16] }\nvoid f(mut Word w, u16 a, u16 b) { w <- a * b; }\n",
    );
    expect(code).toContain("(*w) = (uint32_t)((uint32_t)a * (uint32_t)b);");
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
  it("converts a nested operation, a conditional and each later link", async () => {
    const code = await generate(
      `bitmap16 Half { LOW[8], HIGH[8] }\n${BYTE}void f(mut Half h, mut Byte p, bool c) {\n    h <- (h * h) << 15;\n    p <- p + ((c = true) ? 2 : 4);\n    p <- p * 2 * p;\n}\n`,
    );
    expect(code).toContain(
      "(*h) = (uint16_t)((uint32_t)((uint16_t)((uint32_t)(*h) * (uint32_t)(*h))) << 15);",
    );
    expect(code).toContain(
      "(*p) = (uint8_t)((uint32_t)(*p) + (uint32_t)((c == true) ? 2 : 4));",
    );
    expect(code).toContain(
      "(*p) = (uint8_t)((uint32_t)(uint8_t)((uint32_t)(*p) * (uint32_t)2) * (uint32_t)(*p));",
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
      "(*c) = cnx_clamp_enum_field_u8((uint8_t)((uint32_t)(*c) + (uint32_t)1), 0x3U, 0U, cnx_enum_runs_Mode, 2U);",
    );
    expect(code).toContain(
      "(*c) = cnx_clamp_enum_field_u8((uint8_t)((k == true) ? raw : 0x01), 0x3U, 0U, cnx_enum_runs_Mode, 2U);",
    );
    expect(code).toContain("static inline uint8_t cnx_clamp_enum_field_u8(");
  });

  it("plans no clamp for a field its enum fills, and masks a bitmap24", async () => {
    const code = await generate(
      "enum Four { A, B, C, D }\nbitmap8 Full { Four F[2], U[6] }\nenum Mode { Idle, Run, Fault }\nbitmap24 Wide { Mode MODE[2], U[22] }\nvoid f(mut Full g, mut Wide w, u8 raw) {\n    g <- raw;\n    w +<- raw;\n}\n",
    );
    expect(code).toContain("(*g) = raw;");
    expect(code).toContain(
      "(*w) = cnx_clamp_enum_field_u32(((uint32_t)((uint32_t)(*w) + (uint32_t)raw) & 0xFFFFFFU), 0x3U, 0U, cnx_enum_runs_Mode, 2U);",
    );
    expect(code).not.toContain("cnx_clamp_enum_field_u8(");
  });

  it("writes a static initializer on constants as the value it folds to", async () => {
    const code = await generate(
      `${CONTROL}${BYTE}Control ONE <- 1;\nControl SUM <- ONE + 1;\nu8 A <- 1;\nu8 B <- 5;\nByte WRAPPED <- A - B;\n`,
    );
    expect(code).toContain("const Control SUM = 0x2U;");
    expect(code).toContain("const Byte WRAPPED = 0xFCU;");
  });

  // An integer macro cnx reads, and a length property, is typed by its
  // value's width, as a literal is, and converted: C does not compute
  // `BIG * BIG` in a signed `int`, where it overflows. A cast macro, and one
  // past `INT_MAX`, which cnx does not read, are integers of unknown width:
  // the operation is computed in `uint64_t`, each operand converted
  it("converts every integer macro, read or not", async () => {
    const code = await generateWithHeader(
      `${BYTE}bitmap32 Word { LOW[16], HIGH[16] }\nu8[4] buffer <- [0*];\nvoid f(mut Word w, mut Byte p) {\n    w <- BIG * BIG;\n    p <- p * buffer.type_element_count;\n    p <- p / CAST_ONE;\n    p <- p / WIDE;\n}\n`,
      "#define BIG 0x10000\n#define CAST_ONE ((unsigned char)1)\n#define WIDE 0x100000001ULL\n",
    );
    expect(code).toContain("(*w) = (uint32_t)((uint32_t)BIG * (uint32_t)BIG);");
    expect(code).toContain("(*p) = (uint8_t)((uint32_t)(*p) * (uint32_t)4);");
    expect(code).toContain(
      "(*p) = (uint8_t)((uint64_t)(*p) / (uint64_t)CAST_ONE);",
    );
    expect(code).toContain(
      "(*p) = (uint8_t)((uint64_t)(*p) / (uint64_t)WIDE);",
    );
  });

  // Only an enum-typed field's bits decide the clamp: a value that fixes
  // them is written as it is, a static of one included
  it("clamps only where an enum-typed field's bits are unknown", async () => {
    const code = await generateWithHeader(
      `enum Mode { Idle, Run, Fault }\nenum Level { Low, High, Peak }\nbitmap8 Control { Mode MODE[2], COUNT[6] }\nbitmap8 Dual { Mode MODE[2], Level LEVEL[2], COUNT[4] }\nControl S <- (CAST_ONE << 2) | 0x01;\nvoid f(mut Dual d, u8 x) {\n    d <- (x << 4) | 0x01;\n    d <- (x << 2) | 0x01;\n}\n`,
      "#define CAST_ONE ((unsigned char)1)\n",
    );
    expect(code).toContain(
      "const Control S = (uint8_t)((uint32_t)((uint8_t)((uint64_t)CAST_ONE << 2)) | (uint32_t)0x01);",
    );
    expect(code).toContain(
      "(*d) = (uint8_t)((uint32_t)((uint8_t)((uint32_t)x << 4)) | (uint32_t)0x01);",
    );
    expect(code).toContain(
      "(*d) = cnx_clamp_enum_field_u8(cnx_clamp_enum_field_u8((uint8_t)((uint32_t)((uint8_t)((uint32_t)x << 2)) | (uint32_t)0x01)",
    );
  });

  // A divisor that is 0 once reduced to the bitmap's width is ADR-051's
  // E0800 or E0802, a static's included, which is then not E0909
  it("rejects a divisor that is 0 at the bitmap's width", async () => {
    const result = await new Transpiler(
      { input: "", outDir: "", noCache: true, target: "host" },
      NodeFileSystem.instance,
    ).transpile({
      kind: "source",
      source: `${CONTROL}${BYTE}u16 WIDE <- 0x100;\nControl S <- 0x05 / (WIDE + 0);\nvoid f(mut Byte b) {\n    b %<- WIDE + 0;\n    b <- b / 0x100;\n}\n`,
    });
    expect(result.errors.map((e) => [e.line, e.message])).toEqual([
      [
        5,
        "error[E0800]: Division by zero: the divisor is 0 once reduced to the bitmap's width",
      ],
      [
        7,
        "error[E0802]: Modulo by zero: the divisor is 0 once reduced to the bitmap's width",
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
