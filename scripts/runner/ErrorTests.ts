import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, relative } from "node:path";

import TargetMatrix from "../TargetMatrix";
import type ICliDiagnostic from "../types/ICliDiagnostic";
import CliDiagnostics from "../utils/CliDiagnostics";
import type ProcessPool from "../utils/ProcessPool";
import SourceModule from "../utils/SourceModule";
import CnxLaunch from "./CnxLaunch";
import TestList from "./TestList";
import type IErrorLaunch from "./types/IErrorLaunch";
import type ITest from "./types/ITest";
import type ITestProblem from "./types/ITestProblem";

const ROOT = SourceModule.rootDir;

/** How many of the tests that printed nothing are named */
const NAMED = 10;

/**
 * Checks the errors that cnx prints for many tests in one launch. Each error
 * names its file, so each test gets its own, and they must equal its
 * `.expected.error`.
 */
class ErrorTests {
  static async problems(
    launch: IErrorLaunch,
    pool: ProcessPool,
    isUpdate: boolean,
  ): Promise<ITestProblem[]> {
    const failure = await CnxLaunch.run(launch, pool);
    const printed = CliDiagnostics.of(failure?.stderr ?? "");
    const problems = ErrorTests.judge(launch, printed);
    if (failure !== null && failure.status !== 1) {
      const message = `cnx did not end as it does on an error: ${failure.message}`;
      return [{ path: null, message }, ...problems];
    }
    if (isUpdate && launch.target === TargetMatrix.HOST) {
      return ErrorTests.update(launch, printed);
    }
    return problems;
  }

  /**
   * An error that no test expects comes first: it may have stopped cnx before
   * it reached the tests that then print nothing.
   */
  static judge(
    launch: IErrorLaunch,
    printed: readonly ICliDiagnostic[],
  ): ITestProblem[] {
    const changed = launch.tests.flatMap((test) => {
      const actual = ErrorTests.errorsOf(launch, test, printed);
      const expected = ErrorTests.expectedOf(test);
      if (actual === "" || actual === expected) return [];
      const message = ErrorTests.difference(test, expected, actual);
      return [{ path: test.path, message }];
    });
    return [
      ...ErrorTests.strays(launch, printed),
      ...changed,
      ...ErrorTests.silent(launch, printed),
    ];
  }

  /**
   * Writes what the tests print. When a test prints nothing, or an error is of
   * no test, nothing is written: one such error can silence all the others,
   * and what they assert would be lost.
   */
  private static update(
    launch: IErrorLaunch,
    printed: readonly ICliDiagnostic[],
  ): ITestProblem[] {
    const isUnsafe =
      ErrorTests.strays(launch, printed).length > 0 ||
      ErrorTests.silent(launch, printed).length > 0;
    if (isUnsafe) {
      const message = "no .expected.error was updated, because:";
      return [{ path: null, message }, ...ErrorTests.judge(launch, printed)];
    }
    for (const test of launch.tests) {
      writeFileSync(
        TestList.expected(test, "error"),
        ErrorTests.errorsOf(launch, test, printed),
      );
    }
    return [];
  }

  /** The errors in a file that is no test, such as one that a test includes. */
  private static strays(
    launch: IErrorLaunch,
    printed: readonly ICliDiagnostic[],
  ): ITestProblem[] {
    return printed
      .filter(
        (one) =>
          !launch.tests.some((test) => ErrorTests.isOf(launch, test, one)),
      )
      .map((one) => ({
        path: null,
        message:
          "an error is in no test. If a test expects it, that test belongs in alone.txt:\n" +
          CliDiagnostics.render(one, launch.entry, ROOT),
      }));
  }

  private static silent(
    launch: IErrorLaunch,
    printed: readonly ICliDiagnostic[],
  ): ITestProblem[] {
    const tests = launch.tests.filter(
      (test) => ErrorTests.errorsOf(launch, test, printed) === "",
    );
    if (tests.length === 0) return [];
    if (tests.length === 1) {
      return [{ path: tests[0].path, message: "printed no error" }];
    }
    const names = tests
      .slice(0, NAMED)
      .map((test) => `\n  ${relative(ROOT, test.path)}`);
    if (tests.length > NAMED) names.push("\n  ...");
    return [
      {
        path: null,
        message: `${tests.length} tests printed no error:${names.join("")}`,
      },
    ];
  }

  /** What cnx printed for a test, as its `.expected.error` has it. */
  private static errorsOf(
    launch: IErrorLaunch,
    test: ITest,
    printed: readonly ICliDiagnostic[],
  ): string {
    return printed
      .filter((one) => ErrorTests.isOf(launch, test, one))
      .map((one) => `${CliDiagnostics.render(one, test.path, ROOT)}\n`)
      .join("");
  }

  /** All that a test prints in a launch of its own is its own. */
  private static isOf(
    launch: IErrorLaunch,
    test: ITest,
    diagnostic: ICliDiagnostic,
  ): boolean {
    return (
      launch.entry === test.path ||
      diagnostic.file === relative(ROOT, test.path)
    );
  }

  private static expectedOf(test: ITest): string | null {
    const file = TestList.expected(test, "error");
    return existsSync(file) ? readFileSync(file, "utf-8") : null;
  }

  private static difference(
    test: ITest,
    expected: string | null,
    actual: string,
  ): string {
    const name = basename(TestList.expected(test, "error"));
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
