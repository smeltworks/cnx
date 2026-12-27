/**
 * What stops a run of the test runner before it builds anything: an option
 * that it does not know, a machine without the compilers, and tests that
 * declare themselves wrongly.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import type ITestRunEnd from "./ITestRunEnd";
import TempPlace from "./TempPlace";
import TestSources from "./TestSources";

describe("a run that is asked for an option that is not one", () => {
  let temp: TempPlace;
  let end: ITestRunEnd;

  beforeAll(async () => {
    temp = new TempPlace({
      "tests/a/fine.test.cnx": TestSources.executed("Fine"),
    });
    end = await temp.run("--bogus", "--update", "--other");
  });

  afterAll(() => {
    temp.remove();
  });

  it("names every unknown option as an error, and exits with 1", () => {
    expect(end).toEqual({
      code: 1,
      log: [],
      errors: ["Unknown option: --bogus, --other"],
    });
  });

  it("does nothing that the options it knows ask for", () => {
    expect(temp.filesBelow("tests")).toEqual([
      "tests/a/fine.test.cnx",
      "tests/alone.txt",
    ]);
    expect(temp.has(".cnx")).toBe(false);
  });
});

describe("a run on a machine without the compilers", () => {
  let temp: TempPlace;
  let empty: string;

  beforeAll(async () => {
    temp = new TempPlace({
      "tests/a/fine.test.cnx": TestSources.executed("Fine"),
      "tests/a/refused.test.cnx": TestSources.refused("Refused"),
    });
    await temp.update();
    empty = mkdtempSync(join(tmpdir(), "cnx-no-programs-"));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  afterAll(() => {
    temp.remove();
    rmSync(empty, { recursive: true, force: true });
  });

  it("stops before any test, with one error that says what to install", async () => {
    vi.stubEnv("PATH", empty);
    const end = await temp.run();
    expect(end.code).toBe(1);
    expect(end.log).toEqual([]);
    expect(end.errors).toHaveLength(1);
    const lines = end.errors[0].split("\n");
    expect(lines[0]).toBe(
      "Error: the target matrix cannot compile for every target:",
    );
    expect(lines.at(-1)).toMatch(/^Install the cross toolchains: /);
  });

  it("passes with `--transpile-only`, which starts no compiler", async () => {
    vi.stubEnv("PATH", empty);
    expect(await temp.run("--transpile-only")).toEqual({
      code: 0,
      errors: [],
      log: [expect.stringMatching(/^2 tests passed in [\d.]+ s$/)],
    });
  });
});

describe("a run of tests that declare themselves wrongly", () => {
  let temp: TempPlace;
  let end: ITestRunEnd;

  beforeAll(async () => {
    temp = new TempPlace({
      "tests/alone.txt": [
        "# It has a run function, and no main",
        "tests/wrong/alone-no-main.test.cnx",
        "tests/wrong/gone.test.cnx",
        "",
      ].join("\n"),
      "tests/wrong/alone-no-main.test.cnx": TestSources.executed("AloneNoMain"),
      "tests/wrong/main-not-alone.test.cnx": TestSources.withMain(),
      "tests/wrong/no-run-function.test.cnx": `// test-execution\n${TestSources.compiled("NoRunFunction")}`,
      "tests/wrong/no-marker.test.cnx": TestSources.executed(
        "NoMarker",
      ).replace("// test-execution\n", ""),
      "tests/wrong/error-with-c.test.cnx": TestSources.refused("ErrorWithC"),
      "tests/wrong/error-with-c.expected.c": "// left behind\n",
      "tests/wrong/error-with-c.expected.error": "an error\n",
      "tests/wrong/no-error-marker.test.cnx":
        TestSources.compiled("NoErrorMarker"),
      "tests/wrong/no-error-marker.expected.error": "an error\n",
      "tests/wrong/not-compiled.test.cnx": `// test-transpile-only\n${TestSources.compiled("NotCompiled")}`,
      "tests/wrong/bad-marker.test.cnx": `// test-target-xfail: no-such-board #1\n${TestSources.compiled("BadMarker")}`,
      "tests/fine/fine.test.cnx": TestSources.executed("Fine"),
    });
    end = await temp.update();
  });

  afterAll(() => {
    temp.remove();
  });

  it.each([
    ["alone-no-main", "is executed alone, so it needs a `main`"],
    ["main-not-alone", "has a `main`, but is not in alone.txt"],
    [
      "no-run-function",
      "is `// test-execution`, but has no `u32 run...()` function",
    ],
    ["no-marker", "has runNoMarker(), but is not `// test-execution`"],
    ["error-with-c", "is an error test, but has error-with-c.expected.c"],
    ["no-error-marker", "has an .expected.error, but not `// test-error`"],
    ["not-compiled", "is `// test-transpile-only`, but is not in alone.txt"],
  ])("fails %s: it %s", (name, message) => {
    expect(end.log).toContain(
      `FAIL  tests/wrong/${name}.test.cnx [source] ${message}`,
    );
  });

  it("fails a marker of where a test must fail that names no target of the catalog", () => {
    const lines = end.log.filter((line) =>
      line.startsWith("FAIL  tests/wrong/bad-marker.test.cnx [source] "),
    );
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain(
      "names 'no-such-board', which is not a catalog target",
    );
  });

  it("fails a list of the tests that are alone that names a file that is not there", () => {
    expect(end.log).toContain(
      "FAIL  all tests [source] tests/alone.txt names tests/wrong/gone.test.cnx, and there is no such file",
    );
  });

  it("exits with 1, with those lines alone", () => {
    expect(end.code).toBe(1);
    expect(end.errors).toEqual([]);
    expect(end.log).toHaveLength(9);
  });

  it("builds nothing and writes no `.expected` file, even with `--update`: no program of them can be made", () => {
    expect(temp.has(".cnx")).toBe(false);
    expect(temp.filesBelow("tests/fine")).toEqual(["tests/fine/fine.test.cnx"]);
    expect(temp.namesIn("tests")).toEqual([
      "alone.txt",
      "fine",
      "include",
      "wrong",
    ]);
  });
});
