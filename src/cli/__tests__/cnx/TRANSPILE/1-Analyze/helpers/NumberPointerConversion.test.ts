/**
 * E0969 (ADR-024, ADR-046): a number and a C pointer never convert into each
 * other, and `0` is C's null pointer, which cnx does not create. This runs
 * the whole transpile against a header that declares a handle, so it fails
 * if either place E0969 is decided -- a value landing in a handle or a
 * number, or an argument for a C pointer parameter -- stops asking.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import Transpiler from "../../../../../Transpiler";
import NodeFileSystem from "../../../../../../cnx/PARSE/1-Discover/NodeFileSystem";

const HEADER = [
  "#ifndef DEVICE_H",
  "#define DEVICE_H",
  "#include <stdint.h>",
  "typedef struct Dev Dev;",
  "typedef struct Task *TaskHandle;",
  "#define DEV_NONE 0",
  "#define DEV_ONE 1",
  "#define DEV_NULL ((Dev *)0)",
  "extern uint8_t shared_bytes[4];",
  "Dev *dev_open(void);",
  "void dev_show(const Dev *d);",
  "void show_bytes(const uint8_t *b);",
  "void task_delete(TaskHandle t);",
  "void with_array(const uint8_t v[4]);",
  "void on_done(void (*cb)(void));",
  "void take_word(uint32_t w);",
  "#endif",
  "",
].join("\n");

let directory: string;

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), "cnx-e0969-"));
  writeFileSync(join(directory, "device.h"), HEADER);
});

afterAll(() => {
  rmSync(directory, { recursive: true, force: true });
});

/** Each E0969 message, the rest of the run's codes dropped */
async function e0969(body: readonly string[]): Promise<string[]> {
  const source = ['#include "device.h"', ...body, ""].join("\n");
  const sourcePath = join(directory, "sample.cnx");
  writeFileSync(sourcePath, source);
  const transpiler = new Transpiler(
    {
      input: sourcePath,
      includeDirs: [directory],
      outDir: directory,
      headerOutDir: directory,
      noCache: true,
      target: "host",
    },
    NodeFileSystem.instance,
  );
  const result = await transpiler.transpile({
    kind: "source",
    source,
    workingDir: directory,
    sourcePath,
  });
  return result.errors
    .map((e) => e.message)
    .filter((message) => message.includes("E0969"));
}

describe("E0969: a number where a C handle goes", () => {
  it("names each number by its kind, and 0 as C's null pointer", async () => {
    const found = await e0969([
      "bitmap8 Flags { a, b, c, d, e, f, g, h }",
      "enum Mode { OFF, ON }",
      "void f(u32 wide, f32 ratio, Flags flags) {",
      "    mut Dev handle <- dev_open();",
      "    handle <- 0;",
      "    handle <- 5;",
      "    handle <- 1.5;",
      "    handle <- 'a';",
      "    handle <- true;",
      "    handle <- wide;",
      "    handle <- ratio;",
      "    handle <- flags;",
      "    handle <- Mode.ON;",
      "    handle <- DEV_NONE;",
      "    handle <- DEV_ONE;",
      "    dev_show(handle);",
      "}",
    ]);
    expect(found).toEqual([
      expect.stringContaining("'0' is C's null pointer, written where a Dev"),
      expect.stringContaining("'5' is an integer"),
      expect.stringContaining("'1.5' is a float"),
      expect.stringContaining("''a'' is a character"),
      expect.stringContaining("'true' is a bool"),
      expect.stringContaining("'wide' is an integer"),
      expect.stringContaining("'ratio' is a float"),
      expect.stringContaining("'flags' is a bitmap"),
      expect.stringContaining("'Mode.ON' is an enum value"),
      expect.stringContaining("'DEV_NONE' is C's null pointer"),
      expect.stringContaining("'DEV_ONE' is an integer"),
    ]);
  });

  it("judges each arm of a ternary, through parentheses", async () => {
    const found = await e0969([
      "Dev pick(bool first) {",
      "    Dev opened <- dev_open();",
      "    return (first = true) ? opened : (0);",
      "}",
    ]);
    expect(found).toEqual([expect.stringContaining("'0' is C's null pointer")]);
  });

  it("leaves a handle, a string and a macro it cannot read alone", async () => {
    const found = await e0969([
      "void f() {",
      "    mut Dev handle <- dev_open();",
      "    Dev other <- dev_open();",
      "    handle <- other;",
      "    handle <- DEV_NULL;",
      "    u32 count <- 4;",
      "    dev_show(handle);",
      "}",
    ]);
    expect(found).toEqual([]);
  });
});

describe("E0969: a handle where a number goes", () => {
  it("rejects a handle into a number, cast or not", async () => {
    const found = await e0969([
      "void f() {",
      "    Dev handle <- dev_open();",
      "    u32 asNumber <- handle;",
      "    u32 cast <- (u32)handle;",
      "    bool truth <- handle;",
      "    take_word(handle);",
      "}",
    ]);
    expect(found).toEqual([
      expect.stringContaining("'handle' is a Dev handle, written where a u32"),
      expect.stringContaining("'handle' is a Dev handle, written where a u32"),
      expect.stringContaining("'handle' is a Dev handle, written where a bool"),
      expect.stringContaining("'handle' is a Dev handle, written where a u32"),
    ]);
  });

  it("rejects a cast of a number to a handle", async () => {
    const found = await e0969([
      "void f() {",
      "    Dev handle <- (Dev)0;",
      "    dev_show(handle);",
      "}",
    ]);
    expect(found).toEqual([expect.stringContaining("'0' is C's null pointer")]);
  });
});

describe("E0969: a number for a C pointer parameter", () => {
  it("names the parameter's pointer, through a typedef, an array or a function pointer", async () => {
    const found = await e0969([
      "void f(u8 narrow) {",
      "    show_bytes(narrow + 1);",
      "    task_delete(0);",
      "    with_array(DEV_NONE);",
      "    on_done(0);",
      "}",
    ]);
    expect(found).toEqual([
      expect.stringContaining(
        "'narrow + 1' is an integer, passed for parameter 1 of 'show_bytes' (const uint8_t*); cnx makes no pointer from a number",
      ),
      expect.stringContaining(
        "'0' is C's null pointer, passed for parameter 1 of 'task_delete' (TaskHandle)",
      ),
      expect.stringContaining(
        "'DEV_NONE' is C's null pointer, passed for parameter 1 of 'with_array' (const uint8_t[])",
      ),
      expect.stringContaining(
        "'0' is C's null pointer, passed for parameter 1 of 'on_done' (function pointer)",
      ),
    ]);
  });

  it("passes an object by its address: a declared value, or a header's", async () => {
    const found = await e0969([
      "void f(u8 narrow) {",
      "    show_bytes(narrow);",
      "    show_bytes(shared_bytes);",
      "    take_word(5);",
      "}",
    ]);
    expect(found).toEqual([]);
  });
});
