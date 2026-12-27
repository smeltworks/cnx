import { join, relative } from "node:path";

import TargetMatrix from "../TargetMatrix";
import type TTestMode from "../types/TTestMode";
import SourceModule from "../utils/SourceModule";
import TestList from "./TestList";
import type IProgram from "./types/IProgram";
import type ITest from "./types/ITest";

const MODES: readonly TTestMode[] = ["c", "cpp"];

/**
 * Says which tests are one program. For each target and language there are
 * two: the tests that must pass, and the ones that cnx must refuse. A test
 * that is alone is a program by itself.
 */
class Programs {
  static readonly OUTPUT = join(SourceModule.rootDir, ".cnx", "tests");

  static of(tests: readonly ITest[]): IProgram[] {
    const targets = new Set([
      ...TargetMatrix.ALL,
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

  /** What cnx is given: a file that includes every test, and nothing else. */
  static entryOf(program: IProgram): string {
    return program.tests
      .map((test) => `#include "${relative(TestList.FOLDER, test.path)}"\n`)
      .join("")
      .replaceAll("\\", "/");
  }

  /**
   * The global main. It calls the run function of each test and reports what
   * that returned. It is not in cnx, which would include every test's C headers
   * in one file, where many of them clash.
   */
  static mainOf(program: IProgram): string {
    const runs = program.tests.flatMap((test) =>
      test.isExecuted ? `${test.run}` : [],
    );
    const linkage = program.mode === "cpp" ? 'extern "C" ' : "";
    return [
      '#include "report.h"',
      "",
      ...runs.map((run) => `${linkage}uint32_t ${run}(void);`),
      "",
      "int main(void) {",
      ...runs.map((run) => `    report(${run}());`),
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
    if (!test.isGivenTarget)
      return target === (test.target ?? TargetMatrix.HOST);
    return test.target === null
      ? TargetMatrix.ALL.includes(target)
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
