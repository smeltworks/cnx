import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, relative } from "node:path";

import type ICliDiagnostic from "../types/ICliDiagnostic";
import CliDiagnostics from "../utils/CliDiagnostics";
import type ProcessPool from "../utils/ProcessPool";
import CnxLaunch from "./CnxLaunch";
import Programs from "./Programs";
import TestList from "./TestList";
import type TestPlace from "./TestPlace";
import type IProgram from "./types/IProgram";
import type ITest from "./types/ITest";
import type ITestProblem from "./types/ITestProblem";

/** How many of the tests that printed nothing are named */
const NAMED = 10;

/**
 * Checks the errors that cnx prints for many tests in one program. Each error
 * names its file, so each test gets its own, and they must equal its
 * `.expected.error`.
 */
class ErrorTests {
  static async problems(
    place: TestPlace,
    program: IProgram,
    pool: ProcessPool,
    isUpdate: boolean,
  ): Promise<ITestProblem[]> {
    const { failure } = await CnxLaunch.run(place, program, pool);
    const printed = CliDiagnostics.of(failure?.stderr ?? "");
    const problems = ErrorTests.judge(place, program, printed);
    if (failure !== null && failure.status !== 1) {
      const message = `cnx did not end as it does on an error: ${failure.message}`;
      return [{ path: null, message }, ...problems];
    }
    return isUpdate ? ErrorTests.update(place, program, printed) : problems;
  }

  /**
   * An error that no test expects comes first: it may have stopped cnx before
   * it reached the tests that then print nothing.
   */
  static judge(
    place: TestPlace,
    program: IProgram,
    printed: readonly ICliDiagnostic[],
  ): ITestProblem[] {
    const errors = ErrorTests.byTest(place, program, printed);
    return ErrorTests.judged(place, program, errors);
  }

  private static judged(
    place: TestPlace,
    program: IProgram,
    errors: ReadonlyMap<ITest | null, readonly ICliDiagnostic[]>,
  ): ITestProblem[] {
    const changed = program.tests.flatMap((test) => {
      const actual = ErrorTests.rendered(place, test, errors.get(test) ?? []);
      const expected = ErrorTests.expectedOf(test);
      if (actual === "" || actual === expected) return [];
      const message = ErrorTests.difference(test, expected, actual);
      return [{ path: test.path, message }];
    });
    return [
      ...ErrorTests.strays(place, program, errors.get(null) ?? []),
      ...changed,
      ...ErrorTests.silent(place, program, errors),
    ];
  }

  /**
   * Writes what the tests print, each for the target that it is about. When a
   * test prints nothing, or an error is of no test, nothing is written: one such
   * error can silence all the others, and what they assert would be lost.
   */
  private static update(
    place: TestPlace,
    program: IProgram,
    printed: readonly ICliDiagnostic[],
  ): ITestProblem[] {
    const errors = ErrorTests.byTest(place, program, printed);
    const isUnsafe =
      errors.has(null) || ErrorTests.silent(place, program, errors).length > 0;
    if (isUnsafe) {
      const message = "no .expected.error was updated, because:";
      return [
        { path: null, message },
        ...ErrorTests.judged(place, program, errors),
      ];
    }
    for (const test of program.tests) {
      if (!Programs.isHomeOf(program, test)) continue;
      writeFileSync(
        TestList.expected(test.path, "error"),
        ErrorTests.rendered(place, test, errors.get(test) ?? []),
      );
    }
    return ErrorTests.judged(place, program, errors);
  }

  /**
   * What cnx printed, by the test whose file it names. All that a test prints
   * in a launch of its own is its own. The errors in a file that is no test,
   * such as one that a test includes, are under `null`.
   */
  private static byTest(
    place: TestPlace,
    program: IProgram,
    printed: readonly ICliDiagnostic[],
  ): Map<ITest | null, ICliDiagnostic[]> {
    const tests = new Map(
      program.tests.map((test) => [relative(place.root, test.path), test]),
    );
    const errors = new Map<ITest | null, ICliDiagnostic[]>();
    for (const one of printed) {
      const named = one.file === undefined ? undefined : tests.get(one.file);
      const test = Programs.isSingle(program) ? program.tests[0] : named;
      const key = test ?? null;
      const own = errors.get(key) ?? [];
      own.push(one);
      errors.set(key, own);
    }
    return errors;
  }

  private static strays(
    place: TestPlace,
    program: IProgram,
    ofNoTest: readonly ICliDiagnostic[],
  ): ITestProblem[] {
    return ofNoTest.map((one) => ({
      path: null,
      message:
        "an error is in no test. If a test expects it, that test belongs in alone.txt:\n" +
        CliDiagnostics.render(one, program.entry, place.root),
    }));
  }

  private static silent(
    place: TestPlace,
    program: IProgram,
    errors: ReadonlyMap<ITest | null, readonly ICliDiagnostic[]>,
  ): ITestProblem[] {
    const tests = program.tests.filter((test) => !errors.has(test));
    if (tests.length === 0) return [];
    if (tests.length === 1) {
      return [{ path: tests[0].path, message: "printed no error" }];
    }
    const names = tests
      .slice(0, NAMED)
      .map((test) => `\n  ${relative(place.root, test.path)}`);
    if (tests.length > NAMED) names.push("\n  ...");
    return [
      {
        path: null,
        message: `${tests.length} tests printed no error:${names.join("")}`,
      },
    ];
  }

  /** What cnx printed for a test, as its `.expected.error` has it. */
  private static rendered(
    place: TestPlace,
    test: ITest,
    errors: readonly ICliDiagnostic[],
  ): string {
    return errors
      .map((one) => `${CliDiagnostics.render(one, test.path, place.root)}\n`)
      .join("");
  }

  private static expectedOf(test: ITest): string | null {
    const file = TestList.expected(test.path, "error");
    return existsSync(file) ? readFileSync(file, "utf-8") : null;
  }

  private static difference(
    test: ITest,
    expected: string | null,
    actual: string,
  ): string {
    const name = basename(TestList.expected(test.path, "error"));
    if (expected === null) {
      return `there is no ${name}. cnx printed:\n${actual.trimEnd()}`;
    }
    const before = expected.split("\n");
    const now = actual.split("\n");
    const lines = [
      ...before
        .filter((line) => !now.includes(line))
        .map((line) => `- ${line}`),
      ...now
        .filter((line) => !before.includes(line))
        .map((line) => `+ ${line}`),
    ];
    return lines.length === 0
      ? `the order or the number of the errors is not what ${name} says`
      : `the errors are not what ${name} says:\n${lines.join("\n")}`;
  }
}

export default ErrorTests;
