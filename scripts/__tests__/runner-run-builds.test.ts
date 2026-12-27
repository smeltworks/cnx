/**
 * Whole runs of the test runner on places where what cnx generated does not
 * build, where cnx wrote beside a source, and where cnx refused the launch of
 * tests that must pass.
 *
 * The runs are the real ones: cnx and every compiler of the matrix start.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type ITestRunEnd from "./ITestRunEnd";
import TempPlace from "./TempPlace";
import TestSources from "./TestSources";

const CELLS = [
  "host c",
  "host cpp",
  "cortex-m7 c",
  "cortex-m7 cpp",
  "atmega328p c",
  "atmega328p cpp",
];

/** A function with a local that nothing reads: a warning, and no error. */
function unusedLocal(name: string): string {
  return [
    `u32 unused${name}(u32 value) {`,
    `    u32 neverRead${name} <- value;`,
    "    return value;",
    "}",
    "",
  ].join("\n");
}

/** The lines about one file, each without `FAIL` and the file's name. */
function failuresOf(run: ITestRunEnd, name: string): string[] {
  const start = `FAIL  ${name} `;
  return run.log
    .filter((line) => line.startsWith(start))
    .map((line) => line.slice(start.length));
}

describe("a run of tests whose generated code does not build", () => {
  let temp: TempPlace;
  let end: ITestRunEnd;

  beforeAll(async () => {
    temp = new TempPlace({
      "tests/alone.txt": [
        "tests/own/far-user.test.cnx",
        "tests/links/nowhere.test.cnx",
        "",
      ].join("\n"),
      // A function that no file defines: the test compiles, and does not link
      "tests/links/nowhere.h": "void definedNowhere(void);\n",
      "tests/links/nowhere.test.cnx": [
        "// test-execution",
        '#include "nowhere.h"',
        "",
        "i32 main() {",
        "    definedNowhere();",
        "    return 0;",
        "}",
        "",
      ].join("\n"),
      // cnx reads no body of a C function, and the compilers do
      "tests/build/broken.h": [
        "#ifndef BROKEN_H",
        "#define BROKEN_H",
        "static inline int brokenValue(void) { return notDeclaredAnywhere; }",
        "#endif",
        "",
      ].join("\n"),
      "tests/build/broken.test.cnx": `#include "broken.h"\n${TestSources.compiled("Broken")}`,
      "tests/build/fine.test.cnx": TestSources.executed("Fine"),
      "tests/warn/marked.test.cnx": `// test-no-warnings\n${unusedLocal("Marked")}`,
      "tests/warn/unmarked.test.cnx": unusedLocal("Unmarked"),
      // A marked test with no warning of its own, and two in what it includes
      "tests/warn/leaky.cnx": unusedLocal("Leaky"),
      "tests/warn/inner.cnx": unusedLocal("Inner"),
      "tests/warn/outer.cnx": `#include "inner.cnx"\n${TestSources.compiled("Outer")}`,
      "tests/warn/quiet-marked.test.cnx": [
        "// test-no-warnings",
        '#include "leaky.cnx"',
        '#include "outer.cnx"',
        TestSources.compiled("QuietMarked"),
      ].join("\n"),
      // The same warning in what a test without the marker includes
      "tests/warn/loose.cnx": unusedLocal("Loose"),
      "tests/warn/loose-user.test.cnx": `#include "loose.cnx"\n${TestSources.compiled("LooseUser")}`,
      // A test with a program of its own, which includes from another folder
      "tests/other/far.cnx": [
        "u32 farValue(u32 value) {",
        "    return value;",
        "}",
        "",
      ].join("\n"),
      "tests/own/far-user.test.cnx": `#include "../other/far.cnx"\n${TestSources.withMain()}`,
    });
    await temp.update();
    end = await temp.run();
  });

  afterAll(() => {
    temp.remove();
  });

  it("exits with 1 and counts the problems", () => {
    expect(end.code).toBe(1);
    expect(end.log.at(-1)).toMatch(/^28 problems in 8 tests, [\d.]+ s$/);
  });

  it("fails a generated file that does not compile, for each program, with what the compiler said", () => {
    const failures = failuresOf(end, "tests/build/broken.test.cnx");
    expect(failures.map((line) => line.split("\n")[0])).toEqual(
      CELLS.map(
        (cell) =>
          `[${cell}] broken.test.${cell.split(" ")[1]} does not compile:`,
      ),
    );
    for (const failure of failures) {
      expect(failure).toMatch(/broken\.h:3:46: error: .notDeclaredAnywhere./);
    }
  });

  it("fails a warning in a `// test-no-warnings` test", () => {
    const failures = failuresOf(end, "tests/warn/marked.test.cnx");
    expect(failures.map((line) => line.split("\n")[0])).toEqual(
      CELLS.map(
        (cell) =>
          `[${cell}] marked.test.${cell.split(" ")[1]} does not compile:`,
      ),
    );
    for (const failure of failures) {
      expect(failure).toMatch(
        /error: unused variable .neverReadMarked. \[-Werror=unused-variable\]/,
      );
    }
  });

  it("has nothing against the same warning in a test without the marker", () => {
    expect(failuresOf(end, "tests/warn/unmarked.test.cnx")).toEqual([]);
    expect(failuresOf(end, "tests/build/fine.test.cnx")).toEqual([]);
  });

  it.each([
    ["a file that a `// test-no-warnings` test includes", "leaky", "Leaky"],
    ["a file that such a file includes", "inner", "Inner"],
  ])("fails a warning in %s", (_, file, name) => {
    const failures = failuresOf(end, `tests/warn/${file}.cnx`);
    expect(failures.map((line) => line.split("\n")[0])).toEqual(
      CELLS.map(
        (cell) =>
          `[${cell}] ${file}.${cell.split(" ")[1]} does not compile without a warning, which \`// test-no-warnings\` in tests/warn/quiet-marked.test.cnx asks of what it includes:`,
      ),
    );
    for (const failure of failures) {
      expect(failure).toContain(
        `error: unused variable 'neverRead${name}' [-Werror=unused-variable]`,
      );
    }
  });

  it("has nothing against the marked test itself, or a file with no warning", () => {
    expect(failuresOf(end, "tests/warn/quiet-marked.test.cnx")).toEqual([]);
    expect(failuresOf(end, "tests/warn/outer.cnx")).toEqual([]);
  });

  it("has nothing against the same warning in what a test without the marker includes", () => {
    expect(failuresOf(end, "tests/warn/loose.cnx")).toEqual([]);
    expect(failuresOf(end, "tests/warn/loose-user.test.cnx")).toEqual([]);
  });

  it("fails a program that does not link, with what the linker said", () => {
    const failures = failuresOf(end, "tests/links/nowhere.test.cnx");
    expect(failures.map((line) => line.split("\n")[0])).toEqual([
      "[host c] it does not link:",
      "[host cpp] it does not link:",
    ]);
    for (const failure of failures) {
      expect(failure).toMatch(/undefined reference to .definedNowhere/);
    }
  });

  it("fails a test for which cnx wrote beside a source, and names the files", () => {
    const advice =
      "beside its source. A file that a test with a program of its own includes has to be in the test's folder, or below it";
    expect(failuresOf(end, "tests/own/far-user.test.cnx")).toEqual([
      `[host c, cortex-m7 c, atmega328p c] cnx wrote tests/other/far.c, tests/other/far.h ${advice}`,
      `[host cpp, cortex-m7 cpp, atmega328p cpp] cnx wrote tests/other/far.cpp, tests/other/far.hpp ${advice}`,
    ]);
  });

  it("leaves none of the files that cnx wrote beside a source", () => {
    expect(temp.filesBelow("tests/other")).toEqual(["tests/other/far.cnx"]);
    expect(temp.filesBelow("tests/own")).toEqual([
      "tests/own/far-user.test.cnx",
    ]);
  });
});

