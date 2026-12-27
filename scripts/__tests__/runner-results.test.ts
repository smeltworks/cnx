/**
 * Unit tests for what the runner makes of a program's output: one result for
 * each executed test, and one line for each problem.
 */
import { describe, expect, it } from "vitest";

import Findings from "../runner/Findings";
import TestBuilder from "../runner/TestBuilder";
import RunnerTests from "./RunnerTests";

const first = RunnerTests.test("tests/math/first");
const second = RunnerTests.test("tests/math/second");
const third = RunnerTests.test("tests/math/third");
const tests = [first, second, third];

/** What `report.c` prints after a test that returned `result`. */
function reported(result: number): string {
  return `\n@result ${result}\n`;
}

describe("TestBuilder.judge", () => {
  it("passes tests that all returned 0", () => {
    const output = `${reported(0)}it said\n${reported(0)}${reported(0)}`;
    expect(TestBuilder.judge(tests, output, null)).toEqual([]);
  });

  it("names the test whose run function returned another number, with the number", () => {
    const output = `${reported(0)}${reported(7)}${reported(0)}`;
    expect(TestBuilder.judge(tests, output, null)).toEqual([
      { path: second.path, message: "returned 7" },
    ]);
  });

  it("reads a result on a line of its own, whatever a test printed before it", () => {
    const output = `no newline${reported(0)}@result 9${reported(4)}${reported(0)}`;
    expect(TestBuilder.judge(tests, output, null)).toEqual([
      { path: second.path, message: "returned 4" },
    ]);
  });

  it("names the test that ended the program, and counts the tests after it", () => {
    expect(TestBuilder.judge(tests, reported(0), "was killed")).toEqual([
      {
        path: second.path,
        message: "ended the program: was killed. 1 tests after it did not run",
      },
    ]);
  });

  it("names a test that ended the program with an exit of its own", () => {
    expect(
      TestBuilder.judge(tests, `${reported(0)}${reported(2)}`, null),
    ).toEqual([
      { path: second.path, message: "returned 2" },
      {
        path: third.path,
        message: "ended the program: exited 0. 0 tests after it did not run",
      },
    ]);
  });

  it("fails a program that reported a result for each test and then failed", () => {
    const output = reported(0).repeat(3);
    expect(TestBuilder.judge(tests, output, "exited 1")).toEqual([
      {
        path: null,
        message:
          "the program reported 3 results for 3 tests, and ended: exited 1",
      },
    ]);
  });

  it("fails a program that reported more results than it has tests", () => {
    const output = reported(0).repeat(4);
    expect(TestBuilder.judge(tests, output, null)).toEqual([
      {
        path: null,
        message:
          "the program reported 4 results for 3 tests, and ended: exited 0",
      },
    ]);
  });
});

describe("Findings", () => {
  function linesOf(findings: Findings): string[] {
    const lines: string[] = [];
    findings.print((line) => lines.push(line));
    return lines;
  }

  it("writes a problem once, with every program that has it", () => {
    const findings = new Findings(RunnerTests.PLACE);
    findings.add("host c", [{ path: first.path, message: "returned 3" }]);
    findings.add("host cpp", [{ path: first.path, message: "returned 3" }]);
    findings.add("host cpp", [{ path: second.path, message: "returned 3" }]);
    expect(linesOf(findings)).toEqual([
      "FAIL  tests/math/first.test.cnx [host c, host cpp] returned 3",
      "FAIL  tests/math/second.test.cnx [host cpp] returned 3",
    ]);
  });

  it("says that a problem of no test in particular is of all tests", () => {
    const findings = new Findings(RunnerTests.PLACE);
    findings.add("host c", [{ path: null, message: "it does not link" }]);
    expect(linesOf(findings)).toEqual([
      "FAIL  all tests [host c] it does not link",
    ]);
  });

  it("counts the problems, and writes nothing when there is none", () => {
    const findings = new Findings(RunnerTests.PLACE);
    expect(findings.print(() => expect.unreachable())).toBe(0);
    findings.add("host c", [
      { path: first.path, message: "returned 3" },
      { path: first.path, message: "the .c is not what first.expected.c says" },
    ]);
    findings.add("host cpp", [{ path: first.path, message: "returned 3" }]);
    expect(findings.print(() => undefined)).toBe(2);
  });
});
