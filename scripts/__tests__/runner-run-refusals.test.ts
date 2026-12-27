/**
 * Whole runs of the test runner on a place of tests that cnx must refuse:
 * what it prints for each is held to the test's `.expected.error`, and
 * `--update` does not rewrite the evidence of an error that was lost.
 *
 * The runs are the real ones: cnx starts, once for each target.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type ITestRunEnd from "./ITestRunEnd";
import TempPlace from "./TempPlace";
import TestSources from "./TestSources";

// A test that cnx must refuse is checked in its first language only
const CELLS = "[host c, cortex-m7 c, atmega328p c]";
const STALE = "4:4 error[E0000]: an error of an older cnx\n";
const ONCE = "3:4 error[E0900]: what cnx said once\n";

describe("a run of tests that cnx must refuse", () => {
  let temp: TempPlace;
  let first: ITestRunEnd;
  let end: ITestRunEnd;
  let kept: ITestRunEnd;
  let keptFiles: string[];
  let keptTexts: string[];
  let rewritten: ITestRunEnd;
  let after: ITestRunEnd;

  /** What cnx prints for the function of `TestSources.refused(name)`. */
  function saidOf(name: string): string {
    return temp
      .read("tests/refused/write.expected.error")
      .replaceAll("Write", name);
  }

  /** The lines about one test, each without `FAIL` and the test's name. */
  function failuresOf(run: ITestRunEnd, name: string): string[] {
    const start = `FAIL  ${name} `;
    return run.log
      .filter((line) => line.startsWith(start))
      .map((line) => line.slice(start.length));
  }

  beforeAll(async () => {
    temp = new TempPlace({
      "tests/refused/write.test.cnx": TestSources.refused("Write"),
      "tests/refused/other.test.cnx": TestSources.refused("Other"),
      "tests/refused/second.test.cnx": TestSources.refused("Second"),
      "tests/passes/fine.test.cnx": TestSources.executed("Fine"),
    });
    first = await temp.update();

    temp.write({
      "tests/refused/other.expected.error": STALE,
      // cnx has nothing against it
      "tests/refused/silent.test.cnx": `// test-error\n${TestSources.compiled("Silent")}`,
      "tests/refused/silent.expected.error": ONCE,
      // The error of the file that it includes is in no test
      "tests/refused/helper.cnx": TestSources.wrongWrite("Helper"),
      "tests/refused/includes.test.cnx": [
        "// test-error",
        '#include "helper.cnx"',
        TestSources.wrongWrite("Includes"),
      ].join("\n"),
    });
    temp.delete("tests/refused/second.expected.error");
    end = await temp.run();

    temp.delete("tests/refused/helper.cnx", "tests/refused/includes.test.cnx");
    kept = await temp.update();
    keptFiles = temp.filesBelow("tests/refused");
    keptTexts = ["silent", "other"].map((name) =>
      temp.read(`tests/refused/${name}.expected.error`),
    );

    temp.delete(
      "tests/refused/silent.test.cnx",
      "tests/refused/silent.expected.error",
    );
    rewritten = await temp.update();
    after = await temp.run();
  });

  afterAll(() => {
    temp.remove();
  });

  it("passes the tests whose errors are what their `.expected.error` says, and writes that file with `--update`", () => {
    expect(first).toEqual({
      code: 0,
      errors: [],
      log: [expect.stringMatching(/^4 tests passed in [\d.]+ s$/)],
    });
    expect(saidOf("Write")).toContain("heldWrite");
    expect(failuresOf(end, "tests/refused/write.test.cnx")).toEqual([]);
  });

  it("launches cnx for them once for each target, in one language, and compiles nothing", () => {
    expect(
      temp.namesIn(".cnx/tests").filter((name) => name.includes("errors")),
    ).toEqual([
      "all-errors-atmega328p-c",
      "all-errors-cortex-m7-c",
      "all-errors-host-c",
    ]);
  });

  it("exits with 1 and counts the problems", () => {
    expect(end.code).toBe(1);
    expect(end.log.at(-1)).toMatch(/^5 problems in 6 tests, [\d.]+ s$/);
  });

  it("fails an error test for which cnx prints no error", () => {
    expect(failuresOf(end, "tests/refused/silent.test.cnx")).toEqual([
      `${CELLS} printed no error`,
    ]);
  });

  it("fails an error test for which cnx prints other errors than its `.expected.error` says", () => {
    const said = saidOf("Other")
      .trimEnd()
      .split("\n")
      .map((line) => `+ ${line}`);
    expect(failuresOf(end, "tests/refused/other.test.cnx")).toEqual([
      [
        `${CELLS} the errors are not what other.expected.error says:`,
        `- ${STALE.trimEnd()}`,
        ...said,
      ].join("\n"),
    ]);
  });

  it("fails an error test that has no `.expected.error`, and prints what cnx said", () => {
    expect(failuresOf(end, "tests/refused/second.test.cnx")).toEqual([
      `${CELLS} there is no second.expected.error. cnx printed:\n${saidOf("Second").trimEnd()}`,
    ]);
  });

  it("fails an error that is in no test, and names the file that it is in", () => {
    const failures = failuresOf(end, "all tests");
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatch(
      /^\[host c, cortex-m7 c, atmega328p c\] an error is in no test\. If a test expects it, that test belongs in alone\.txt:\ntests\/refused\/helper\.cnx:3:4 error/,
    );
    expect(failures[0]).toContain("heldHelper");
  });

  describe("with `--update`", () => {
    it("fails, and rewrites no `.expected.error`, while cnx prints no error for a test", () => {
      expect(kept.code).toBe(1);
      expect(failuresOf(kept, "all tests")).toEqual([
        `${CELLS} no .expected.error was updated, because:`,
      ]);
      expect(failuresOf(kept, "tests/refused/silent.test.cnx")).toEqual([
        `${CELLS} printed no error`,
      ]);
    });

    it("keeps the `.expected.error` of the test for which cnx prints no error", () => {
      expect(keptFiles).toEqual([
        "tests/refused/other.expected.error",
        "tests/refused/other.test.cnx",
        "tests/refused/second.test.cnx",
        "tests/refused/silent.expected.error",
        "tests/refused/silent.test.cnx",
        "tests/refused/write.expected.error",
        "tests/refused/write.test.cnx",
      ]);
      expect(keptTexts).toEqual([ONCE, STALE]);
    });

    it("rewrites an `.expected.error` that is out of date, and writes one that is missing", () => {
      expect(rewritten).toEqual({
        code: 0,
        errors: [],
        log: [expect.stringMatching(/^4 tests passed in [\d.]+ s$/)],
      });
      expect(temp.read("tests/refused/other.expected.error")).toBe(
        saidOf("Other"),
      );
      expect(temp.read("tests/refused/second.expected.error")).toBe(
        saidOf("Second"),
      );
      expect(after.code).toBe(0);
    });
  });
});