describe("a run in which cnx refuses the tests that must pass", () => {
  let temp: TempPlace;
  let end: ITestRunEnd;

  beforeAll(async () => {
    temp = new TempPlace({
      "tests/a/first.test.cnx": TestSources.executed("First"),
      "tests/a/second.test.cnx": TestSources.compiled("Second"),
      // An error, in a test that does not say that cnx must refuse it
      "tests/a/wrong.test.cnx": TestSources.wrongWrite("Wrong"),
    });
    end = await temp.update();
  });

  afterAll(() => {
    temp.remove();
  });

  it("fails every program of them with what cnx said", () => {
    expect(end.code).toBe(1);
    const refusals = end.log.filter((line) => line.includes("cnx refused it:"));
    expect(refusals).toHaveLength(1);
    expect(refusals[0]).toContain(`[${CELLS.join(", ")}] cnx refused it:`);
    expect(refusals[0]).toContain(
      "tests/a/wrong.test.cnx:3:4 error[E0900]: cannot assign to read-only variable 'heldWrong'",
    );
    expect(end.log.at(-1)).toMatch(/^1 problems in 3 tests, [\d.]+ s$/);
  });

  it("writes no `.expected` file, even with `--update`", () => {
    expect(temp.filesBelow("tests/a")).toEqual([
      "tests/a/first.test.cnx",
      "tests/a/second.test.cnx",
      "tests/a/wrong.test.cnx",
    ]);
  });
});

describe("a run in which cnx refuses tests that have `.expected` files", () => {
  let temp: TempPlace;
  let end: ITestRunEnd;

  beforeAll(async () => {
    temp = new TempPlace({
      "tests/a/first.test.cnx": TestSources.executed("First"),
      "tests/a/second.test.cnx": TestSources.compiled("Second"),
    });
    await temp.update();
    temp.write({ "tests/a/wrong.test.cnx": TestSources.wrongWrite("Wrong") });
    end = await temp.run();
  });

  afterAll(() => {
    temp.remove();
  });

  it("says once that cnx refused them, and not that each `.expected` file was compared with nothing", () => {
    expect(temp.filesBelow("tests/a")).toContain("tests/a/first.expected.c");
    expect(end.code).toBe(1);
    expect(end.log).toHaveLength(2);
    expect(end.log[0]).toContain(`[${CELLS.join(", ")}] cnx refused it:`);
    expect(end.log[1]).toMatch(/^1 problems in 3 tests, [\d.]+ s$/);
  });
});
