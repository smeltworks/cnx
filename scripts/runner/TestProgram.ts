import { readFileSync } from "node:fs";
import { join, relative } from "node:path";

import SourceModule from "../utils/SourceModule";
import type IRunnableTest from "./types/IRunnableTest";

/** `run` is the scope's first member, as Prettier lays it out */
const RUN = /^scope (\w+) \{\n(?: {4}public)? {4}u32 run\(\) \{$/m;

/** The one program that all tests are part of. */
class TestProgram {
  /** cnx keeps the folders below its entry's, so the entry is in this one */
  static readonly FOLDER = join(SourceModule.rootDir, "tests");
  static readonly MAIN = join(TestProgram.FOLDER, "all-tests.cnx");
  private static readonly REPORT = join(
    SourceModule.rootDir,
    "scripts/runner/report.h",
  );

  /** The test in this file, or null when it has no `run` function. */
  static testOf(path: string): IRunnableTest | null {
    const found = RUN.exec(readFileSync(path, "utf-8"));
    return found === null ? null : { path, scope: found[1] };
  }

  /**
   * The global main: it includes every test, calls its `run`, and reports what
   * that returned.
   */
  static mainOf(tests: readonly IRunnableTest[]): string {
    const include = (file: string): string =>
      `#include "${relative(TestProgram.FOLDER, file).replaceAll("\\", "/")}"`;
    return [
      include(TestProgram.REPORT),
      ...tests.map((test) => include(test.path)),
      "",
      "i32 main() {",
      ...tests.flatMap((test, index) => [
        `    u32 result${index} <- ${test.scope}.run();`,
        `    report(result${index});`,
      ]),
      "    return 0;",
      "}",
      "",
    ].join("\n");
  }
}

export default TestProgram;
