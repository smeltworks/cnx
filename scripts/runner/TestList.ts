import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

import TestMarkers from "../TestMarkers";
import SourceModule from "../utils/SourceModule";
import type ITest from "./types/ITest";
import type ITestProblem from "./types/ITestProblem";

/** `run` is the scope's first member, as Prettier lays it out */
const RUN = /^scope (\w+) \{\n(?: {4}public)? {4}u32 run\(\) \{$/m;

const GENERATED = ["c", "h", "cpp", "hpp"];

/** Finds the tests, and says which ones do not declare themselves correctly. */
class TestList {
  static readonly FOLDER = join(SourceModule.rootDir, "tests");
  private static readonly RUNNER = join(SourceModule.rootDir, "scripts/runner");

  static below(folder: string): ITest[] {
    return readdirSync(folder, { recursive: true })
      .map(String)
      .filter((name) => name.endsWith(".test.cnx"))
      .sort()
      .map((name) => TestList.testOf(join(folder, name)));
  }

  static testOf(path: string): ITest {
    const source = readFileSync(path, "utf-8");
    return {
      path,
      modes: TestMarkers.modesOf(source),
      isError: TestMarkers.has("test-error", source),
      scope: RUN.exec(source)?.[1] ?? null,
    };
  }

  /** The folders whose tests are written for this runner. */
  static convertedFolders(): string[] {
    return TestList.linesOf("converted-folders.txt");
  }

  /** The error tests that hide the errors of others, or that others hide. */
  static alone(): ReadonlySet<string> {
    const paths = TestList.linesOf("alone.txt");
    const wrong = paths.find(
      (path) => !existsSync(path) || !TestList.testOf(path).isError,
    );
    if (wrong !== undefined) {
      throw new Error(`alone.txt names ${wrong}, which is no error test`);
    }
    return new Set(paths);
  }

  /** What a test declares and the files beside it have to agree. */
  static problemOf(test: ITest): ITestProblem[] {
    const say = (message: string) => [{ path: test.path, message }];
    if (!test.isError) {
      if (existsSync(TestList.expected(test, "error"))) {
        return say("has an .expected.error, but not `// test-error`");
      }
      return test.scope === null ? say("has no `run` function") : [];
    }
    const extra = GENERATED.map((kind) => TestList.expected(test, kind)).filter(
      (file) => existsSync(file),
    );
    return extra.length === 0
      ? []
      : say(
          `is an error test, but has ${extra.map((file) => basename(file)).join(", ")}`,
        );
  }

  /** The file that says what cnx must write, or print, for a test. */
  static expected(test: ITest, kind: string): string {
    return test.path.replace(/\.test\.cnx$/, `.expected.${kind}`);
  }

  /** The paths in one of the runner's lists. `#` starts a comment. */
  private static linesOf(list: string): string[] {
    return readFileSync(join(TestList.RUNNER, list), "utf-8")
      .split("\n")
      .map((line) => line.replace(/#.*/, "").trim())
      .filter((line) => line !== "")
      .map((line) => join(SourceModule.rootDir, line));
  }
}

export default TestList;
