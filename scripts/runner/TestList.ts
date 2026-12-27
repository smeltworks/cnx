import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";

import ProgramTarget from "../ProgramTarget";
import TargetMatrix from "../TargetMatrix";
import TargetXfails from "../TargetXfails";
import TestMarkers from "../TestMarkers";
import SourceModule from "../utils/SourceModule";
import type ITest from "./types/ITest";
import type ITestProblem from "./types/ITestProblem";

const RUN = /^u32 (run\w+)\(\) \{$/m;
const MAIN = /^\w+ main\(/m;
const GENERATED = ["c", "h", "cpp", "hpp"];

/** Finds the tests, and says which ones do not declare themselves correctly. */
class TestList {
  static readonly FOLDER = join(SourceModule.rootDir, "tests");
  private static readonly RUNNER = join(SourceModule.rootDir, "scripts/runner");

  private readonly alone: ReadonlySet<string>;

  constructor(private readonly matrix: TargetMatrix) {
    this.alone = new Set(TestList.pathsIn("alone.txt"));
    for (const path of this.alone) {
      if (existsSync(path)) continue;
      throw new Error(`alone.txt: there is no ${path}`);
    }
  }

  /** The folders whose tests are written for this runner. */
  static convertedFolders(): string[] {
    return TestList.pathsIn("converted-folders.txt");
  }

  below(folder: string): ITest[] {
    return readdirSync(folder, { recursive: true })
      .map(String)
      .filter((name) => name.endsWith(".test.cnx"))
      .sort()
      .map((name) => this.testOf(join(folder, name)));
  }

  private testOf(path: string): ITest {
    const source = readFileSync(path, "utf-8");
    const xfails = TargetXfails.of(source, this.matrix);
    if (typeof xfails === "string") throw new Error(`${path}: ${xfails}`);
    const isGivenTarget = !TestMarkers.has("test-no-target", source);
    return {
      path,
      modes: TestMarkers.modesOf(source),
      target: this.targetOf(path, isGivenTarget),
      isGivenTarget,
      isError: TestMarkers.has("test-error", source),
      isExecuted: TestMarkers.has("test-execution", source),
      isCompiled: !TestMarkers.has("test-transpile-only", source),
      isAlone: this.alone.has(path),
      run: RUN.exec(source)?.[1] ?? null,
      links: [...source.matchAll(TestMarkers.globalSpellingOf("test-link"))]
        .flatMap((match) => match[1].split(/\s+/))
        .filter((file) => file !== "")
        .map((file) => join(dirname(path), file)),
      xfails,
    };
  }

  /** What cnx says: a program that it refuses for its target names none. */
  private targetOf(path: string, isGivenTarget: boolean): string | null {
    const target = ProgramTarget.of(
      path,
      isGivenTarget ? TargetMatrix.HOST : undefined,
      this.matrix.catalog,
    );
    return typeof target === "string" || target.source === "option"
      ? null
      : target.name;
  }

  /** What a test declares and the files beside it have to agree. */
  static problemOf(test: ITest): ITestProblem[] {
    const say = (message: string) => [{ path: test.path, message }];
    if (test.isError) {
      const extra = GENERATED.map((kind) =>
        TestList.expected(test.path, kind),
      ).filter((file) => existsSync(file));
      if (extra.length === 0) return [];
      const names = extra.map((file) => basename(file)).join(", ");
      return say(`is an error test, but has ${names}`);
    }
    if (existsSync(TestList.expected(test.path, "error"))) {
      return say("has an .expected.error, but not `// test-error`");
    }
    const hasMain = MAIN.test(readFileSync(test.path, "utf-8"));
    if (test.isAlone) {
      return test.isExecuted && !hasMain
        ? say("is executed alone, so it needs a `main`")
        : [];
    }
    if (hasMain) return say("has a `main`, but is not in alone.txt");
    if (test.isExecuted === (test.run !== null)) return [];
    return say(
      test.isExecuted
        ? "is `// test-execution`, but has no `u32 run...()` function"
        : `has ${test.run}(), but is not \`// test-execution\``,
    );
  }

  /** The file that says what cnx must write, or print, for a `.cnx` file. */
  static expected(source: string, kind: string): string {
    return source.replace(/(?:\.test)?\.cnx$/, `.expected.${kind}`);
  }

  static nameOf(path: string): string {
    return relative(SourceModule.rootDir, path).replaceAll("\\", "/");
  }

  /** The paths in one of the runner's lists. `#` starts a comment. */
  private static pathsIn(list: string): string[] {
    return readFileSync(join(TestList.RUNNER, list), "utf-8")
      .split("\n")
      .map((line) => line.replace(/#.*/, "").trim())
      .filter((line) => line !== "")
      .map((line) => join(SourceModule.rootDir, line));
  }
}

export default TestList;
