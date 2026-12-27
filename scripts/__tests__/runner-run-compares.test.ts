/**
 * Whole runs of the test runner on a place where tests fail for what cnx
 * generates and for what their program reports: each problem is a line that
 * names its test, and one problem does not hide another.
 *
 * The runs are the real ones: cnx and every compiler of the matrix start.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type ITestRunEnd from "./ITestRunEnd";
import TempPlace from "./TempPlace";
import TestSources from "./TestSources";

const FILES = {
  "tests/alone.txt": "tests/own/only-main.test.cnx\n",
  // cnx writes no header for a file that has nothing but a `main`
  "tests/own/only-main.test.cnx": TestSources.withMain(),
  "tests/math/shared.cnx": [
    "u32 sharedTwice(u32 value) {",
    "    return value * 2;",
    "}",
    "",
  ].join("\n"),
  "tests/math/includes.test.cnx": `#include "shared.cnx"\n${TestSources.compiled("Includes")}`,
  // Its third check fails
  "tests/math/three.test.cnx": TestSources.executed("Three", 3),
  "tests/math/passes.test.cnx": TestSources.executed("Passes"),
  "tests/math/stale.test.cnx": TestSources.compiled("Stale"),
  "tests/math/missing.test.cnx": TestSources.compiled("Missing"),
  "tests/math/c-only.test.cnx": `// test-c-only\n${TestSources.compiled("OnlyC")}`,
  // It prints the language that it is compiled as
  "tests/say/language.h": [
    "#ifndef LANGUAGE_H",
    "#define LANGUAGE_H",
    "#include <stdio.h>",
    "static inline void sayLanguage(void) {",
    "#ifdef __cplusplus",
    '    (void)puts("C++");',
    "#else",
    '    (void)puts("C");',
    "#endif",
    "}",
    "#endif",
    "",
  ].join("\n"),
  "tests/say/language.test.cnx": [
    "// test-execution",
    '#include "language.h"',
    "",
    "u32 runLanguage() {",
    "    sayLanguage();",
    "    return 0;",
    "}",
    "",
  ].join("\n"),
  // The last executed test ends the program, after it has run
  "tests/stop/stop.h": [
    "#ifndef STOP_H",
    "#define STOP_H",
    "#include <stdlib.h>",
    "static inline void stopNow(void) { exit(7); }",
    "#endif",
    "",
  ].join("\n"),
  "tests/stop/a-stops.test.cnx": [
    "// test-execution",
    '#include "stop.h"',
    "",
    "u32 runStops() {",
    "    stopNow();",
    "    return 0;",
    "}",
    "",
  ].join("\n"),
  "tests/stop/b-not-reached.test.cnx": TestSources.executed("NotReached"),
  // A folder whose `.cnx` file only a test of another folder includes
  "tests/lib/helper.cnx": [
    "u32 helperOfLib(u32 value) {",
    "    return value;",
    "}",
    "",
  ].join("\n"),
  "tests/lib/own.test.cnx": TestSources.compiled("OwnOfLib"),
  "tests/user/uses.test.cnx": `#include "../lib/helper.cnx"\n${TestSources.compiled("Uses")}`,
};

describe("a run of tests of which some fail", () => {
  let temp: TempPlace;
  let end: ITestRunEnd;

  /** The lines about one file, each without `FAIL` and the file's name. */
  function failuresOf(name: string, run: ITestRunEnd = end): string[] {
    const start = `FAIL  ${name} `;
    return run.log
      .filter((line) => line.startsWith(start))
      .map((line) => line.slice(start.length));
  }

  beforeAll(async () => {
    temp = new TempPlace(FILES);
    await temp.update();
    temp.write({
      // Not what cnx writes for the test
      "tests/math/stale.expected.c": `${temp.read("tests/math/stale.expected.c")}// of an older cnx\n`,
      // Not what cnx writes for the file that a test includes
      "tests/math/shared.expected.h": `${temp.read("tests/math/shared.expected.h")}// of an older cnx\n`,
      // No program is in C++, so nothing is compared with it
      "tests/math/c-only.expected.cpp": "// left behind\n",
      // cnx writes no such file for the test
      "tests/own/only-main.expected.h": "// left behind\n",
      // Of a file that is not there
      "tests/lib/orphan.expected.c": "// left behind\n",
    });
    temp.delete("tests/math/missing.expected.h");
    end = await temp.run();
  });

  afterAll(() => {
    temp.remove();
  });

  it("exits with 1, and counts the problems and the tests", () => {
    expect(end.code).toBe(1);
    expect(end.errors).toEqual([]);
    const problems = end.log.filter((line) => line.startsWith("FAIL  "));
    expect(end.log).toEqual([
      ...problems,
      expect.stringMatching(
        new RegExp(`^${problems.length} problems in 12 tests, [\\d.]+ s$`),
      ),
    ]);
  });

  it("names the test whose run function returned a number, with the number", () => {
    expect(failuresOf("tests/math/three.test.cnx")).toEqual([
      "[host c, host cpp] returned 3",
    ]);
  });

  it("fails generated code that is not what the `.expected` file says, on every target", () => {
    expect(failuresOf("tests/math/stale.test.cnx")).toEqual([
      "[host c, cortex-m7 c, atmega328p c] the .c is not what stale.expected.c says",
    ]);
  });

  it("fails a test that has no `.expected` file for what cnx wrote", () => {
    expect(failuresOf("tests/math/missing.test.cnx")).toEqual([
      "[host c, cortex-m7 c, atmega328p c] cnx wrote a .h, but there is no missing.expected.h",
    ]);
  });

  it("fails an `.expected` file for which cnx wrote nothing", () => {
    expect(failuresOf("tests/own/only-main.test.cnx")).toEqual([
      "[host c, cortex-m7 c, atmega328p c] cnx wrote no .h, but there is a only-main.expected.h",
    ]);
  });

  it("fails an `.expected` file that no program is compared with", () => {
    expect(failuresOf("tests/math/c-only.expected.cpp")).toEqual([
      "[source] no program is compared with it",
    ]);
    expect(failuresOf("tests/lib/orphan.expected.c")).toEqual([
      "[source] no program is compared with it",
    ]);
  });

  it("holds a file that a test includes to its `.expected` files too", () => {
    expect(failuresOf("tests/math/shared.cnx")).toEqual([
      "[host c, cortex-m7 c, atmega328p c] the .h is not what shared.expected.h says",
    ]);
  });

  it("fails a test that prints one thing in C and another in C++", () => {
    expect(failuresOf("tests/say/language.test.cnx")).toEqual([
      "[host] prints one thing in C and another in C++",
    ]);
  });

  it("names the test that ended the program, and says how many tests did not run", () => {
    expect(failuresOf("tests/stop/a-stops.test.cnx")).toEqual([
      "[host c, host cpp] ended the program: ended with exit status 7. 1 tests after it did not run",
    ]);
    expect(failuresOf("tests/stop/b-not-reached.test.cnx")).toEqual([]);
  });

  it("compiles and runs a program whose generated code is not as expected: the other problems are reported too", () => {
    expect(failuresOf("tests/math/stale.test.cnx")).toHaveLength(1);
    expect(failuresOf("tests/math/three.test.cnx")).toHaveLength(1);
    expect(temp.has(".cnx/tests/all-tests-host-c/program")).toBe(true);
  });

  it("has nothing against the tests that pass", () => {
    for (const name of [
      "math/passes",
      "math/includes",
      "lib/own",
      "user/uses",
    ]) {
      expect(failuresOf(`tests/${name}.test.cnx`)).toEqual([]);
    }
    expect(end.log).toHaveLength(10);
  });

  describe("of one folder", () => {
    let some: ITestRunEnd;

    beforeAll(async () => {
      some = await temp.run("tests/lib");
    });

    it("does not ask about an unread `.expected` file of a file that is not a test: a test of another folder may include it", () => {
      expect(temp.has("tests/lib/helper.expected.c")).toBe(true);
      expect(temp.has("tests/lib/orphan.expected.c")).toBe(true);
      expect(some).toEqual({
        code: 0,
        errors: [],
        log: [expect.stringMatching(/^1 tests passed in [\d.]+ s$/)],
      });
    });

    it("asks about an unread `.expected` file of a test in the folder", async () => {
      temp.write({
        "tests/lib/extra.test.cnx": `// test-c-only\n${TestSources.compiled("Extra")}`,
        "tests/lib/extra.expected.hpp": "// left behind\n",
      });
      const asked = await temp.run("--update", "tests/lib");
      expect(failuresOf("tests/lib/extra.expected.hpp", asked)).toEqual([
        "[source] no program is compared with it",
      ]);
      expect(asked.code).toBe(1);
    });
  });
});
