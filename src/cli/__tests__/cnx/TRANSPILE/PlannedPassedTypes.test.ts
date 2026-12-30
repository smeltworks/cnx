/**
 * #2768, ADR-024 "Positions without a destination": C++ picks the overload
 * from the type of what is written for the argument, and that is the type cnx
 * evaluated the argument at only where a cast says so. C has no literal
 * narrower than `int`, and computes at `int` what operands narrower than it
 * give. 2.1 decides the type once (`IEvaluations.passedTypes`), and 2.2 plans
 * the cast where the written form does not already have it.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Transpiler from "../../../Transpiler";
import NodeFileSystem from "../../../../cnx/PARSE/1-Discover/NodeFileSystem";

const HEADER = [
  "#include <stdint.h>",
  "int narrow(uint8_t value);",
  "int narrow(int value);",
  "int word(uint16_t value);",
  "int word(long value);",
  "int wide(uint32_t value);",
  "int wide(uint64_t value);",
  "int lone(uint8_t value);",
  // #2768 review: C++ syntax, so the header's declarations are read as C++,
  // and a function declared and then defined, which is one function
  "namespace bus { int unused(); }",
  "int again(uint16_t value);",
  "inline int again(uint16_t value) { return value; }",
  "",
].join("\n");

/** Each argument as cnx has it, and what C++ is handed for it */
const ARGUMENTS: ReadonlyArray<readonly [string, string, string]> = [
  // ADR-016: a private scope const is written as its value
  ["narrow", "ADDRESS", "static_cast<uint8_t>(0x15U)"],
  ["word", "PERIOD", "static_cast<uint16_t>(300U)"],
  ["wide", "LIMIT", "static_cast<uint64_t>(7ULL)"],
  // A literal that names its type
  ["narrow", "5u8", "static_cast<uint8_t>(5U)"],
  ["word", "5u16", "static_cast<uint16_t>(5U)"],
  ["wide", "5u32", "static_cast<uint32_t>(5U)"],
  ["wide", "5u64", "static_cast<uint64_t>(5ULL)"],
  // C computes at `int` what operands narrower than it give
  ["narrow", "raw + 1", "static_cast<uint8_t>(raw + 1U)"],
  ["narrow", "raw & 0x0F", "static_cast<uint8_t>(raw & 0x0FU)"],
  [
    "narrow",
    "(raw > 3) ? raw : 7",
    "static_cast<uint8_t>((raw > 3) ? raw : 7U)",
  ],
  // but two objects of the type are the object chosen, with its type
  ["narrow", "(raw > 3) ? raw : held", "(raw > 3) ? raw : held"],
  // and what is already written at its type takes no second cast
  ["narrow", "~raw", "static_cast<uint8_t>(~raw)"],
  ["narrow", "held + 1", "cnx_clamp_add_u8(held, 1U)"],
  ["wide", "total + 1", "total + 1U"],
  // #2768 review: a 64-bit number is an `unsigned long long`, and a 32-bit
  // one an `unsigned int`, which C types the operation as on some target
  ["wide", "big + 1", "static_cast<uint64_t>(big + 1ULL)"],
  [
    "wide",
    "(raw > 3) ? big : 1",
    "static_cast<uint64_t>((raw > 3) ? big : 1ULL)",
  ],
  ["wide", "big + big", "big + big"],
  // MISRA C:2012 Rule 10.8: no cast goes around an operation none of whose
  // operands has the passed type; its operands are #1754's to convert
  ["wide", "raw + 5u32", "raw + 5U"],
  ["wide", "raw & 0x0Fu32", "raw & 0x0FU"],
  // An object has its own type
  ["narrow", "held", "held"],
  // A number that names no type is C's own `int` (#1609)
  ["narrow", "5", "5"],
  // One declaration is a parameter, which is where the argument lands
  ["lone", "5u8", "5U"],
  ["lone", "ADDRESS", "0x15U"],
  // and so is a function declared twice (#2768 review)
  ["again", "raw + 1", "raw + 1U"],
];

const MAIN = [
  '#include "bus.hpp"',
  "scope Sensor {",
  "    private u8 ADDRESS <- 0x15;",
  "    private u16 PERIOD <- 300;",
  "    private u64 LIMIT <- 7;",
  "    public i32 read(wrap u8 raw, u8 held, wrap u32 total, wrap u64 big) {",
  "        mut i32 got <- 0;",
  ...ARGUMENTS.map(
    ([callee, argument]) => `        got <- ${callee}(${argument});`,
  ),
  "        return got;",
  "    }",
  "}",
  "",
].join("\n");

describe("an argument of a C++ overload set (#2768)", () => {
  let dir: string;
  let written: readonly string[];
  let errors: readonly string[];

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "cnx-passed-types-"));
    writeFileSync(join(dir, "bus.hpp"), HEADER);
    writeFileSync(join(dir, "main.cnx"), MAIN);
    const result = await new Transpiler(
      {
        input: join(dir, "main.cnx"),
        includeDirs: [dir],
        outDir: dir,
        headerOutDir: dir,
        noCache: true,
        target: "host",
      },
      NodeFileSystem.instance,
    ).transpile({ kind: "files" });
    errors = result.errors.map((error) => error.message);
    const code = errors.length === 0 ? readFileSync(join(dir, "main.cpp")) : "";
    written = [...code.toString().matchAll(/^ +got = (.*);/gm)].map(
      (match) => match[1],
    );
  });

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("transpiles", () => {
    expect(errors).toEqual([]);
    expect(written).toHaveLength(ARGUMENTS.length);
  });

  it.each(ARGUMENTS.map((row, at) => [...row, at] as const))(
    "%s(%s) is handed %s",
    (callee, _argument, code, at) => {
      expect(written[at]).toBe(`${callee}(${code})`);
    },
  );
});
