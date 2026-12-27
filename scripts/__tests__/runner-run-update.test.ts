/**
 * Whole runs of the test runner with `--update`: the `.expected` files of a
 * test are what cnx wrote for it in its home program, and no other program
 * writes them.
 *
 * The test here has a variable that an interrupt may write. cnx generates
 * other C for that on each target, so the runs show which program an
 * `.expected` file came from.
 *
 * The runs are the real ones: cnx and every compiler of the matrix start.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type ITestRunEnd from "./ITestRunEnd";
import TempPlace from "./TempPlace";
import TestSources from "./TestSources";

/** A write that cnx makes safe from interrupts, as each target needs it. */
function bump(name: string): string {
  return [
    `atomic mut u32 count${name} <- 0;`,
    "",
    `void bump${name}() {`,
    `    count${name} +<- 1;`,
    "}",
    "",
  ].join("\n");
}

const STALE = "// of an older cnx\n";

describe("a run with `--update`", () => {
  let temp: TempPlace;
  let end: ITestRunEnd;
  let texts: Map<string, string>;
  let plain: ITestRunEnd;
  let plainText: string;
  let again: ITestRunEnd;

  /** A file as it was when the run of every test with `--update` was over. */
  function after(name: string): string {
    return texts.get(name) ?? `there was no ${name}`;
  }

  /** What cnx wrote for a test of `tests/home` in the program of a target. */
  function written(target: string, name: string, kind: string): string {
    const mode = kind === "c" || kind === "h" ? "c" : "cpp";
    return after(
      `.cnx/tests/all-tests-${target}-${mode}/tests/home/${name}.test.${kind}`,
    );
  }

  function expected(name: string, kind: string): string {
    return after(`tests/home/${name}.expected.${kind}`);
  }

  beforeAll(async () => {
    temp = new TempPlace({
      "tests/home/every.test.cnx": bump("Every"),
      "tests/home/named.test.cnx": `#pragma target atmega328p\n${bump("Named")}`,
      "tests/home/fine.test.cnx": TestSources.executed("Fine"),
    });
    end = await temp.update();
    // The runs of one test after it remove what the other tests generated
    texts = new Map(
      [...temp.filesBelow(".cnx/tests"), ...temp.filesBelow("tests/home")]
        .filter((name) => /\.(?:c|h|cpp|hpp|txt)$/.test(name))
        .map((name) => [name, temp.read(name)]),
    );

    temp.write({ "tests/home/fine.expected.c": STALE });
    plain = await temp.run("tests/home/fine.test.cnx");
    plainText = temp.read("tests/home/fine.expected.c");
    again = await temp.run("--update", "tests/home/fine.test.cnx");
  });

  afterAll(() => {
    temp.remove();
  });

  it("writes the `.expected` files of a test from its home program: the host's", () => {
    expect(expected("every", "c")).toBe(written("host", "every", "c"));
    expect(expected("every", "cpp")).toBe(written("host", "every", "cpp"));
    expect(written("host", "every", "c")).not.toBe(
      written("cortex-m7", "every", "c"),
    );
    expect(written("host", "every", "c")).not.toBe(
      written("atmega328p", "every", "c"),
    );
  });

  it("holds the other programs to those files in the same run", () => {
    expect(end.code).toBe(1);
    expect(end.log).toEqual([
      "FAIL  tests/home/every.test.cnx [cortex-m7 c, atmega328p c] the .c is not what every.expected.c says",
      "FAIL  tests/home/every.test.cnx [cortex-m7 cpp, atmega328p cpp] the .cpp is not what every.expected.cpp says",
      expect.stringMatching(/^2 problems in 3 tests, [\d.]+ s$/),
    ]);
  });

  it("writes the `.expected` files of a test that names a target from the program for that target", () => {
    expect(written("host", "named", "c")).toMatch(/^there was no /);
    expect(expected("named", "c")).toBe(written("atmega328p", "named", "c"));
    expect(expected("named", "hpp")).toBe(
      written("atmega328p", "named", "hpp"),
    );
  });

  it("lists the generated files of each test from its home program", () => {
    const files = (program: string, name: string, kinds: string[]) =>
      kinds.map(
        (kind) => `.cnx/tests/${program}/tests/home/${name}.test.${kind}`,
      );
    expect(after(".cnx/tests/written.txt").split("\n")).toEqual([
      ...files("all-tests-atmega328p-c", "named", ["c", "h"]),
      ...files("all-tests-atmega328p-cpp", "named", ["cpp", "hpp"]),
      ...files("all-tests-host-c", "every", ["c", "h"]),
      ...files("all-tests-host-c", "fine", ["c", "h"]),
      ...files("all-tests-host-cpp", "every", ["cpp", "hpp"]),
      ...files("all-tests-host-cpp", "fine", ["cpp", "hpp"]),
      "",
    ]);
  });

  it("is the only run that writes an `.expected` file: a plain run fails one that is out of date, and leaves it", () => {
    expect(plain.code).toBe(1);
    expect(plain.log[0]).toBe(
      "FAIL  tests/home/fine.test.cnx [host c, cortex-m7 c, atmega328p c] the .c is not what fine.expected.c says",
    );
    expect(plainText).toBe(STALE);
  });

  it("rewrites an `.expected` file that is out of date", () => {
    expect(again).toEqual({
      code: 0,
      errors: [],
      log: [expect.stringMatching(/^1 tests passed in [\d.]+ s$/)],
    });
    expect(temp.read("tests/home/fine.expected.c")).toBe(
      written("host", "fine", "c"),
    );
  });
});
