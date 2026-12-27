/**
 * Whole runs of the test runner on a small place of tests that all pass: what
 * it says, which programs it builds, and what it leaves behind.
 *
 * The runs are the real ones: cnx and every compiler of the matrix start.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type ITestRunEnd from "./ITestRunEnd";
import TempPlace from "./TempPlace";
import TestSources from "./TestSources";

/** Every kind of test that passes, each as small as it can be. */
const FILES = {
  "tests/include/of-all.h": [
    "#ifndef OF_ALL_H",
    "#define OF_ALL_H",
    "#include <stdint.h>",
    "static inline uint32_t limitOfAll(void) { return 4U; }",
    "#endif",
    "",
  ].join("\n"),
  // A file that two tests include, and that is no test
  "tests/math/shared.cnx": [
    "u32 sharedTwice(u32 value) {",
    "    return value * 2;",
    "}",
    "",
  ].join("\n"),
  "tests/math/add.test.cnx": [
    "// test-execution",
    '#include "shared.cnx"',
    "#include <of-all.h>",
    "",
    "u32 runAdd() {",
    "    u32 sum <- sharedTwice(2);",
    "    u32 limit <- limitOfAll();",
    "    if (sum != limit) {",
    "        return 1;",
    "    }",
    "    return 0;",
    "}",
    "",
  ].join("\n"),
  "tests/math/twice.test.cnx": [
    "// test-execution",
    '#include "shared.cnx"',
    "",
    "u32 runTwice() {",
    "    u32 twice <- sharedTwice(3);",
    "    if (twice != 6) {",
    "        return 1;",
    "    }",
    "    return 0;",
    "}",
    "",
  ].join("\n"),
  "tests/math/only-compiled.test.cnx": TestSources.compiled("Compiled"),
  "tests/refused/write.test.cnx": TestSources.refused("Refused"),
  "tests/own/alone.test.cnx": TestSources.withMain(),
  "tests/pinned/board.test.cnx": `#pragma target cortex-m4\n${TestSources.compiled("Pinned")}`,
  // Its program is linked with a hand-written file
  "tests/linked/counter.h": [
    "#ifndef COUNTER_H",
    "#define COUNTER_H",
    "#include <stdint.h>",
    "uint32_t countedTwice(uint32_t value);",
    "#endif",
    "",
  ].join("\n"),
  "tests/linked/counter.c": [
    '#include "counter.h"',
    "uint32_t countedTwice(uint32_t value) { return value * 2U; }",
    "",
  ].join("\n"),
  "tests/linked/counter.test.cnx": [
    "// test-execution",
    "// test-link: counter.c",
    '#include "counter.h"',
    "",
    "u32 runCounter() {",
    "    u32 counted <- countedTwice(2);",
    "    if (counted != 4) {",
    "        return 1;",
    "    }",
    "    return 0;",
    "}",
    "",
  ].join("\n"),
  // What cnx writes for it does not compile, and nothing compiles it: a
  // program is compiled when one of its tests is, so this one is alone
  "tests/skip/broken.h": [
    "#ifndef BROKEN_H",
    "#define BROKEN_H",
    "static inline int brokenValue(void) { return declaredNowhere; }",
    "#endif",
    "",
  ].join("\n"),
  "tests/skip/not-compiled.test.cnx": `// test-transpile-only\n#include "broken.h"\n${TestSources.compiled("NotCompiled")}`,
  // It is about where a target comes from: cnx finds none, and refuses it
  "tests/untold/none.test.cnx":
    "// test-error\n// test-no-target\nvoid untoldTarget() { }\n",
  "tests/alone.txt": [
    "# has a `main` of its own",
    "tests/own/alone.test.cnx",
    "# is given no target, which would take the target from every other test",
    "tests/untold/none.test.cnx",
    "# cannot be compiled",
    "tests/skip/not-compiled.test.cnx",
    "",
  ].join("\n"),
};

const TESTS = Object.keys(FILES).filter((name) => name.endsWith(".test.cnx"));
const MATRIX = ["host", "cortex-m7", "atmega328p"];

