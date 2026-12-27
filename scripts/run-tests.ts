/**
 * The test runner. All tests are one program: a global main calls the `run`
 * function of each. That program is transpiled once, compiled once and run
 * once for the host, in C and in C++. For each cross target it is transpiled
 * and compiled. What cnx writes for a test must equal its `.expected` files.
 *
 *   npm run test:run                      every test that has a `run` function
 *   npm run test:run -- tests/scope       the ones below a folder
 *   npm run test:run -- --update          write the `.expected` files first
 *
 * `CNX_JOBS` limits how many programs run at once.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import NodeFileSystem from "../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TestBuilder from "./runner/TestBuilder";
import TestProgram from "./runner/TestProgram";
import type IRunnableTest from "./runner/types/IRunnableTest";
import type ITestBuild from "./runner/types/ITestBuild";
import TargetMatrix from "./TargetMatrix";
import type TTestMode from "./types/TTestMode";
import JobLimit from "./utils/JobLimit";
import ProcessPool from "./utils/ProcessPool";
import SourceModule from "./utils/SourceModule";
import TranspilerEnvironment from "./utils/TranspilerEnvironment";

const OUTPUT = join(SourceModule.rootDir, ".cnx", "tests");
const MODES: readonly TTestMode[] = ["c", "cpp"];

function testsBelow(folder: string): IRunnableTest[] {
  return readdirSync(folder, { recursive: true })
    .map(String)
    .filter((name) => name.endsWith(".test.cnx"))
    .sort()
    .map((name) => TestProgram.testOf(join(folder, name)))
    .filter((test) => test !== null);
}

function builds(): ITestBuild[] {
  const matrix = new TargetMatrix(NodeFileSystem.instance);
  return [TargetMatrix.HOST, ...TargetMatrix.CROSS].flatMap((target) => {
    const toolchain = matrix.toolchainFor(target);
    if (typeof toolchain === "string") throw new Error(toolchain);
    return MODES.map((mode) => ({
      mode,
      target,
      toolchain,
      folder: join(OUTPUT, `${target}-${mode}`),
    }));
  });
}

async function main(): Promise<number> {
  const started = Date.now();
  const args = process.argv.slice(2);
  const isUpdate = args.includes("--update");
  const folders = args.filter((arg) => arg !== "--update");
  const tests = (folders.length > 0 ? folders : [TestProgram.FOLDER]).flatMap(
    (folder) => testsBelow(resolve(folder)),
  );
  if (tests.length === 0) {
    console.error("No test with a run function there");
    return 1;
  }

  TranspilerEnvironment.enter();
  rmSync(OUTPUT, { recursive: true, force: true });
  writeFileSync(TestProgram.MAIN, TestProgram.mainOf(tests));
  const pool = new ProcessPool(JobLimit.of(process.env.CNX_JOBS));
  const builder = new TestBuilder(tests, pool, isUpdate);
  const run = (some: ITestBuild[]) =>
    Promise.all(
      some.map(async (build) => {
        mkdirSync(build.folder, { recursive: true });
        return { build, problems: await builder.problems(build) };
      }),
    );
  const all = builds();
  const onHost = all.filter((build) => build.target === TargetMatrix.HOST);
  const others = all.filter((build) => build.target !== TargetMatrix.HOST);
  // An update writes what the host's builds say, and then holds the others to it
  const results = isUpdate
    ? [...(await run(onHost)), ...(await run(others))]
    : await run(all);

  let count = 0;
  for (const { build, problems } of results) {
    for (const { path, message } of problems) {
      const about =
        path === null ? "all tests" : relative(SourceModule.rootDir, path);
      console.log(`FAIL  ${about} [${build.target}, ${build.mode}] ${message}`);
      count += 1;
    }
  }
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(
    count === 0
      ? `${tests.length} tests passed in ${seconds} s`
      : `${count} problems in ${tests.length} tests, ${seconds} s`,
  );
  return count === 0 ? 0 : 1;
}

process.exitCode = await main();
