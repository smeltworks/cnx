/**
 * `validate:c` as a program: its exit status is the answer that CI and the gate
 * read, and a check that did not run is never reported as passed (#1811).
 *
 * The program reads the generated files of the project that it is run in. So
 * each test runs it in a small project of its own, with a list of what a run
 * of the tests generated there, and none depends on a run of cnx's own tests.
 */
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import SourceModule from "../utils/SourceModule";
import StandIns from "./StandIns";
import TempPlace from "./TempPlace";

/** tsx, by its file: a program that runs elsewhere finds no package of that name */
const TSX = pathToFileURL(
  join(SourceModule.rootDir, "node_modules/tsx/dist/loader.mjs"),
).href;
const PROGRAM = join(SourceModule.rootDir, "scripts/batch-validate.ts");

/** What a run of every test leaves: the generated files, and their list. */
const GENERATED = {
  ".cnx/tests/written.txt": [
    ".cnx/tests/all-tests-host-c/tests/math/add.test.c",
    ".cnx/tests/all-tests-host-c/tests/math/add.test.h",
    ".cnx/tests/all-tests-host-cpp/tests/math/add.test.cpp",
    "",
  ].join("\n"),
  ".cnx/tests/all-tests-host-c/tests/math/add.test.c": "int added;\n",
  ".cnx/tests/all-tests-host-c/tests/math/add.test.h": "extern int added;\n",
  ".cnx/tests/all-tests-host-cpp/tests/math/add.test.cpp": "int added;\n",
};

/** A flawfinder that finds the flaw of the control, and no other. */
const FLAWFINDER =
  'case "$*" in *cnx-validate-c-control-*) echo "a flaw"; exit 1 ;; esac';

describe("batch-validate.ts", () => {
  let dir: string;
  let project: TempPlace;

  /**
   * Run it in the project, where the only programs are the ones a test put
   * into `dir`.
   */
  function validate(...args: readonly string[]): SpawnSyncReturns<string> {
    return spawnSync(process.execPath, ["--import", TSX, PROGRAM, ...args], {
      cwd: project.place.root,
      encoding: "utf-8",
      env: { ...process.env, PATH: dir },
    });
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-batch-validate-"));
    project = new TempPlace(GENERATED);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
    project.remove();
  });

  it.each([
    ["clang-tidy", "clang-tidy"],
    ["misra", "cppcheck"],
  ])(
    "fails --tool %s on a machine without %s",
    (tool: string, program: string) => {
      const run = validate("--tool", tool);
      expect(run.stderr).toContain(`Error: ${program} is not installed`);
      expect(run.status).toBe(1);
    },
  );

  it("names the checks that a run of all of them had to leave out", () => {
    StandIns.program(dir, "flawfinder", FLAWFINDER);
    const run = validate();
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    expect(run.stdout.trimEnd().split("\n").at(-1)).toBe(
      "The checks that ran passed. Not installed, so not run: cppcheck, clang-tidy, misra",
    );
  });

  // The gate shows whether a check passed and drops what it printed, so there
  // the line above is never seen
  it.each([
    ["one tool", ["flawfinder"]],
    ["no tool", []],
  ])("fails with --require-all on a machine with %s", (_what, installed) => {
    for (const name of installed) StandIns.program(dir, name, FLAWFINDER);
    const run = validate("--require-all");
    expect(run.stderr.trimEnd().split("\n")).toEqual([
      "Error: cppcheck is not installed, so the cppcheck check cannot run",
      "Error: clang-tidy is not installed, so the clang-tidy check cannot run",
      "Error: cppcheck is not installed, so the misra check cannot run",
      ...(installed.length === 0
        ? [
            "Error: flawfinder is not installed, so the flawfinder check cannot run",
          ]
        : []),
    ]);
    expect(run.status).toBe(1);
  });

  it("is run by the gate so that a missing tool fails", () => {
    const gate = join(SourceModule.rootDir, "scripts/gate.sh");
    expect(readFileSync(gate, "utf-8")).toMatch(
      /^run_check .* npm run validate:c -- --require-all$/m,
    );
  });

  // `--require` would otherwise look like a run that requires every tool
  it("fails for an option it does not know", () => {
    const run = validate("--require");
    expect(run.stderr).toMatch(/^Error: .*'--require'/);
    expect(run.status).toBe(1);
  });

  // The tool of a check can be there while the targets' compilers are not
  it("fails when it cannot start", () => {
    StandIns.program(dir, "cppcheck", "exit 0");
    const run = validate("--tool", "cppcheck");
    expect(run.stderr).toContain(
      "Error: the target matrix cannot compile for every target",
    );
    expect(run.status).toBe(1);
  });

  it("fails for a finding, and prints it", () => {
    StandIns.program(dir, "flawfinder", 'echo "a finding"; exit 1');
    const run = validate("--tool", "flawfinder");
    expect(run.stderr).toMatch(
      /^FAIL \[flawfinder\] \d+ files\n {2}a finding\n/,
    );
    expect(run.status).toBe(1);
  });

  it("reads the generated files of the project that it is run in", () => {
    StandIns.program(dir, "flawfinder", 'echo "$@"; exit 1');
    const run = validate("--tool", "flawfinder");
    const root = project.place.root;
    expect(run.stderr).toContain(
      `${root}/.cnx/tests/all-tests-host-c/tests/math/add.test.c ${root}/.cnx/tests/all-tests-host-cpp/tests/math/add.test.cpp\n`,
    );
    expect(run.stderr).not.toContain(SourceModule.rootDir);
  });

  it("fails in a project where no run of every test listed what it generated", () => {
    project.delete(".cnx/tests/written.txt");
    StandIns.program(dir, "flawfinder", FLAWFINDER);
    const run = validate("--tool", "flawfinder");
    expect(run.stdout).toContain("No test files found");
    expect(run.status).toBe(1);
  });

  // cppcheck gets the folders in which GCC looks for headers, and clang-tidy
  // reads these variables itself
  it.each(["CPATH", "C_INCLUDE_PATH", "CPLUS_INCLUDE_PATH", "LC_ALL"])(
    "keeps the developer's %s from its tools, and so from GCC",
    (name) => {
      vi.stubEnv(name, "of-the-developer");
      StandIns.program(dir, "flawfinder", `echo "sees $${name}"; exit 1`);
      const run = validate("--tool", "flawfinder");
      expect(run.stderr).toContain("sees ");
      expect(run.stderr).not.toContain("of-the-developer");
    },
  );

  // What a check misses depends on its version, and a log of CI has to show it
  it("starts with each check and the version of its program", () => {
    StandIns.program(dir, "flawfinder", "echo flawfinder v2.0.19 for tests");
    expect(validate("--tool", "flawfinder").stdout).toMatch(
      /^Tools: flawfinder 2\.0\.19\n/,
    );
    StandIns.program(dir, "flawfinder", "exit 0");
    StandIns.program(dir, "cppcheck", "echo Cppcheck 2.13.0");
    expect(validate().stdout).toMatch(
      /^Tools: cppcheck 2\.13\.0, misra \(cppcheck 2\.13\.0\), flawfinder of an unknown version\n/,
    );
  });

  it("says that everything passed when it did", () => {
    StandIns.program(dir, "flawfinder", FLAWFINDER);
    const run = validate("--tool", "flawfinder");
    expect(run.status).toBe(0);
    expect(run.stdout.trimEnd().split("\n").at(-1)).toBe(
      "All static analysis checks passed",
    );
  });
});
