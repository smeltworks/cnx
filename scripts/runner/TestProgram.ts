import { join, relative } from "node:path";

import type TTestMode from "../types/TTestMode";
import SourceModule from "../utils/SourceModule";
import TestList from "./TestList";
import type ITest from "./types/ITest";

const REPORT = join(SourceModule.rootDir, "scripts/runner/report.h");

/**
 * Writes the global mains. cnx keeps the folders below its entry's, so they
 * are in `tests/`.
 */
class TestProgram {
  /** The one that runs every test */
  static readonly MAIN = join(TestList.FOLDER, "all-tests.cnx");

  /** The one that includes the error tests of a language */
  static errorsMain(mode: TTestMode): string {
    return join(TestList.FOLDER, `all-errors-${mode}.cnx`);
  }

  /** It includes every test, calls its `run`, and reports what that returned. */
  static running(tests: readonly ITest[]): string {
    return TestProgram.of(
      [REPORT, ...tests.map((test) => test.path)],
      tests.map((test) => `    report(${test.scope}.run());`),
    );
  }

  /** It only includes them: cnx refuses them before anything could run. */
  static including(tests: readonly ITest[]): string {
    return TestProgram.of(
      tests.map((test) => test.path),
      [],
    );
  }

  private static of(files: readonly string[], calls: readonly string[]) {
    return [
      ...files.map(
        (file) =>
          `#include "${relative(TestList.FOLDER, file).replaceAll("\\", "/")}"`,
      ),
      "",
      "i32 main() {",
      ...calls,
      "    return 0;",
      "}",
      "",
    ].join("\n");
  }
}

export default TestProgram;