/** The names of `kind` programs: one for each target, in each language. */
function programs(
  kind: string,
  targets: readonly string[],
  modes: readonly string[] = ["c", "cpp"],
): string[] {
  return targets.flatMap((target) =>
    modes.map((mode) => `${kind}-${target}-${mode}`),
  );
}

describe("a run of tests that pass", () => {
  let temp: TempPlace;
  let updated: ITestRunEnd;
  let sources: string[];
  let end: ITestRunEnd;
  let left: string[];

  beforeAll(async () => {
    temp = new TempPlace(FILES);
    updated = await temp.update();
    sources = temp.filesBelow("tests");
    end = await temp.run();
    left = temp.filesBelow("tests");
  });

  afterAll(() => {
    temp.remove();
  });

  it("says how many tests passed, and exits with 0", () => {
    expect(end.errors).toEqual([]);
    expect(end.log).toEqual([
      expect.stringMatching(
        new RegExp(`^${TESTS.length} tests passed in [\\d.]+ s$`),
      ),
    ]);
    expect(end.code).toBe(0);
  });

  it("builds a shared program of the tests for each target and language, and one for each test that is alone", () => {
    const built = temp
      .namesIn(".cnx/tests")
      .filter((name) => name !== "written.txt");
    expect(built).toEqual(
      [
        ...programs("all-tests", [...MATRIX, "cortex-m4"]),
        ...programs("all-errors", MATRIX, ["c"]),
        ...programs("tests.own.alone", MATRIX),
        ...programs("tests.skip.not-compiled", MATRIX),
        "tests.untold.none-host-c",
      ].sort(),
    );
  });

  it("gives cnx a file that includes every test of the program, and nothing else", () => {
    expect(temp.read("tests/all-tests-host-cpp.cnx")).toBe(
      [
        '#include "linked/counter.test.cnx"',
        '#include "math/add.test.cnx"',
        '#include "math/only-compiled.test.cnx"',
        '#include "math/twice.test.cnx"',
        "",
      ].join("\n"),
    );
    expect(temp.read("tests/all-tests-cortex-m4-c.cnx")).toBe(
      '#include "pinned/board.test.cnx"\n',
    );
    expect(temp.read("tests/all-errors-atmega328p-c.cnx")).toBe(
      '#include "refused/write.test.cnx"\n',
    );
  });

  it("runs the host's program from a main that calls every run function", () => {
    expect(temp.read(".cnx/tests/all-tests-host-cpp/main.cpp")).toBe(
      [
        '#include "report.h"',
        "",
        'extern "C" uint32_t runCounter(void);',
        'extern "C" uint32_t runAdd(void);',
        'extern "C" uint32_t runTwice(void);',
        "",
        "int main(void) {",
        "    report(runCounter());",
        "    report(runAdd());",
        "    report(runTwice());",
        "    return 0;",
        "}",
        "",
      ].join("\n"),
    );
    expect(temp.has(".cnx/tests/all-tests-host-c/program")).toBe(true);
    expect(temp.has(".cnx/tests/all-tests-cortex-m7-c/main.c")).toBe(false);
    expect(temp.has(".cnx/tests/all-tests-cortex-m7-c/program")).toBe(false);
  });

  it("writes nothing under tests/ but the files that include every test", () => {
    const entries = [
      ...programs("all-tests", [...MATRIX, "cortex-m4"]),
      ...programs("all-errors", MATRIX, ["c"]),
    ].map((name) => `tests/${name}.cnx`);
    const written = Object.keys(FILES).filter((name) =>
      name.startsWith("tests/"),
    );
    expect(left).toEqual(sources);
    expect(left.filter((name) => !name.includes(".expected."))).toEqual(
      [...written, ...entries].sort(),
    );
  });

  it("lists each test's generated files from its home program, and the files of an included file once", () => {
    const host = (mode: string, names: readonly string[]) =>
      names.map((name) => `.cnx/tests/all-tests-host-${mode}/tests/${name}`);
    const both = (name: string, c: string, cpp: string) => [
      ...[".c", ".h"].map((kind) => `.cnx/tests/${c}/tests/${name}${kind}`),
      ...[".cpp", ".hpp"].map(
        (kind) => `.cnx/tests/${cpp}/tests/${name}${kind}`,
      ),
    ];
    const ofHost = [
      "linked/counter.test",
      "math/add.test",
      "math/only-compiled.test",
      "math/shared",
      "math/twice.test",
    ];
    expect(temp.read(".cnx/tests/written.txt").split("\n")).toEqual([
      ...[
        ...host(
          "c",
          ofHost.flatMap((name) => [`${name}.c`, `${name}.h`]),
        ),
        ...host(
          "cpp",
          ofHost.flatMap((name) => [`${name}.cpp`, `${name}.hpp`]),
        ),
        ...both(
          "pinned/board.test",
          "all-tests-cortex-m4-c",
          "all-tests-cortex-m4-cpp",
        ),
        ...both(
          "skip/not-compiled.test",
          "tests.skip.not-compiled-host-c",
          "tests.skip.not-compiled-host-cpp",
        ),
        // cnx writes no header for a file that has a `main` and nothing else
        ".cnx/tests/tests.own.alone-host-c/tests/own/alone.test.c",
        ".cnx/tests/tests.own.alone-host-cpp/tests/own/alone.test.cpp",
      ].sort(),
      "",
    ]);
  });

  it("leaves what cnx wrote for the file that includes every test out of the list", () => {
    expect(
      temp.has(".cnx/tests/all-tests-host-c/tests/all-tests-host-c.c"),
    ).toBe(true);
    expect(temp.read(".cnx/tests/written.txt")).not.toContain(
      "tests/all-tests-host-c.",
    );
  });

  it("wrote the `.expected` files of every test and of the file that tests include", () => {
    expect(updated.code).toBe(0);
    expect(sources.filter((name) => name.includes(".expected."))).toEqual(
      [
        ...[
          "linked/counter",
          "math/add",
          "math/only-compiled",
          "math/shared",
          "math/twice",
          "pinned/board",
          "skip/not-compiled",
        ].flatMap((name) =>
          ["c", "cpp", "h", "hpp"].map(
            (kind) => `tests/${name}.expected.${kind}`,
          ),
        ),
        "tests/own/alone.expected.c",
        "tests/own/alone.expected.cpp",
        "tests/refused/write.expected.error",
        "tests/untold/none.expected.error",
      ].sort(),
    );
    expect(temp.read("tests/untold/none.expected.error")).toContain("E0515");
  });

  describe("of one folder", () => {
    let some: ITestRunEnd;

    beforeAll(async () => {
      some = await temp.run("tests/math");
    });

    it("runs the tests below the folder, and passes", () => {
      expect(some).toEqual({
        code: 0,
        errors: [],
        log: [expect.stringMatching(/^3 tests passed in [\d.]+ s$/)],
      });
    });

    it("leaves no list of generated files, though a run of every test wrote one before it", () => {
      expect(
        temp.has(".cnx/tests/all-tests-host-c/tests/math/add.test.c"),
      ).toBe(true);
      expect(temp.has(".cnx/tests/written.txt")).toBe(false);
    });
  });

  describe("of one test's file", () => {
    let one: ITestRunEnd;

    beforeAll(async () => {
      await temp.run();
      one = await temp.run("tests/math/twice.test.cnx");
    });

    it("runs that test, and passes", () => {
      expect(one).toEqual({
        code: 0,
        errors: [],
        log: [expect.stringMatching(/^1 tests passed in [\d.]+ s$/)],
      });
      expect(temp.read("tests/all-tests-host-c.cnx")).toBe(
        '#include "math/twice.test.cnx"\n',
      );
    });

    it("leaves no list of generated files, though a run of every test wrote one before it", () => {
      expect(temp.has(".cnx/tests/written.txt")).toBe(false);
    });
  });

  it("says that there is no test at a path with none, and exits with 1", async () => {
    temp.write({ "tests/empty/notes.txt": "no test here\n" });
    for (const path of [
      "tests/empty",
      "tests/gone",
      "tests/math/gone.test.cnx",
    ]) {
      expect(await temp.run(path)).toEqual({
        code: 1,
        errors: ["No test there"],
        log: [],
      });
    }
    temp.delete("tests/empty");
  });
});
