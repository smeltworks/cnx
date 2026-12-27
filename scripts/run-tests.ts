/**
 * The test runner. All tests are one program: a global main calls the run
 * function of each. That program is transpiled once, compiled once and run
 * once for the host, in C and in C++. For each cross target it is transpiled
 * and compiled. What cnx writes for a test must equal its `.expected` files.
 *
 * The tests that cnx must refuse are another program, which only includes
 * them. One launch for each target prints the errors of all, and each test's
 * must equal its `.expected.error`.
 *
 * A test that names a target is only in the programs for that one. The few in
 * `runner/alone.txt` are each a program of their own.
 *
 *   npm test                              every test below `tests/`
 *   npm test -- tests/scope               the tests below a folder
 *   npm test -- tests/scope/a.test.cnx    one test
 *   npm test -- --update                  write the `.expected` files first
 *   npm test -- --transpile-only          compile and run nothing
 *
 * The files that it generates are below `.cnx/tests/`, one folder for each
 * program. A run of every test lists them in `.cnx/tests/written.txt`, for the
 * checks that read generated files. A run of some tests leaves no list.
 *
 * `CNX_JOBS` limits how many programs run at once.
 */
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import NodeFileSystem from "../src/cnx/PARSE/1-Discover/NodeFileSystem";
import DistBundle from "./DistBundle";
import ErrorTests from "./runner/ErrorTests";
import Programs from "./runner/Programs";
import TestBuilder from "./runner/TestBuilder";
import TestList from "./runner/TestList";
import WrittenFiles from "./runner/WrittenFiles";
import type IProgram from "./runner/types/IProgram";
import type ITestProblem from "./runner/types/ITestProblem";
import TargetMatrix from "./TargetMatrix";
import TargetPreflight from "./TargetPreflight";
import JobLimit from "./utils/JobLimit";
import ProcessPool from "./utils/ProcessPool";
import SourceModule from "./utils/SourceModule";
import TranspilerEnvironment from "./utils/TranspilerEnvironment";

const OUTPUT_KIND = /\.expected\.(?:c|h|cpp|hpp)$/;
const OPTIONS = ["--update", "--transpile-only"];

/** Every problem once, with the programs that have it. */
class Findings {
  private readonly found = new Map<string, string[]>();

  add(where: string, problems: readonly ITestProblem[]): void {
    for (const { path, message } of problems) {
      const about = path === null ? "all tests" : TestList.nameOf(path);
      const problem = `${about}\0${message}`;
      this.found.set(problem, [...(this.found.get(problem) ?? []), where]);
    }
  }

  print(): number {
    for (const [problem, where] of this.found) {
      const [about, message] = problem.split("\0");
      console.log(`FAIL  ${about} [${where.join(", ")}] ${message}`);
    }
    return this.found.size;
  }
}

/** A test prints the same in C and in C++. */
function parityProblems(builder: TestBuilder): ITestProblem[] {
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
function unreadProblems(
  places: readonly string[],
  isEveryTest: boolean,
  builder: TestBuilder,
): ITestProblem[] {
  return places
    .flatMap((place) => TestList.filesAt(place))
    .filter((file) => OUTPUT_KIND.test(file))
    .filter(
      (file) =>
        !builder.compared.has(file) &&
        (isEveryTest || existsSync(file.replace(OUTPUT_KIND, ".test.cnx"))),
    )
    .map((path) => ({ path, message: "no program is compared with it" }));
}

async function main(): Promise<number> {
  const started = Date.now();
  const args = process.argv.slice(2);
  const isUpdate = args.includes("--update");
  const isTranspileOnly = args.includes("--transpile-only");
  const given = args.filter((arg) => !arg.startsWith("--"));
  const unknown = args.filter(
    (arg) => arg.startsWith("--") && !OPTIONS.includes(arg),
  );
  if (unknown.length > 0) {
    console.error(`Unknown option: ${unknown.join(", ")}`);
    return 1;
  }
  const places =
    given.length > 0 ? given.map((place) => resolve(place)) : [TestList.FOLDER];
  const isEveryTest = places.includes(TestList.FOLDER);

  // cnx names a file in an error as it is seen from here
  process.chdir(SourceModule.rootDir);
  TranspilerEnvironment.enter();
  // A kept result could be of a header that has changed (`CompileCheck`)
  process.env.CCACHE_DISABLE = "1";

  const matrix = new TargetMatrix(NodeFileSystem.instance);
  // A compiler that is missing stops the run here, once, and fails no test
  const missing = isTranspileOnly ? null : TargetPreflight.problem(matrix);
  if (missing !== null) {
    console.error(`Error: ${missing}`);
    return 1;
  }
  const list = new TestList(matrix);
  const tests = places.flatMap((place) => list.at(place));
  if (tests.length === 0) {
    console.error("No test there");
    return 1;
  }
  const findings = new Findings();
  findings.add(
    "source",
    tests.flatMap((test) => TestList.problemOf(test)),
  );
  // The global main cannot call a test that has no run function
  if (findings.print() > 0) return 1;

  const programs = Programs.of(tests);
  rmSync(Programs.OUTPUT, { recursive: true, force: true });
  for (const program of programs) {
    if (Programs.isSingle(program)) continue;
    writeFileSync(program.entry, Programs.entryOf(program));
  }

  // Without a bundle a launch runs the sources through tsx, far slower
  DistBundle.ensure(SourceModule.rootDir);
  const pool = new ProcessPool(JobLimit.of(process.env.CNX_JOBS));
  const builder = new TestBuilder(matrix, pool, isUpdate, isTranspileOnly);
  const run = async (some: readonly IProgram[]): Promise<void> => {
    const results = await Promise.all(
      some.map((program) =>
        program.tests[0].isError
          ? ErrorTests.problems(program, pool, isUpdate)
          : builder.problems(program),
      ),
    );
    results.forEach((problems, index) => {
      const { target, mode } = some[index];
      findings.add(`${target} ${mode}`, problems);
    });
  };
  // The programs of many tests first. The run ends when its slowest program
  // does, so a long one that starts late is time added
  const longestFirst = [...programs].sort(
    (one, other) => other.tests.length - one.tests.length,
  );
  const isHost = (program: IProgram) => program.target === TargetMatrix.HOST;
  // An update writes what the host says, and then holds the others to it
  await run(isUpdate ? longestFirst.filter(isHost) : longestFirst);
  if (isUpdate) await run(longestFirst.filter((program) => !isHost(program)));
  // The checks that read the list are checks of every test. After a run of
  // some there is no list, and they say so
  if (isEveryTest) WrittenFiles.record(programs);
  findings.add("host", parityProblems(builder));
  findings.add("source", unreadProblems(places, isEveryTest, builder));

  const count = findings.print();
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(
    count === 0
      ? `${tests.length} tests passed in ${seconds} s`
      : `${count} problems in ${tests.length} tests, ${seconds} s`,
  );
  return count === 0 ? 0 : 1;
}

process.exitCode = await main();
