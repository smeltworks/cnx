import { join, relative } from "node:path";

import TargetMatrix from "../TargetMatrix";
import type TTestMode from "../types/TTestMode";
import SourceModule from "../utils/SourceModule";
import TestList from "./TestList";
import type IProgram from "./types/IProgram";
import type ITest from "./types/ITest";

const MODES: readonly TTestMode[] = ["c", "cpp"];
const MATRIX = [TargetMatrix.HOST, ...TargetMatrix.CROSS];
const REPORT = join(SourceModule.rootDir, "scripts/runner/report.h");

/**
 * Says which tests are one program. For each target and language there are
 * two: the tests that must pass, and the ones that cnx must refuse. A test
 * that is alone is a program by itself.
 */
class Programs {
  static readonly OUTPUT = join(SourceModule.rootDir, ".cnx", "tests");

  static of(tests: readonly ITest[]): IProgram[] {
    const targets = new Set([
      ...MATRIX,
      ...tests.flatMap((test) => test.target ?? []),
    ]);
    return [...targets].flatMap((target) =>
      MODES.flatMap((mode) => {
        const here = tests.filter((test) => Programs.isFor(test, target, mode));
        const together = here.filter(
          (test) => !test.isAlone && !Programs.mustFail(test, target, mode),
        );
        return [
          ...Programs.shared(
            "tests",
            target,
            mode,
            together.filter((test) => !test.isError),
          ),
          ...Programs.shared(
            "errors",
            target,
            mode,
            together.filter((test) => test.isError),
          ),
          ...here
            .filter((test) => !together.includes(test))
            .map((test) => Programs.single(test, target, mode)),
        ];
      }),
    );
  }

  /** Whether a program is one test and not a generated main. */
  static isSingle(program: IProgram): boolean {
    return program.entry === program.tests[0].path;
  }

  /**
   * The global main. It includes every test, calls the `run` function of each
   * that has one, and reports what that returned.
   */
  static mainOf(program: IProgram): string {
    const executed = program.tests.filter((test) => test.isExecuted);
    const files = program.tests.map((test) => test.path);
    if (executed.length > 0) files.unshift(REPORT);
    return [
      ...files.map(
        (file) =>
          `#include "${relative(TestList.FOLDER, file).replaceAll("\\", "/")}"`,
      ),
      "",
      "i32 main() {",
      ...executed.map((test) => `    report(${test.run}());`),
      "    return 0;",
      "}",
      "",
    ].join("\n");
  }

  /** Whether an open issue says that it fails there */
  static mustFail(test: ITest, target: string, mode: TTestMode): boolean {
    return test.xfails.some(
      (xfail) => xfail.target === target && (xfail.mode ?? mode) === mode,
    );
  }

  /** A test for both languages is an error in both, and is checked in C. */
  private static isFor(test: ITest, target: string, mode: TTestMode): boolean {
    const isMode = test.isError
      ? test.modes[0] === mode
      : test.modes.includes(mode);
    if (!isMode) return false;
    if (!test.isGivenTarget) return target === (test.target ?? MATRIX[0]);
    return test.target === null
      ? MATRIX.includes(target)
      : test.target === target;
  }

  /** cnx keeps the folders below its entry's, so the main is in `tests/`. */
  private static shared(
    kind: string,
    target: string,
    mode: TTestMode,
    tests: readonly ITest[],
  ): IProgram[] {
    if (tests.length === 0) return [];
    const name = `all-${kind}-${target}-${mode}`;
    const entry = join(TestList.FOLDER, `${name}.cnx`);
    const folder = join(Programs.OUTPUT, name);
    return [{ name, entry, mode, target, tests, folder }];
  }

  private static single(
    test: ITest,
    target: string,
    mode: TTestMode,
  ): IProgram {
    const path = TestList.nameOf(test.path).replace(/\.test\.cnx$/, "");
    const name = `${path.replaceAll("/", ".")}-${target}-${mode}`;
    const folder = join(Programs.OUTPUT, name);
    return { name, entry: test.path, mode, target, tests: [test], folder };
  }
}

export default Programs;
