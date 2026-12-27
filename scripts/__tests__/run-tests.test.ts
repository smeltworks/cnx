/**
 * `npm test` as a program: `scripts/run-tests.ts` runs the tests of the
 * project that it is started in, prints to the two streams, and its exit
 * status is the answer that CI and the gate read.
 *
 * Each test starts it as a process of its own, in a small project in a temp
 * folder. What a run does is tested in the `runner-run-*` files, in this
 * process.
 */
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import SourceModule from "../utils/SourceModule";
import TempPlace from "./TempPlace";
import TestSources from "./TestSources";

/** tsx, by its file: a program that runs elsewhere finds no package of that name */
const TSX = pathToFileURL(
  join(SourceModule.rootDir, "node_modules/tsx/dist/loader.mjs"),
).href;
const PROGRAM = join(SourceModule.rootDir, "scripts/run-tests.ts");

const FILES = {
  "tests/math/add.test.cnx": TestSources.executed("Add"),
  "tests/math/twice.test.cnx": TestSources.compiled("Twice"),
  "tests/other/third.test.cnx": TestSources.executed("Third"),
};

/** Start it in a folder of a project, which is named from the project's root. */
function runIn(
  project: TempPlace,
  folder: string,
  ...args: readonly string[]
): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, ["--import", TSX, PROGRAM, ...args], {
    cwd: project.at(folder),
    encoding: "utf-8",
  });
}

describe("run-tests.ts", () => {
  let project: TempPlace;

  beforeAll(async () => {
    project = new TempPlace(FILES);
    await project.update();
    project.delete(".cnx");
  });

  afterAll(() => {
    project.remove();
  });

  it("passes the tests of the project that it is started in, and lists what they generated there", () => {
    const run = runIn(project, ".");
    expect(run.stderr).toBe("");
    expect(run.stdout).toMatch(/^3 tests passed in [\d.]+ s\n$/);
    expect(run.status).toBe(0);
    expect(project.has(".cnx/tests/written.txt")).toBe(true);
  });

  it("takes a path from the folder that it is started in, which may be below the project's root", () => {
    const run = runIn(project, "tests/math", ".");
    expect(run.stderr).toBe("");
    expect(run.stdout).toMatch(/^2 tests passed in [\d.]+ s\n$/);
    expect(run.status).toBe(0);
  });

  it("prints an unknown option as an error, and exits with 1", () => {
    const run = runIn(project, ".", "--bogus");
    expect(run.stderr).toBe("Unknown option: --bogus\n");
    expect(run.stdout).toBe("");
    expect(run.status).toBe(1);
  });

  describe("in a project whose tests fail", () => {
    let failing: TempPlace;

    beforeAll(() => {
      failing = new TempPlace(FILES);
    });

    afterAll(() => {
      failing.remove();
    });

    it("prints what is wrong with each, and exits with 1", () => {
      const run = runIn(failing, ".");
      expect(run.stderr).toBe("");
      const lines = run.stdout.trimEnd().split("\n");
      expect(lines).toContain(
        "FAIL  tests/math/add.test.cnx [host c, cortex-m7 c, atmega328p c] cnx wrote a .c, but there is no add.expected.c",
      );
      expect(lines.at(-1)).toMatch(/^12 problems in 3 tests, [\d.]+ s$/);
      expect(run.status).toBe(1);
    });

    it("exits with 1 when `tests/alone.txt` names a file that is not there, and names it", () => {
      failing.write({ "tests/alone.txt": "tests/gone/missing.test.cnx\n" });
      const run = runIn(failing, ".");
      expect(run.stderr).toBe("");
      expect(run.stdout).toBe(
        "FAIL  all tests [source] tests/alone.txt names tests/gone/missing.test.cnx, and there is no such file\n",
      );
      expect(run.status).toBe(1);
    });
  });
});
