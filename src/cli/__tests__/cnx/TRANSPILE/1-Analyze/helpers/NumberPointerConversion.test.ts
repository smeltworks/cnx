/**
 * E0969 (ADR-024, ADR-046): a number and a C pointer never convert into each
 * other, and `0` is C's null pointer, which cnx does not create. E0970
 * (#1978): C takes the address of an argument for a pointer to its type, so
 * the argument must have one. This runs the whole transpile against a header
 * that declares a handle, so it fails if any place either is decided -- a
 * value landing in a handle or a number, a comparison, or an argument for a
 * C pointer parameter -- stops asking.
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
  "#include <stddef.h>",
  "#include <stdint.h>",
  "typedef struct Dev Dev;",
  "typedef struct { int32_t x; int32_t y; } CPoint;",
  "typedef struct { int32_t z; } COther;",
  "typedef struct Task *TaskHandle;",
  "#define DEV_NONE 0",
  "#define DEV_ONE 1",
  "#define DEV_NULL ((Dev *)0)",
  "extern uint8_t shared_bytes[4];",
  "extern Dev *shared_dev;",
  "extern uint32_t shared_word;",
  "extern size_t shared_size;",
  "uint8_t next_byte(void);",
  "CPoint make_point(void);",
  "COther make_other(void);",
  "const uint8_t *next_ptr(void);",
  "void show_char(const char *c);",
  "void show_size(const size_t *s);",
  "void show_word(const uint32_t *w);",
  "void show_point(const CPoint *p);",
  "void any_size(const void *p);",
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

/** Each error of one code, message and help, the run's others dropped */
async function errorsOf(
  code: string,
  body: readonly string[],
): Promise<{ message: string; help: string }[]> {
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
    .filter((e) => e.message.includes(code))
    .map((e) => ({ message: e.message, help: e.helpText ?? "" }));
}

