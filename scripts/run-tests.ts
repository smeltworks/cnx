/**
 * The test runner. All tests are one program: a global main calls the `run`
 * function of each. That program is transpiled once, compiled once and run
 * once for the host, in C and in C++. For each cross target it is transpiled
 * and compiled. What cnx writes for a test must equal its `.expected` files.
 *
 * The tests that cnx must refuse are another program, which only includes
 * them. One launch for each target prints the errors of all, and each test's
 * must equal its `.expected.error`. The few in `runner/alone.txt` are launched
 * alone.
 *
 *   npm run test:run                      the folders in `converted-folders.txt`
 *   npm run test:run -- tests/scope       the tests below a folder
 *   npm run test:run -- --update          write the `.expected` files first
 *
 * `CNX_JOBS` limits how many programs run at once.
 */
import { rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import NodeFileSystem from "../src/cnx/PARSE/1-Discover/NodeFileSystem";
import ErrorTests from "./runner/ErrorTests";
import TestBuilder from "./runner/TestBuilder";
import TestList from "./runner/TestList";
import TestProgram from "./runner/TestProgram";
import type IErrorLaunch from "./runner/types/IErrorLaunch";
import type ITest from "./runner/types/ITest";
import type ITestBuild from "./runner/types/ITestBuild";
import type ITestProblem from "./runner/types/ITestProblem";
import TargetMatrix from "./TargetMatrix";
import type TTestMode from "./types/TTestMode";
import JobLimit from "./utils/JobLimit";
import ProcessPool from "./utils/ProcessPool";
import SourceModule from "./utils/SourceModule";
import TranspilerEnvironment from "./utils/TranspilerEnvironment";

const OUTPUT = join(SourceModule.rootDir, ".cnx", "tests");
const MODES: readonly TTestMode[] = ["c", "cpp"];
const TARGETS = [TargetMatrix.HOST, ...TargetMatrix.CROSS];

function builds(): ITestBuild[] {
  const matrix = new TargetMatrix(NodeFileSystem.instance);
  return TARGETS.flatMap((target) => {
    const toolchain = matrix.toolchainFor(target);
    if (typeof toolchain === "string") throw new Error(toolchain);
    return MODES.map((mode) => ({
      entry: TestProgram.MAIN,
      mode,
      target,
      toolchain,
      folder: join(OUTPUT, `${target}-${mode}`),
    }));
  });
}

/** The error tests of each language in one launch, and the few that go alone. */
function errorLaunches(tests: readonly ITest[]): IErrorLaunch[] {
  const alone = TestList.alone();
  const programs = [
    ...MODES.map((mode) => ({
      name: `errors-${mode}`,
      entry: TestProgram.errorsMain(mode),
      mode,
      tests: tests.filter(
        // A test for both languages is an error in both, and is checked in C
        (test) => !alone.has(test.path) && test.modes[0] === mode,
      ),
    })),
    ...tests
      .filter((test) => alone.has(test.path))
      .map((test, index) => ({
        name: `alone-${index}`,
        entry: test.path,
        mode: test.modes[0],
        tests: [test],
      })),
  ].filter((program) => program.tests.length > 0);
  return TARGETS.flatMap((target) =>
    programs.map((program) => ({
      ...program,
      target,
      folder: join(OUTPUT, `${target}-${program.name}`),
    })),
  );
}

/** Prints each problem once, with the targets and languages that have it. */
function print(problems: ReadonlyMap<string, readonly string[]>): void {
  for (const [problem, where] of problems) {
    const [about, message] = problem.split("\0");
    console.log(`FAIL  ${about} [${where.join(", ")}] ${message}`);
  }
}

async function main(): Promise<number> {
  const started = Date.now();
  const args = process.argv.slice(2);
  const isUpdate = args.includes("--update");
  const folders = args.filter((arg) => arg !== "--update");
  const tests = (
    folders.length > 0
      ? folders.map((folder) => resolve(folder))
      : TestList.convertedFolders()
  ).flatMap((folder) => TestList.below(folder));
  if (tests.length === 0) {
    console.error("No test there");
    return 1;
  }

  // cnx names a file in an error as it is seen from here
  process.chdir(SourceModule.rootDir);
  TranspilerEnvironment.enter();
  rmSync(OUTPUT, { recursive: true, force: true });
  const running = tests.filter((test) => test.scope !== null && !test.isError);
  const launches = errorLaunches(tests.filter((test) => test.isError));
  writeFileSync(TestProgram.MAIN, TestProgram.running(running));
  for (const launch of launches) {
    if (launch.entry === launch.tests[0].path) continue;
    writeFileSync(launch.entry, TestProgram.including(launch.tests));
  }

  const found = new Map<string, string[]>();
  const add = (where: string, problems: readonly ITestProblem[]): void => {
    for (const { path, message } of problems) {
      const about =
        path === null ? "all tests" : relative(SourceModule.rootDir, path);
      const problem = `${about}\0${message}`;
      found.set(problem, [...(found.get(problem) ?? []), where]);
    }
  };
  add(
    "source",
    tests.flatMap((test) => TestList.problemOf(test)),
  );

  const pool = new ProcessPool(JobLimit.of(process.env.CNX_JOBS));
  const builder = new TestBuilder(running, pool, isUpdate);
  const jobs = [
    ...(running.length > 0 ? builds() : []).map((build) => ({
      target: build.target,
      where: `${build.target} ${build.mode}`,
      start: () => builder.problems(build),
    })),
    ...launches.map((launch) => ({
      target: launch.target,
      where: `${launch.target} ${launch.mode}`,
      start: () => ErrorTests.problems(launch, pool, isUpdate),
    })),
  ];
  const run = async (some: typeof jobs): Promise<void> => {
    const results = await Promise.all(some.map((job) => job.start()));
    results.forEach((problems, index) => add(some[index].where, problems));
  };
  const onHost = jobs.filter((job) => job.target === TargetMatrix.HOST);
  const others = jobs.filter((job) => job.target !== TargetMatrix.HOST);
  // An update writes what the host says, and then holds the others to it
  await run(isUpdate ? onHost : jobs);
  if (isUpdate) await run(others);

  print(found);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(
    found.size === 0
      ? `${tests.length} tests passed in ${seconds} s`
      : `${found.size} problems in ${tests.length} tests, ${seconds} s`,
  );
  return found.size === 0 ? 0 : 1;
}

process.exitCode = await main();
