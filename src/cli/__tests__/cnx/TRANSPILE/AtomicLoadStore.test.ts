/**
 * #1414: ADR-049 Q4 makes every access to an `atomic` value that is wider
 * than the target's `word_size` atomic -- a load and a plain store as much as
 * a read-modify-write. Only the read-modify-write consulted the target, so an
 * `atomic u64` on a 32-bit MCU, or an `atomic u16` on AVR, was read and
 * written as a bare `volatile` access that an interrupt can tear.
 *
 * Each case is its own program, so whatever protects the access can only have
 * come from the access under test. The natural-width cases are the controls:
 * ADR-049 Q4 keeps those a plain access, so a fix that guarded every atomic
 * fails them.
 */
import { describe, it, expect } from "vitest";
import Transpiler from "../../../Transpiler";
import NodeFileSystem from "../../../../cnx/PARSE/1-Discover/NodeFileSystem";

async function generate(source: string): Promise<string> {
  const transpiler = new Transpiler(
    { input: "", outDir: "", noCache: true },
    NodeFileSystem.instance,
  );
  const result = await transpiler.transpile({ kind: "source", source });
  expect(result.errors.map((e) => e.message)).toEqual([]);
  return result.files[0]?.code ?? "";
}

/** A program declaring one atomic and accessing it once, in `access` */
function program(target: string, type: string, body: string): string {
  return [
    `#pragma target ${target}`,
    `atomic ${type} shared <- 0;`,
    `mut ${type} copy <- 0;`,
    `void access() { ${body} }`,
    "",
  ].join("\n");
}

/** The C body of `access`, between its braces */
function accessBody(code: string): string {
  const start = code.indexOf("void access(void) {");
  expect(start).toBeGreaterThanOrEqual(0);
  const end = code.indexOf("\n}", start);
  return code.slice(start, end);
}

const LOAD = "copy <- shared;";
const STORE = "shared <- 42;";

/** A target and an atomic type wider than its word (ADR-049 Q4) */
const WIDE_MASKED: readonly (readonly [string, string])[] = [
  ["teensy41", "u64"],
  ["teensy41", "i64"],
  ["atmega328p", "u16"],
  ["atmega328p", "u32"],
];

/** A target and an atomic type its word holds: a natural access */
const NATURAL: readonly (readonly [string, string])[] = [
  ["teensy41", "u32"],
  ["teensy41", "u8"],
  ["atmega328p", "u8"],
  ["host", "u64"],
];

describe("#1414: a load or store wider than the word is masked", () => {
  it.each(WIDE_MASKED)("a load of %s %s masks interrupts", async (t, ty) => {
    const code = await generate(program(t, ty, LOAD));
    expect(accessBody(code)).not.toMatch(/copy = shared;/);
    expect(code).toContain("__cnx_disable_irq();");
  });

  it.each(WIDE_MASKED)("a store to %s %s masks interrupts", async (t, ty) => {
    const code = await generate(program(t, ty, STORE));
    const body = accessBody(code);
    const masked = body.indexOf("__cnx_disable_irq();");
    const store = body.search(/shared = 42/);
    const restored = body.indexOf("__cnx_set_PRIMASK(");
    expect(masked).toBeGreaterThanOrEqual(0);
    expect(store).toBeGreaterThan(masked);
    expect(restored).toBeGreaterThan(store);
  });
});

describe("#1414: on a target that cannot mask, a wide access is a GNU atomic", () => {
  // A load stays an expression, so it reads through a helper that calls the
  // builtin; a store is a compare-exchange loop in place
  it("esp32 u64: a load reads through __atomic_load", async () => {
    const code = await generate(program("esp32", "u64", LOAD));
    expect(accessBody(code)).toContain(
      "copy = cnx_atomic_load_uint64_t(&shared);",
    );
    expect(code).toContain("__atomic_load(p, &v, __ATOMIC_SEQ_CST);");
    expect(code).not.toContain("__cnx_disable_irq();");
  });
  it("esp32 u64: a store is a compare-exchange loop", async () => {
    const code = await generate(program("esp32", "u64", STORE));
    expect(accessBody(code)).toContain("__atomic_compare_exchange(&shared");
    expect(code).not.toContain("__cnx_disable_irq();");
  });
});

describe("#1414: an access the word holds stays a plain volatile access", () => {
  it.each(NATURAL)("a load of %s %s", async (t, ty) => {
    const code = await generate(program(t, ty, LOAD));
    expect(accessBody(code)).toMatch(/copy = shared;/);
    expect(code).not.toContain("__cnx_disable_irq();");
    expect(code).not.toContain("__atomic_");
  });

  it.each(NATURAL)("a store to %s %s", async (t, ty) => {
    const code = await generate(program(t, ty, STORE));
    expect(accessBody(code)).toMatch(/shared = 42U?L*;/);
    expect(code).not.toContain("__cnx_disable_irq();");
    expect(code).not.toContain("__atomic_");
  });
});

describe("#1414: an atomic enum is as wide as the target's compiler makes it", () => {
  /** A program reading an atomic enum, which a C int holds (ADR-072 ruling 14) */
  function enumProgram(target: string): string {
    return [
      `#pragma target ${target}`,
      "enum Gear { PARK, DRIVE }",
      "atomic Gear gear <- Gear.PARK;",
      "mut u8 copy <- 0;",
      "void access() { if (gear = Gear.DRIVE) { copy <- 1; } }",
      "",
    ].join("\n");
  }

  it("atmega328p: a 16-bit int enum is read through the masked helper", async () => {
    const body = accessBody(await generate(enumProgram("atmega328p")));
    expect(body).toContain("cnx_atomic_load_Gear(&gear) == Gear__DRIVE");
  });

  it("teensy41: a 32-bit int enum stays a plain read", async () => {
    const code = await generate(enumProgram("teensy41"));
    expect(accessBody(code)).toContain("if (gear == Gear__DRIVE)");
    expect(code).not.toContain("__cnx_disable_irq();");
  });
});
