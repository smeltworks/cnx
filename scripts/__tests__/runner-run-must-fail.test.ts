/**
 * Whole runs of the test runner on a place with `// test-target-xfail`
 * tests: a cell that a marker names must fail, with the text that the marker
 * quotes. And a run with `--transpile-only`, which settles none of that.
 *
 * The runs are the real ones: cnx and every compiler of the matrix start.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type ITestRunEnd from "./ITestRunEnd";
import TempPlace from "./TempPlace";
import TestSources from "./TestSources";

/** A C header that warns where `condition` holds, and only there. */
function warningWhere(condition: string, text: string): string {
  return [`#if ${condition}`, `#warning "${text}"`, "#endif", ""].join("\n");
}

const FILES = {
  "tests/alone.txt": [
    "tests/host/still-passes.test.cnx",
    "tests/host/still-fails.test.cnx",
    "",
  ].join("\n"),
  // Only atmega328p has an `int` of two bytes
  "tests/cell/narrow.h": warningWhere(
    "__SIZEOF_INT__ == 2",
    "int is narrow here",
  ),
  "tests/cell/as-quoted.test.cnx": [
    '// test-target-xfail: atmega328p #1 "int is narrow here"',
    '#include "narrow.h"',
    TestSources.compiled("AsQuoted"),
  ].join("\n"),
  "tests/cell/other-text.test.cnx": [
    '// test-target-xfail: atmega328p #1 "some other text"',
    '#include "narrow.h"',
    TestSources.compiled("OtherText"),
  ].join("\n"),
  "tests/cell/passes.test.cnx": [
    '// test-target-xfail: cortex-m7 #1 "int is narrow here"',
    TestSources.compiled("Passes"),
  ].join("\n"),
  "tests/cell/unmarked.test.cnx": TestSources.executed("Unmarked"),
  // Only the host has pointers of eight bytes
  "tests/host/wide.h": warningWhere(
    "__SIZEOF_POINTER__ == 8",
    "pointers are wide here",
  ),
  "tests/host/still-passes.test.cnx": [
    '// test-target-xfail: host #1 "pointers are wide here"',
    '#include "wide.h"',
    TestSources.withMain(),
  ].join("\n"),
  "tests/host/still-fails.test.cnx": [
    '// test-target-xfail: host #1 "pointers are wide here"',
    '#include "wide.h"',
    TestSources.withMain(2),
  ].join("\n"),
  // Not alone: each has a run function, which the global main calls
  "tests/host/run-passes.test.cnx": [
    '// test-target-xfail: host #1 "pointers are wide here"',
    '#include "wide.h"',
    TestSources.executed("RunPasses"),
  ].join("\n"),
  "tests/host/run-fails.test.cnx": [
    '// test-target-xfail: host #1 "pointers are wide here"',
    '#include "wide.h"',
    TestSources.executed("RunFails", 3),
  ].join("\n"),
};

describe("a run of tests with cells that must fail", () => {
  let temp: TempPlace;
  let end: ITestRunEnd;

  /** The lines about one test, each without `FAIL` and the test's name. */
  function failuresOf(name: string): string[] {
    const start = `FAIL  tests/${name}.test.cnx `;
    return end.log
      .filter((line) => line.startsWith(start))
      .map((line) => line.slice(start.length));
  }

  beforeAll(async () => {
    temp = new TempPlace(FILES);
    await temp.update();
    end = await temp.run();
  });

  afterAll(() => {
    temp.remove();
  });

  it("exits with 1 and counts the problems", () => {
    expect(end.code).toBe(1);
    expect(end.log.at(-1)).toMatch(/^5 problems in 8 tests, [\d.]+ s$/);
  });

  it("passes a cell that fails as its marker quotes", () => {
    expect(failuresOf("cell/as-quoted")).toEqual([]);
    expect(failuresOf("cell/unmarked")).toEqual([]);
  });

  it("builds a marked cell as a program of its own, and the test's other cells with the other tests", () => {
    const programs = temp
      .namesIn(".cnx/tests")
      .filter((name) => name.includes("as-quoted"));
    expect(programs).toEqual([
      "tests.cell.as-quoted-atmega328p-c",
      "tests.cell.as-quoted-atmega328p-cpp",
    ]);
    expect(temp.read("tests/all-tests-atmega328p-c.cnx")).not.toContain(
      "as-quoted",
    );
    expect(temp.read("tests/all-tests-host-c.cnx")).toContain("as-quoted");
  });

  it("fails a marked cell that passes", () => {
    expect(failuresOf("cell/passes")).toEqual([
      "[cortex-m7 c, cortex-m7 cpp] `// test-target-xfail: cortex-m7 #1` expects cortex-m7 to fail, and it passed: remove the marker and update #1",
    ]);
  });

  it("fails a marked cell that fails with other text than its marker quotes", () => {
    const failures = failuresOf("cell/other-text");
    expect(failures).toHaveLength(2);
    expect(failures[0]).toMatch(
      /^\[atmega328p c\] `\/\/ test-target-xfail` expects atmega328p to fail with "some other text" \(#1\), and it failed otherwise:/,
    );
    expect(failures[0]).toContain('#warning "int is narrow here"');
    expect(failures[1]).toMatch(/^\[atmega328p cpp\] /);
  });

  it("runs an executed test whose host cell is marked: the marker waives only the warnings of its compile", () => {
    expect(failuresOf("host/still-passes")).toEqual([]);
    expect(failuresOf("host/still-fails")).toEqual([
      "[host c, host cpp] ended with exit status 2",
    ]);
  });

  it("runs such a test that is not alone through a global main of its own program", () => {
    expect(failuresOf("host/run-passes")).toEqual([]);
    expect(failuresOf("host/run-fails")).toEqual([
      "[host c, host cpp] returned 3",
    ]);
    expect(temp.has(".cnx/tests/tests.host.run-passes-host-c/main.c")).toBe(
      true,
    );
  });

  describe("with `--transpile-only`", () => {
    let only: ITestRunEnd;

    beforeAll(async () => {
      only = await temp.run("--transpile-only");
    });

    it("settles no cell that must fail, and runs no program", () => {
      expect(only).toEqual({
        code: 0,
        errors: [],
        log: [expect.stringMatching(/^8 tests passed in [\d.]+ s$/)],
      });
    });

    it("starts no compiler: there is no object file and no program", () => {
      const built = temp
        .filesBelow(".cnx/tests")
        .filter((name) => /\.o$|\.a$|\/program$/.test(name));
      expect(built).toEqual([]);
      expect(temp.has(".cnx/tests/all-tests-host-c/tests/cell")).toBe(true);
    });
  });
});
