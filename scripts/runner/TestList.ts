import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import ProgramTarget from "../ProgramTarget";
import type TargetMatrix from "../TargetMatrix";
import TargetXfails from "../TargetXfails";
import TestMarkers from "../TestMarkers";
import type TestPlace from "./TestPlace";
import type ITest from "./types/ITest";
import type ITestProblem from "./types/ITestProblem";

const RUN = /^u32 (run\w+)\(\) \{$/m;
const MAIN = /^\w+ main\(/m;
const GENERATED = ["c", "h", "cpp", "hpp"];

/** Finds the tests, and says which ones do not declare themselves correctly. */
class TestList {
  private readonly alone: ReadonlySet<string>;
  /** What is wrong with the list of the tests that are alone */
  readonly problems: readonly ITestProblem[];

  constructor(
    private readonly place: TestPlace,
    private readonly matrix: TargetMatrix,
  ) {
    this.alone = new Set(TestList.pathsIn(place));
    const list = place.nameOf(place.aloneList);
    this.problems = [...this.alone]
      .filter((path) => !existsSync(path))
      .map((path) => ({
        path: null,
        message: `${list} names ${place.nameOf(path)}, and there is no such file`,
      }));
  }

  /** The tests below a folder, or the one test that `path` is. */
  at(path: string): ITest[] {
    return TestList.filesAt(path)
      .filter((file) => file.endsWith(".test.cnx"))
      .map((file) => this.testOf(file));
  }

  /** The files below a folder, or the files of the one test that `path` is. */
  static filesAt(path: string): string[] {
    if (!existsSync(path)) return [];
    if (statSync(path).isDirectory()) {
      return readdirSync(path, { recursive: true })
        .map((name) => join(path, String(name)))
        .sort();
    }
    return [
      path,
      ...GENERATED.map((kind) => TestList.expected(path, kind)),
    ].filter((file) => existsSync(file));
  }

  private testOf(path: string): ITest {
    const source = readFileSync(path, "utf-8");
    const xfails = TargetXfails.of(source, this.matrix);
    const given = ProgramTarget.givenTo(source);
    return {
      path,
      markerProblem: typeof xfails === "string" ? xfails : null,
      modes: TestMarkers.modesOf(source),
      target: this.targetOf(path, given),
      isGivenTarget: given !== undefined,
      isError: TestMarkers.has("test-error", source),
      isExecuted: TestMarkers.has("test-execution", source),
      isCompiled: !TestMarkers.has("test-transpile-only", source),
      isAlone: this.alone.has(path),
      run: RUN.exec(source)?.[1] ?? null,
      links: [...source.matchAll(TestMarkers.globalSpellingOf("test-link"))]
        .flatMap((match) => match[1].split(/\s+/))
        .filter((file) => file !== "")
        .map((file) => join(dirname(path), file)),
      xfails: typeof xfails === "string" ? [] : xfails,
    };
  }

  /** What cnx says: a program that it refuses for its target names none. */
  private targetOf(path: string, given: string | undefined): string | null {
    const target = ProgramTarget.of(
      path,
      given,
      this.matrix.catalog,
      this.place.sharedInclude,
    );
    return typeof target === "string" || target.source === "option"
      ? null
      : target.name;
  }

  /** What a test declares and the files beside it have to agree. */
  static problemOf(test: ITest): ITestProblem[] {
    const say = (message: string) => [{ path: test.path, message }];
    if (test.markerProblem !== null) return say(test.markerProblem);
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
    // In a program with other tests every generated file is compiled
    if (!test.isCompiled && !test.isAlone) {
      return say("is `// test-transpile-only`, but is not in alone.txt");
    }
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

  /** The tests that `alone.txt` lists. `#` starts a comment. */
  private static pathsIn(place: TestPlace): string[] {
    return readFileSync(place.aloneList, "utf-8")
      .split("\n")
      .map((line) => line.replace(/#.*/, "").trim())
      .filter((line) => line !== "")
      .map((line) => join(place.root, line));
  }
}

export default TestList;