/** Each E0969 message */
async function e0969(body: readonly string[]): Promise<string[]> {
  return (await errorsOf("E0969", body)).map((e) => e.message);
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
  it("names the parameter's pointer, through a typedef too", async () => {
    const found = await e0969([
      "void f(u32 wide) {",
      "    show_bytes(wide + 1);",
      "    task_delete(0);",
      "}",
    ]);
    expect(found).toEqual([
      expect.stringContaining(
        "'wide + 1' is an integer, passed for parameter 1 of 'show_bytes' (const uint8_t*); cnx makes no pointer from a number",
      ),
      expect.stringContaining(
        "'0' is C's null pointer, passed for parameter 1 of 'task_delete' (TaskHandle)",
      ),
    ]);
  });

  // ADR-035: an array parameter takes a whole array, and a C macro is none
  // (#1498 review: it was E0969, as if the parameter were a pointer)
  it("leaves a number for an array parameter to E0866", async () => {
    const found = await errorsOf("E0866", [
      "void f() {",
      "    with_array(DEV_NONE);",
      "}",
    ]);
    expect(found.map((e) => e.message)).toEqual([
      "error[E0866]: An array must be given a list, not 'DEV_NONE'",
    ]);
    expect(
      await e0969(["void f() {", "    with_array(DEV_NONE);", "}"]),
    ).toEqual([]);
  });

  // #1498: a pointer to a function takes a function, which the one type-assignment
  // check decides for every place, a number among the rest
  it("leaves a number for a pointer to a function to the type-assignment check", async () => {
    const found = await errorsOf("E0978", [
      "void f() {",
      "    on_done(0);",
      "}",
    ]);
    expect(found.map((e) => e.message)).toEqual([
      "error[E0978]: Cannot pass '0' as function pointer: a place of a function type takes only a function (ADR-029)",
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

describe("E0969: a list element, a header's pointer, a comparison", () => {
  it("lands each element of a list as one element of its array", async () => {
    const found = await e0969([
      "void f() {",
      "    Dev[2] pair <- [0, dev_open()];",
      "    dev_show(pair[1]);",
      "}",
    ]);
    expect(found).toEqual([
      expect.stringContaining("'0' is C's null pointer, written where a Dev"),
    ]);
  });

  it("reads a header's pointer variable as the pointer it is", async () => {
    const found = await errorsOf("E0969", [
      "void f() {",
      "    u32 fromHeader <- shared_dev;",
      "    bool none <- shared_dev = DEV_NONE;",
      "}",
    ]);
    expect(found.map((e) => e.message)).toEqual([
      expect.stringContaining(
        "'shared_dev' is a C pointer (Dev*), written where a u32 goes",
      ),
      expect.stringContaining(
        "'DEV_NONE' is C's null pointer, compared with a C pointer (Dev*)",
      ),
    ]);
    // A header's pointer is C's, which may leave it null: a wrapper checks
    expect(found[1].help).toContain("A header's pointer is C's");
  });

  it("judges either side of an equality or an order", async () => {
    const found = await errorsOf("E0969", [
      "void f() {",
      "    Dev handle <- dev_open();",
      "    Dev other <- dev_open();",
      "    u32 count <- 4;",
      "    bool none <- handle = 0;",
      "    bool flipped <- 0 != handle;",
      "    bool less <- handle < 5;",
      "    bool same <- handle = other;",
      "    bool counted <- count = 4;",
      // An array is no number: what C makes of a handle and one is C's
      "    u8[4] bytes <- [1, 2, 3, 4];",
      "    bool withArray <- handle = bytes;",
      "}",
    ]);
    expect(found.map((e) => e.message)).toEqual([
      expect.stringContaining("'0' is C's null pointer, compared with a Dev"),
      expect.stringContaining("'0' is C's null pointer, compared with a Dev"),
      expect.stringContaining(
        "'5' is an integer, compared with a Dev handle; cnx compares no pointer with a number",
      ),
    ]);
    // A handle cnx holds is never null: no C_NULL to point it at
    expect(found[0].help).toContain("C wrapper");
    expect(found[0].help).not.toContain("C_NULL");
  });

  it("points a `c_` variable at C_NULL, and leaves C_NULL itself alone", async () => {
    const found = await errorsOf("E0969", [
      "#include <stdio.h>",
      "void f() {",
      '    FILE c_file <- fopen("a", "r");',
      "    bool missing <- c_file = 0;",
      "    bool checked <- c_file = C_NULL;",
      "}",
    ]);
    expect(found).toEqual([
      {
        message: expect.stringContaining(
          "'0' is C's null pointer, compared with a FILE pointer",
        ),
        help: "Compare it with C_NULL (ADR-046).",
      },
    ]);
  });

  it("names a parameter and a struct's field as numbers, not pointers", async () => {
    const found = await e0969([
      "struct Pt { i32 x; }",
      "void f(mut u32 n, Pt p) {",
      "    if (n = 0) {",
      "        n <- 1;",
      "    }",
      "    bool origin <- p.x = 0;",
      "}",
    ]);
    expect(found).toEqual([]);
  });
});

describe("E0969: a ternary for a C pointer parameter", () => {
  it("judges each arm, since C gives a ternary no address", async () => {
    const found = await e0969([
      "void f(u8 narrow, u8 wide) {",
      "    show_word((narrow = 1) ? narrow : wide);",
      "    show_word((narrow));",
      "}",
    ]);
    expect(found).toEqual([
      expect.stringContaining(
        "'narrow' is an integer, passed for parameter 1 of 'show_word' (const uint32_t*)",
      ),
      expect.stringContaining("'wide' is an integer, passed for parameter 1"),
    ]);
  });
});

describe("E0970: a value with no address where C takes one", () => {
  it("rejects a call's or an operator's result, a struct literal, a struct for void*", async () => {
    const found = await errorsOf("E0970", [
      "void f(u8 narrow) {",
      "    show_bytes(next_byte());",
      "    show_bytes(narrow + 1);",
      "    show_point(make_point());",
      "    show_point({x: 1, y: 2});",
      "    any_size(make_point());",
      "    show_bytes((narrow = 1) ? narrow : narrow);",
      "    show_bytes([1, 2, 3, 4]);",
      "}",
    ]);
    expect(found.map((e) => e.message)).toEqual([
      expect.stringContaining(
        "'next_byte()' has no address, and parameter 1 of 'show_bytes' (const uint8_t*) takes one",
      ),
      expect.stringContaining("'narrow + 1' has no address"),
      expect.stringContaining("'make_point()' has no address"),
      expect.stringContaining("'{x: 1, y: 2}' has no address"),
      expect.stringContaining(
        "'make_point()' has no address, and parameter 1 of 'any_size' (const void*) takes one",
      ),
      expect.stringContaining(
        "'(narrow = 1) ? narrow : narrow' has no address",
      ),
      expect.stringContaining("'[1, 2, 3, 4]' has no address"),
    ]);
    expect(found[0].help).toContain("Copy it into a variable and pass that");
  });

  it("passes an object, a handle and a literal on", async () => {
    const found = await errorsOf("E0970", [
      "struct Holder { u8 count; CPoint at; }",
      "void f(u8 narrow) {",
      "    Holder held <- {count: 1, at: {x: 1, y: 2}};",
      "    CPoint made <- make_point();",
      "    show_bytes(narrow);",
      "    show_bytes(held.count);",
      "    show_point(held.at);",
      "    any_size(made);",
      "    dev_show(dev_open());",
      "    show_bytes(0);",
      "    show_bytes((narrow));",
      "    show_bytes(next_ptr());",
      // A literal of the pointee's type is a number, E0969's
      "    show_char('a');",
      "}",
    ]);
    expect(found).toEqual([]);
  });
});

describe("E0895: an object of another type for a C pointer parameter", () => {
  it("types a header's scalar as C declares it", async () => {
    const found = await errorsOf("E0895", [
      "void f() {",
      "    show_bytes(shared_word);",
      "    show_bytes(shared_bytes);",
      "    show_size(shared_size);",
      "}",
    ]);
    expect(found.map((e) => e.message)).toEqual([
      expect.stringContaining(
        "'shared_word' is uint32_t, and parameter 1 of 'show_bytes' points to uint8_t",
      ),
    ]);
  });

  it("types a struct a header's call returns, and passes a pointer it returns", async () => {
    const found = await errorsOf("E0895", [
      "void f() {",
      "    show_point(make_other());",
      "    show_bytes(next_ptr());",
      "}",
    ]);
    expect(found.map((e) => e.message)).toEqual([
      expect.stringContaining(
        "'make_other()' is COther, and parameter 1 of 'show_point' points to CPoint",
      ),
    ]);
  });
});
