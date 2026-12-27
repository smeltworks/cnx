import { existsSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import DistBundle from "../DistBundle";
import TargetMatrix from "../TargetMatrix";
import TargetPreflight from "../TargetPreflight";
import type IToolOptions from "../types/IToolOptions";
import CompilerEnvironment from "../utils/CompilerEnvironment";
import JobLimit from "../utils/JobLimit";
import ProcessPool from "../utils/ProcessPool";
import SourceModule from "../utils/SourceModule";
import TranspilerEnvironment from "../utils/TranspilerEnvironment";
import ErrorTests from "./ErrorTests";
import Findings from "./Findings";
import Programs from "./Programs";
import TestBuilder from "./TestBuilder";
import TestList from "./TestList";
import type TestPlace from "./TestPlace";
import type IProgram from "./types/IProgram";
import type ITest from "./types/ITest";
import type ITestOutput from "./types/ITestOutput";
import type ITestProblem from "./types/ITestProblem";
import type ITestRunArguments from "./types/ITestRunArguments";
import WrittenFiles from "./WrittenFiles";

const OUTPUT_KIND = /\.expected\.(?:c|h|cpp|hpp)$/;
const OPTIONS = ["--update", "--transpile-only"];

/** One run of the tests of a place: what `npm test` does. */
class TestRun {
  /**
   * @param args - the options, and the folders or tests to run. A path that
   *   is not absolute is one from the working folder of this process.
   * @returns the exit code: 0 when every test passed
   */
  static async run(
    place: TestPlace,
    args: readonly string[],
    output: ITestOutput,
  ): Promise<number> {
    const started = Date.now();
    const asked = TestRun.argumentsOf(place, args);
    if (asked.unknown.length > 0) {
      output.error(`Unknown option: ${asked.unknown.join(", ")}`);
      return 1;
    }
    const matrix = new TargetMatrix(NodeFileSystem.instance);
    // A compiler that is missing stops the run here, once, and fails no test
    const missing = asked.isTranspileOnly
      ? null
      : TargetPreflight.problem(matrix);
    if (missing !== null) {
      output.error(`Error: ${missing}`);
      return 1;
    }
    const list = new TestList(place, matrix);
    const tests = asked.paths.flatMap((path) => list.at(path));
    if (tests.length === 0) {
      output.error("No test there");
      return 1;
    }
    const findings = new Findings(place);
    findings.add("source", [
      ...list.problems,
      ...tests.flatMap((test) => TestList.problemOf(test)),
    ]);
    // The global main cannot call a test that has no run function
    if (findings.print(output.log) > 0) return 1;

    await TestRun.build(place, asked, matrix, tests, findings);
    const count = findings.print(output.log);
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    output.log(
      count === 0
        ? `${tests.length} tests passed in ${seconds} s`
        : `${count} problems in ${tests.length} tests, ${seconds} s`,
    );
    return count === 0 ? 0 : 1;
  }

  private static argumentsOf(
    place: TestPlace,
    args: readonly string[],
  ): ITestRunArguments {
    const given = args.filter((arg) => !arg.startsWith("--"));
    return {
      isUpdate: args.includes("--update"),
      isTranspileOnly: args.includes("--transpile-only"),
      paths:
        given.length > 0 ? given.map((path) => resolve(path)) : [place.folder],
      unknown: args.filter(
        (arg) => arg.startsWith("--") && !OPTIONS.includes(arg),
      ),
    };
  }

  /**
   * Where and how every program of a run starts. cnx names a file in an error
   * as it is seen from its working folder, and looks for libraries and
   * compilers in the home folder. A compiler says the same on every machine:
   * a test quotes it (`// test-target-xfail`).
   */
  private static launchOf(place: TestPlace): IToolOptions {
    return {
      cwd: place.root,
      env: {
        ...CompilerEnvironment.variables(TranspilerEnvironment.variables()),
        // A kept result could be of a header that has changed (`CompileCheck`)
        CCACHE_DISABLE: "1",
      },
    };
  }

  /** Builds every program of the tests, and adds what is wrong with them. */
  private static async build(
    place: TestPlace,
    asked: ITestRunArguments,
    matrix: TargetMatrix,
    tests: readonly ITest[],
    findings: Findings,
  ): Promise<void> {
    const programs = Programs.of(place, tests);
    rmSync(place.output, { recursive: true, force: true });
    for (const program of programs) {
      if (Programs.isSingle(program)) continue;
      writeFileSync(program.entry, Programs.entryOf(place, program));
    }

    // Without a bundle a launch runs the sources through tsx, far slower
    DistBundle.ensure(SourceModule.rootDir);
    const pool = new ProcessPool(
      JobLimit.of(process.env.CNX_JOBS),
      TestRun.launchOf(place),
    );
    const builder = new TestBuilder(
      place,
      matrix,
      pool,
      asked.isUpdate,
      asked.isTranspileOnly,
    );
    const run = async (some: readonly IProgram[]): Promise<void> => {
      // The programs of many tests start first. The run ends when its slowest
      // program does, so a long one that starts late is time added
      const longestFirst = [...some].sort(
        (one, other) => other.tests.length - one.tests.length,
      );
      const results = await Promise.all(
        longestFirst.map((program) =>
          program.tests[0].isError
            ? ErrorTests.problems(place, program, pool, asked.isUpdate)
            : builder.problems(program),
        ),
      );
      const problemsOf = new Map(
        longestFirst.map((program, index) => [program, results[index]]),
      );
      // Reported in the order of the targets, whatever started first
      for (const program of some) {
        const where = `${program.target} ${program.mode}`;
        findings.add(where, problemsOf.get(program) ?? []);
      }
    };
    const isHost = (program: IProgram) => program.target === TargetMatrix.HOST;
    // An update writes what the host says, and then holds the others to it
    await run(asked.isUpdate ? programs.filter(isHost) : programs);
    if (asked.isUpdate) {
      await run(programs.filter((program) => !isHost(program)));
    }
    const isEveryTest = asked.paths.includes(place.folder);
    // The checks that read the list are checks of every test. After a run of
    // some there is no list, and they say so
    if (isEveryTest) WrittenFiles.record(place, programs);
    findings.add("host", TestRun.parityProblems(builder));
    // A program that cnx refused was compared with nothing, and says so once
    if (builder.refused.size > 0) return;
    findings.add(
      "source",
      TestRun.unreadProblems(asked.paths, isEveryTest, builder),
    );
  }

  /** A test prints the same in C and in C++. */
  private static parityProblems(builder: TestBuilder): ITestProblem[] {
    const printed = new Map<string, string>();
    return [...builder.printed.values()].flatMap((outputs) =>
      [...outputs].flatMap(([path, output]) => {
        const other = printed.get(path);
        printed.set(path, output);
        return other === undefined || other === output
          ? []
          : [{ path, message: "prints one thing in C and another in C++" }];
      }),
    );
  }

  /**
   * An `.expected` file that no program was compared with asserts nothing.
   *
   * A test of another folder can include a file that is not a test. So the
   * `.expected` files of such a file are asked about only when every test ran.
   */
  private static unreadProblems(
    paths: readonly string[],
    isEveryTest: boolean,
    builder: TestBuilder,
  ): ITestProblem[] {
    return paths
      .flatMap((path) => TestList.filesAt(path))
      .filter((file) => OUTPUT_KIND.test(file))
      .filter(
        (file) =>
          !builder.compared.has(file) &&
          (isEveryTest || existsSync(file.replace(OUTPUT_KIND, ".test.cnx"))),
      )
      .map((path) => ({ path, message: "no program is compared with it" }));
  }
}

export default TestRun;
