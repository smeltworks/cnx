/**
 * The test runner. All tests are one program: a global main calls the `run`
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
 *   npm run test:run                      the folders in `converted-folders.txt`
 *   npm run test:run -- tests/scope       the tests below a folder
 *   npm run test:run -- --update          write the `.expected` files first
 *
 * `CNX_JOBS` limits how many programs run at once.
 */
import { readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import NodeFileSystem from "../src/cnx/PARSE/1-Discover/NodeFileSystem";
import ErrorTests from "./runner/ErrorTests";
import Programs from "./runner/Programs";
import TestBuilder from "./runner/TestBuilder";
import TestList from "./runner/TestList";
import type IProgram from "./runner/types/IProgram";
import type ITestProblem from "./runner/types/ITestProblem";
import TargetMatrix from "./TargetMatrix";
import JobLimit from "./utils/JobLimit";
import ProcessPool from "./utils/ProcessPool";
import SourceModule from "./utils/SourceModule";
import TranspilerEnvironment from "./utils/TranspilerEnvironment";

const OUTPUT_KIND = /\.expected\.(?:c|h|cpp|hpp)$/;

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

/** An `.expected` file that no program was compared with asserts nothing. */
function unreadProblems(
  folders: readonly string[],
  builder: TestBuilder,
): ITestProblem[] {
  return folders
    .flatMap((folder) =>
      readdirSync(folder, { recursive: true })
        .map(String)
        .filter((name) => OUTPUT_KIND.test(name))
        .map((name) => join(folder, name)),
    )
    .filter((file) => !builder.compared.has(file))
    .map((path) => ({ path, message: "no program is compared with it" }));
}

async function main(): Promise<number> {
  const started = Date.now();
  const args = process.argv.slice(2);
  const isUpdate = args.includes("--update");
  const given = args.filter((arg) => arg !== "--update");
  const folders =
    given.length > 0
      ? given.map((folder) => resolve(folder))
      : TestList.convertedFolders();

  // cnx names a file in an error as it is seen from here
  process.chdir(SourceModule.rootDir);
  TranspilerEnvironment.enter();
  // A kept result could be of a header that has changed (`CompileCheck`)
  process.env.CCACHE_DISABLE = "1";

  const matrix = new TargetMatrix(NodeFileSystem.instance);
  const list = new TestList(matrix);
  const tests = folders.flatMap((folder) => list.below(folder));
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
    writeFileSync(program.entry, Programs.mainOf(program));
  }

  const pool = new ProcessPool(JobLimit.of(process.env.CNX_JOBS));
  const builder = new TestBuilder(matrix, pool, isUpdate);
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
  const isHost = (program: IProgram) => program.target === TargetMatrix.HOST;
  // An update writes what the host says, and then holds the others to it
  await run(isUpdate ? programs.filter(isHost) : programs);
  if (isUpdate) await run(programs.filter((program) => !isHost(program)));
  findings.add("host", parityProblems(builder));
  findings.add("source", unreadProblems(folders, builder));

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
