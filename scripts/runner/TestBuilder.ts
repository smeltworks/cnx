import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, relative } from "node:path";

import type IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import TargetMatrix from "../TargetMatrix";
import LANGUAGE_STANDARDS from "../utils/LANGUAGE_STANDARDS";
import type ProcessPool from "../utils/ProcessPool";
import SourceModule from "../utils/SourceModule";
import ToolProcess from "../utils/ToolProcess";
import TranspilerLaunch from "../utils/TranspilerLaunch";
import TestProgram from "./TestProgram";
import type IRunnableTest from "./types/IRunnableTest";
import type ITestBuild from "./types/ITestBuild";
import type ITestProblem from "./types/ITestProblem";

const REPORT = join(SourceModule.rootDir, "scripts/runner/report.c");
const TEST_HEADERS = join(TestProgram.FOLDER, "include");

/**
 * Builds the program of all tests for one language and one target: one launch
 * of cnx, one compile of each file that it wrote, and for the host one run.
 */
class TestBuilder {
  constructor(
    private readonly tests: readonly IRunnableTest[],
    private readonly pool: ProcessPool,
    private readonly isUpdate: boolean,
  ) {}

  async problems(build: ITestBuild): Promise<ITestProblem[]> {
    const refusal = await this.transpile(build);
    if (refusal !== null) return [refusal];
    const compared = this.tests.flatMap((test) =>
      TestBuilder.compare(test, build, this.isUpdate),
    );
    const compiled = await this.compile(build);
    if (compiled.length > 0 || build.target !== TargetMatrix.HOST) {
      return [...compared, ...compiled];
    }
    return [...compared, ...(await this.execute(build))];
  }

  private async transpile(build: ITestBuild): Promise<ITestProblem | null> {
    const failure = await this.pool.run(
      process.execPath,
      [
        TranspilerLaunch.COMMAND,
        TestProgram.MAIN,
        "--target",
        build.target,
        build.mode === "cpp" ? "--cpp" : "--no-cpp",
        "--no-cache",
        "--include",
        TEST_HEADERS,
        "-o",
        build.folder,
      ],
      ToolProcess.TIME_LIMIT,
    );
    return failure === null
      ? null
      : {
          path: null,
          message: `cnx refused the program:\n${TestBuilder.said(failure)}`,
        };
  }

  /** What is generated for a test is what is expected, on every target. */
  private static compare(
    test: IRunnableTest,
    build: ITestBuild,
    isUpdate: boolean,
  ): ITestProblem[] {
    const kinds = build.mode === "cpp" ? ["cpp", "hpp"] : ["c", "h"];
    return kinds.flatMap((kind) => {
      const written = TestBuilder.read(
        join(build.folder, relative(TestProgram.FOLDER, test.path)).replace(
          /\.cnx$/,
          `.${kind}`,
        ),
      );
      const file = test.path.replace(/\.test\.cnx$/, `.expected.${kind}`);
      if (isUpdate && written !== null && build.target === TargetMatrix.HOST) {
        writeFileSync(file, written);
      }
      if (written === TestBuilder.read(file)) return [];
      return [
        {
          path: test.path,
          message:
            written === null
              ? `cnx wrote no .${kind}, but there is a ${basename(file)}`
              : `the .${kind} is not what ${basename(file)} says`,
        },
      ];
    });
  }

  /** Every generated file, and for the host the program of them. */
  private async compile(build: ITestBuild): Promise<ITestProblem[]> {
    const units = readdirSync(build.folder, { recursive: true })
      .map(String)
      .filter((name) => name.endsWith(`.${build.mode}`))
      .map((name) => join(build.folder, name));
    const problems = await Promise.all(
      [...units, REPORT].map(async (unit) => {
        const failure = await this.pool.run(
          TestBuilder.compiler(build),
          [
            ...build.toolchain.archFlags,
            `-std=${LANGUAGE_STANDARDS[build.mode]}`,
            "-Werror",
            ...TargetMatrix.cmsisArguments(build.toolchain),
            "-I",
            build.folder,
            "-I",
            TEST_HEADERS,
            "-c",
            unit,
            "-o",
            TestBuilder.objectOf(build, unit),
          ],
          ToolProcess.TIME_LIMIT,
        );
        return failure === null
          ? []
          : [
              {
                path: TestBuilder.testBehind(build, unit),
                message: `${basename(unit)} does not compile:\n${TestBuilder.said(failure)}`,
              },
            ];
      }),
    );
    return problems.flat();
  }

  /** Link the host's program and run it once. */
  private async execute(build: ITestBuild): Promise<ITestProblem[]> {
    const program = join(build.folder, "all-tests");
    const objects = readdirSync(build.folder, { recursive: true })
      .map(String)
      .filter((name) => name.endsWith(".o"))
      .map((name) => join(build.folder, name));
    const list = join(build.folder, "objects.txt");
    writeFileSync(list, objects.map((name) => `"${name}"\n`).join(""));
    const failure = await this.pool.run(
      TestBuilder.compiler(build),
      [`@${list}`, "-o", program],
      ToolProcess.TIME_LIMIT,
    );
    if (failure !== null) {
      return [
        {
          path: null,
          message: `the program does not link:\n${TestBuilder.said(failure)}`,
        },
      ];
    }
    const run = ToolProcess.run(program, []);
    return TestBuilder.judge(this.tests, run.stdout, run.status, run.end);
  }

  /** What the program reported: one line for each test, in their order. */
  static judge(
    tests: readonly IRunnableTest[],
    output: string,
    status: number | null,
    end: string,
  ): ITestProblem[] {
    const results = output.split("\n").slice(0, -1);
    const problems: ITestProblem[] = tests
      .slice(0, results.length)
      .flatMap((test, index) =>
        results[index] === "0"
          ? []
          : [{ path: test.path, message: `returned ${results[index]}` }],
      );
    if (results.length < tests.length) {
      const left = tests.length - results.length - 1;
      problems.push({
        path: tests[results.length].path,
        message: `ended the program: ${end}. ${left} tests after it did not run`,
      });
    } else if (results.length > tests.length || status !== 0) {
      problems.push({
        path: null,
        message: `the program reported ${results.length} results for ${tests.length} tests, and ended: ${end}`,
      });
    }
    return problems;
  }

  private static testBehind(build: ITestBuild, unit: string): string | null {
    const source = join(TestProgram.FOLDER, relative(build.folder, unit));
    const path = source.replace(/\.\w+$/, ".cnx");
    return unit !== REPORT && existsSync(path) ? path : null;
  }

  private static objectOf(build: ITestBuild, unit: string): string {
    return unit === REPORT ? join(build.folder, "report.o") : `${unit}.o`;
  }

  private static compiler(build: ITestBuild): string {
    return (
      build.toolchain.driverPrefix + (build.mode === "cpp" ? "g++" : "gcc")
    );
  }

  private static read(path: string): string | null {
    return existsSync(path) ? readFileSync(path, "utf-8") : null;
  }

  private static said(failure: IExecFailure): string {
    return failure.stderr?.trimEnd() || failure.message;
  }
}

export default TestBuilder;
