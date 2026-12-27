/**
 * Unit tests for ErrorTests.judge: the errors that cnx printed for a program
 * of tests that it must refuse, held to each test's `.expected.error`.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import ErrorTests from "../runner/ErrorTests";
import Programs from "../runner/Programs";
import type IProgram from "../runner/types/IProgram";
import type ITest from "../runner/types/ITest";
import type ICliDiagnostic from "../types/ICliDiagnostic";
import RunnerTests from "./RunnerTests";
import TempPlace from "./TempPlace";

describe("ErrorTests.judge", () => {
  let temp: TempPlace;

  /** An error test of the place, with the `.expected.error` it is given. */
  function refused(
    name: string,
    expected: string | null,
    changes: Partial<ITest> = {},
  ): ITest {
    if (expected !== null) {
      temp.write({ [`tests/refused/${name}.expected.error`]: expected });
    }
    return RunnerTests.test(
      `tests/refused/${name}`,
      { isError: true, ...changes },
      temp.place,
    );
  }

  /** The host's program of the tests. */
  function program(tests: readonly ITest[]): IProgram {
    return Programs.of(temp.place, tests)[0];
  }

  /** An error that cnx printed in a file of the place. */
  function printedIn(
    name: string,
    line: number,
    message: string,
  ): ICliDiagnostic {
    return { file: `tests/${name}`, line, column: 4, message };
  }

  beforeEach(() => {
    temp = new TempPlace({});
  });

  afterEach(() => {
    temp.remove();
  });

  it("passes tests that each printed what their .expected.error says", () => {
    const one = refused("one", "3:4 first\n       help: it\n7:4 second\n");
    const two = refused("two", "1:4 other\n");
    expect(
      ErrorTests.judge(temp.place, program([one, two]), [
        printedIn("refused/one.test.cnx", 3, "first\n       help: it"),
        printedIn("refused/two.test.cnx", 1, "other"),
        printedIn("refused/one.test.cnx", 7, "second"),
      ]),
    ).toEqual([]);
  });

  it("names the one test for which cnx printed no error", () => {
    const one = refused("one", "3:4 first\n");
    const two = refused("two", "1:4 other\n");
    expect(
      ErrorTests.judge(temp.place, program([one, two]), [
        printedIn("refused/one.test.cnx", 3, "first"),
      ]),
    ).toEqual([{ path: two.path, message: "printed no error" }]);
  });

  it("names the first ten of many tests for which cnx printed no error", () => {
    const names = Array.from(
      { length: 12 },
      (_, index) => `test-${index + 10}`,
    );
    const tests = names.map((name) => refused(name, "1:4 expected\n"));
    expect(ErrorTests.judge(temp.place, program(tests), [])).toEqual([
      {
        path: null,
        message: [
          "12 tests printed no error:",
          ...names
            .slice(0, 10)
            .map((name) => `  tests/refused/${name}.test.cnx`),
          "  ...",
        ].join("\n"),
      },
    ]);
  });

  it("names every one of a few tests for which cnx printed no error", () => {
    const tests = ["one", "two"].map((name) => refused(name, "1:4 expected\n"));
    expect(ErrorTests.judge(temp.place, program(tests), [])).toEqual([
      {
        path: null,
        message:
          "2 tests printed no error:\n  tests/refused/one.test.cnx\n  tests/refused/two.test.cnx",
      },
    ]);
  });

  it("shows the lines that differ when a test printed other errors", () => {
    const one = refused("one", "3:4 first\n9:4 gone\n");
    expect(
      ErrorTests.judge(temp.place, program([one]), [
        printedIn("refused/one.test.cnx", 3, "first"),
        printedIn("refused/one.test.cnx", 5, "new"),
      ]),
    ).toEqual([
      {
        path: one.path,
        message:
          "the errors are not what one.expected.error says:\n- 9:4 gone\n+ 5:4 new",
      },
    ]);
  });

  it.each([
    ["another order", [7, 3]],
    ["one twice", [3, 7, 7]],
  ])("fails a test that printed the expected errors in %s", (_what, lines) => {
    const one = refused("one", "3:4 same\n7:4 same\n");
    expect(
      ErrorTests.judge(
        temp.place,
        program([one]),
        lines.map((line) => printedIn("refused/one.test.cnx", line, "same")),
      ),
    ).toEqual([
      {
        path: one.path,
        message:
          "the order or the number of the errors is not what one.expected.error says",
      },
    ]);
  });

  it("shows what a test with no .expected.error printed", () => {
    const one = refused("one", null);
    expect(
      ErrorTests.judge(temp.place, program([one]), [
        printedIn("refused/one.test.cnx", 3, "first"),
      ]),
    ).toEqual([
      {
        path: one.path,
        message: "there is no one.expected.error. cnx printed:\n3:4 first",
      },
    ]);
  });

  it("puts an error that is in no test first, with the file that it is in", () => {
    const one = refused("one", "3:4 other\n");
    const two = refused("two", "1:4 mine\n");
    expect(
      ErrorTests.judge(temp.place, program([one, two]), [
        printedIn("refused/two.test.cnx", 1, "mine"),
        printedIn("helper/broken.cnx", 2, "of a helper"),
      ]),
    ).toEqual([
      {
        path: null,
        message:
          "an error is in no test. If a test expects it, that test belongs in alone.txt:\ntests/helper/broken.cnx:2:4 of a helper",
      },
      { path: one.path, message: "printed no error" },
    ]);
  });

  it("takes every error of a program of one test for that test's, and names the file of each that is elsewhere", () => {
    const alone = refused(
      "alone",
      "tests/helper/broken.cnx:2:4 of a helper\n5:4 mine\n",
      { isAlone: true },
    );
    expect(
      ErrorTests.judge(temp.place, program([alone]), [
        printedIn("helper/broken.cnx", 2, "of a helper"),
        printedIn("refused/alone.test.cnx", 5, "mine"),
      ]),
    ).toEqual([]);
  });
});
