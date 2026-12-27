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
 * `tests/alone.txt` are each a program of their own.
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
 * The tests are those of the project that it is run in: the nearest folder
 * at or above the working folder that has a `package.json`, where npm starts
 * a script.
 *
 * `CNX_JOBS` limits how many programs run at once.
 */
import TestPlace from "./runner/TestPlace";
import TestRun from "./runner/TestRun";

process.exitCode = await TestRun.run(
  TestPlace.ofProject(process.cwd()),
  process.argv.slice(2),
  console,
);
