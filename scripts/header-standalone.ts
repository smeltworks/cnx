#!/usr/bin/env tsx
/**
 * #1449: compile every generated header on its own.
 *
 * A generated header is only ever seen by a compiler through the `.c` that
 * includes it, and `assembleGeneratedOutput` pushes that self-include BEFORE
 * the auto-includes -- so most missing includes do surface. Most, not all: a
 * header with no self-including `.c`, or one belonging to a
 * `// test-transpile-only` fixture, is compiled by nothing at all. #1520 lived
 * there, and it is the shape this gate exists for.
 *
 * Self-containment is also a property a header ought to have on its own terms.
 * A consumer includes it first, or alone, or after something unrelated; a
 * header that only works in one of those orders is a header whose includes are
 * the caller's problem.
 *
 * ## It compiles what the test run wrote, never the snapshots
 *
 * The headers are the ones in the test runner's list of what it wrote
 * (`WrittenFiles`), so this check runs after the tests, and it fails when
 * there is no list. A header is in the list only for a mode its test runs in.
 * An `.expected.*` file is not a header that cnx claims now: the test run
 * compares each with what cnx wrote, and that is where a stale one fails.
 *
 * Usage:
 *   npm run headers:standalone        -- report
 *   npm run headers:standalone:check  -- fail on any unexpected result
 */

import { dirname } from "node:path";

import chalk from "chalk";

import CompileCheck from "./utils/CompileCheck";
import LANGUAGE_STANDARDS from "./utils/LANGUAGE_STANDARDS";
import TestPlace from "./runner/TestPlace";
import WrittenFiles from "./runner/WrittenFiles";
import type IWrittenFile from "./types/IWrittenFile";

/** The tests of the project that this is run in */
const PLACE = TestPlace.ofProject(process.cwd());

/**
 * Headers that do not compile alone, and the reason each is allowed to.
 *
 * A two-sided ratchet, the shape `diagnostics:manifest` uses: an entry that
 * starts passing is reported as stale and must be deleted, so the list can only
 * shrink. A bare exclusion list would let a fix go unnoticed and the reason rot
 * in place.
 */
const EXPECTED_FAILURES: ReadonlyMap<string, string> = new Map<
  string,
  string
>();

interface IOutcome {
  readonly path: string;
  readonly compiled: boolean;
  readonly error: string;
}

function compileAlone({ path, folders }: IWrittenFile): IOutcome {
  const isCpp = path.endsWith(".hpp");
  const compiler = isCpp ? "g++" : "gcc";
  const args = [
    "-fsyntax-only",
    `-std=${LANGUAGE_STANDARDS[isCpp ? "cpp" : "c"]}`,
    "-x",
    isCpp ? "c++" : "c",
    "-I",
    dirname(path),
    ...folders.flatMap((folder) => ["-I", folder]),
    path,
  ];
  const problems = CompileCheck.problems(compiler, args);
  return {
    path,
    compiled: problems.length === 0,
    error: problems.join("\n    "),
  };
}

function main(): void {
  const check = process.argv.includes("check");
  // Every header that the tests' last run generated, a test's or not
  const headers = WrittenFiles.read(PLACE, ".h", ".hpp");
  if (headers.length === 0) {
    console.log(
      chalk.red(
        "There is no generated header. Run the tests first (npm test).",
      ),
    );
    process.exitCode = 1;
    return;
  }
  const failures = new Map<string, string>();

  for (const header of headers) {
    const outcome = compileAlone(header);
    if (!outcome.compiled) {
      failures.set(PLACE.nameOf(header.source), outcome.error);
    }
  }

  const unexpected = [...failures].filter(
    ([path]) => !EXPECTED_FAILURES.has(path),
  );
  const stale = [...EXPECTED_FAILURES.keys()].filter(
    (path) => !failures.has(path),
  );

  console.log(
    `${headers.length} generated header(s) compiled standalone; ` +
      `${failures.size} did not, ${EXPECTED_FAILURES.size} expected.`,
  );

  for (const [path, error] of unexpected) {
    console.log(chalk.red(`  does not compile alone: ${path}`));
    console.log(chalk.red(`    ${error}`));
  }
  for (const path of stale) {
    console.log(
      chalk.red(
        `  now compiles, so its EXPECTED_FAILURES entry is stale: ${path}`,
      ),
    );
  }

  if (check && (unexpected.length > 0 || stale.length > 0)) {
    console.log(
      chalk.red(
        "\nA generated header must compile on its own. Fix the header, or -- " +
          "if it cannot compile by design -- add it to EXPECTED_FAILURES with " +
          "the reason.",
      ),
    );
    process.exitCode = 1;
    return;
  }
  console.log(chalk.green("\nEvery generated header compiles standalone."));
}

main();
