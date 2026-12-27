import { dirname, join, relative } from "node:path";

import TargetMatrix from "../TargetMatrix";
import type TTestMode from "../types/TTestMode";
import type TestPlace from "./TestPlace";
import type IProgram from "./types/IProgram";
import type ITest from "./types/ITest";

const MODES: readonly TTestMode[] = ["c", "cpp"];

/**
 * Says which tests are one program. For each target and language there are
 * two: the tests that must pass, and the ones that cnx must refuse. A test
 * that is alone is a program by itself.
 */
class Programs {
  static of(place: TestPlace, tests: readonly ITest[]): IProgram[] {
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
            place,
            "tests",
            target,
            mode,
            together.filter((test) => !test.isError),
          ),
          ...Programs.shared(
            place,
            "errors",
            target,
            mode,
            together.filter((test) => test.isError),
          ),
          ...here
            .filter((test) => !together.includes(test))
            .map((test) => Programs.single(place, test, target, mode)),
        ];
      }),
    );
  }

  /**
   * Whether a program is the one that a test's files are taken from: of the
   * target that the test names, or of the host.
   */
  static isHomeOf(program: IProgram, test: ITest): boolean {
    return program.target === (test.target ?? TargetMatrix.HOST);
  }

  /** The file that cnx writes for a `.cnx` file that is below its entry. */
  static writtenFor(
    place: TestPlace,
    program: IProgram,
    source: string,
    kind: string,
  ): string {
    return place.mirrorOf(program.folder, source).replace(/\.cnx$/, `.${kind}`);
  }

  /** Whether a program is one test and not a generated main. */
  static isSingle(program: IProgram): boolean {
    return program.entry === program.tests[0].path;
  }

  /**
   * Whether the global main is generated for it. A test that is alone has a
   * `main`. Every other executed test has a run function, also the one that
   * is a program by itself because it must fail there.
   */
  static hasGlobalMain(program: IProgram): boolean {
    return !program.tests[0].isAlone;
  }

  /** What cnx is given: a file that includes every test, and nothing else. */
  static entryOf(place: TestPlace, program: IProgram): string {
    return program.tests
      .map((test) => `#include "${relative(place.folder, test.path)}"\n`)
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

  /** cnx keeps the folders below its entry's, so the entry is in `tests/`. */
  private static shared(
    place: TestPlace,
    kind: string,
    target: string,
    mode: TTestMode,
    tests: readonly ITest[],
  ): IProgram[] {
    if (tests.length === 0) return [];
    const name = `all-${kind}-${target}-${mode}`;
    const entry = join(place.folder, `${name}.cnx`);
    return [Programs.at(place, name, entry, mode, target, tests)];
  }

  private static single(
    place: TestPlace,
    test: ITest,
    target: string,
    mode: TTestMode,
  ): IProgram {
    const path = place.nameOf(test.path).replace(/\.test\.cnx$/, "");
    const name = `${path.replaceAll("/", ".")}-${target}-${mode}`;
    return Programs.at(place, name, test.path, mode, target, [test]);
  }

  private static at(
    place: TestPlace,
    name: string,
    entry: string,
    mode: TTestMode,
    target: string,
    tests: readonly ITest[],
  ): IProgram {
    const folder = join(place.output, name);
    const output = place.mirrorOf(folder, dirname(entry));
    return { name, entry, mode, target, tests, folder, output };
  }
}

export default Programs;
