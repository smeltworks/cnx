/**
 * Unit tests for Programs: which tests are one program, and what the runner
 * writes for a program of many tests.
 */
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import CnxLaunch from "../runner/CnxLaunch";
import Programs from "../runner/Programs";
import type IProgram from "../runner/types/IProgram";
import type ITest from "../runner/types/ITest";
import RunnerTests from "./RunnerTests";

const PLACE = RunnerTests.PLACE;
const MATRIX = ["host", "cortex-m7", "atmega328p"];
const BOTH = ["c", "cpp"];

/** The names of the programs that have a test, in their order. */
function programsOf(test: ITest, others: readonly ITest[] = []): string[] {
  return Programs.of(PLACE, [test, ...others])
    .filter((program) => program.tests.includes(test))
    .map((program) => program.name);
}

/** `<kind>-<target>-<mode>` for each of the targets, in each of the modes. */
function names(
  kind: string,
  targets: readonly string[],
  modes: readonly string[],
): string[] {
  return targets.flatMap((target) =>
    modes.map((mode) => `${kind}-${target}-${mode}`),
  );
}

function program(name: string, tests: readonly ITest[]): IProgram {
  const found = Programs.of(PLACE, tests).find((one) => one.name === name);
  if (found === undefined) throw new Error(`there is no program ${name}`);
  return found;
}

describe("Programs.of", () => {
  it("puts a test for C and C++ in the shared program of every matrix target, in both languages", () => {
    const test = RunnerTests.test("tests/math/add");
    expect(programsOf(test)).toEqual(names("all-tests", MATRIX, BOTH));
  });

  it.each([
    ["c", { modes: ["c"] } as const],
    ["cpp", { modes: ["cpp"] } as const],
  ])(
    "puts a test for %s alone in the programs of that language",
    (mode, changes) => {
      const test = RunnerTests.test("tests/math/one-language", changes);
      expect(programsOf(test)).toEqual(names("all-tests", MATRIX, [mode]));
    },
  );

  it.each([
    ["C and C++", { modes: ["c", "cpp"] } as const, "c"],
    ["C++ alone", { modes: ["cpp"] } as const, "cpp"],
  ])(
    "checks a test that cnx must refuse, for %s, in its first language",
    (_what, changes, mode) => {
      const test = RunnerTests.test("tests/refused/write", {
        ...changes,
        isError: true,
      });
      expect(programsOf(test)).toEqual(names("all-errors", MATRIX, [mode]));
    },
  );

  it("keeps the tests that must pass and the tests that cnx must refuse apart", () => {
    const passes = RunnerTests.test("tests/math/add");
    const refused = RunnerTests.test("tests/refused/write", { isError: true });
    const programs = Programs.of(PLACE, [passes, refused]);
    expect(programs.map((one) => [one.name, one.tests])).toEqual([
      ["all-tests-host-c", [passes]],
      ["all-errors-host-c", [refused]],
      ["all-tests-host-cpp", [passes]],
      ["all-tests-cortex-m7-c", [passes]],
      ["all-errors-cortex-m7-c", [refused]],
      ["all-tests-cortex-m7-cpp", [passes]],
      ["all-tests-atmega328p-c", [passes]],
      ["all-errors-atmega328p-c", [refused]],
      ["all-tests-atmega328p-cpp", [passes]],
    ]);
  });

  it("makes a test that is alone a program of its own, for every target and language", () => {
    const alone = RunnerTests.test("tests/own/alone", { isAlone: true });
    const shared = RunnerTests.test("tests/math/add");
    expect(programsOf(alone, [shared])).toEqual(
      names("tests.own.alone", MATRIX, BOTH),
    );
    for (const one of Programs.of(PLACE, [alone, shared])) {
      expect(one.tests).toEqual(one.tests.includes(alone) ? [alone] : [shared]);
    }
  });

  it("makes a test a program of its own in the cell where it must fail, and there only", () => {
    const marked = RunnerTests.test("tests/cells/marked", {
      xfails: [{ target: "atmega328p", issue: 1 }],
    });
    expect(programsOf(marked)).toEqual([
      ...names("all-tests", ["host", "cortex-m7"], BOTH),
      ...names("tests.cells.marked", ["atmega328p"], BOTH),
    ]);
  });

  it("makes it a program of its own in the one language that its marker names", () => {
    const marked = RunnerTests.test("tests/cells/marked", {
      xfails: [{ target: "host", mode: "cpp", issue: 1 }],
    });
    expect(programsOf(marked)).toEqual([
      "all-tests-host-c",
      "tests.cells.marked-host-cpp",
      ...names("all-tests", ["cortex-m7", "atmega328p"], BOTH),
    ]);
  });

  it("runs a test that names a target for that target alone", () => {
    const pinned = RunnerTests.test("tests/pinned/board", {
      target: "cortex-m4",
    });
    const free = RunnerTests.test("tests/math/add");
    expect(programsOf(pinned, [free])).toEqual(
      names("all-tests", ["cortex-m4"], BOTH),
    );
    expect(programsOf(free, [pinned])).toEqual(
      names("all-tests", MATRIX, BOTH),
    );
  });

  it("runs a test that names a target of the matrix with the others for it", () => {
    const pinned = RunnerTests.test("tests/pinned/host", { target: "host" });
    const free = RunnerTests.test("tests/math/add");
    const programs = Programs.of(PLACE, [free, pinned]);
    expect(programs.map((one) => [one.name, one.tests])).toEqual([
      ["all-tests-host-c", [free, pinned]],
      ["all-tests-host-cpp", [free, pinned]],
      ["all-tests-cortex-m7-c", [free]],
      ["all-tests-cortex-m7-cpp", [free]],
      ["all-tests-atmega328p-c", [free]],
      ["all-tests-atmega328p-cpp", [free]],
    ]);
  });

  it("runs a test that is given no target once, where cnx finds none for it", () => {
    const untold = RunnerTests.test("tests/untold/none", {
      isGivenTarget: false,
      isError: true,
      isAlone: true,
    });
    expect(programsOf(untold)).toEqual(["tests.untold.none-host-c"]);
  });

  it("runs a test that is given no target for the target that its program names", () => {
    const untold = RunnerTests.test("tests/untold/named", {
      isGivenTarget: false,
      target: "atmega328p",
    });
    expect(programsOf(untold)).toEqual(
      names("all-tests", ["atmega328p"], BOTH),
    );
  });

  it("starts a shared program at a file in the tests' folder, and writes below a folder of its own", () => {
    const test = RunnerTests.test("tests/math/add");
    expect(program("all-tests-cortex-m7-cpp", [test])).toEqual({
      name: "all-tests-cortex-m7-cpp",
      entry: join(PLACE.folder, "all-tests-cortex-m7-cpp.cnx"),
      mode: "cpp",
      target: "cortex-m7",
      tests: [test],
      folder: join(PLACE.output, "all-tests-cortex-m7-cpp"),
      output: join(PLACE.output, "all-tests-cortex-m7-cpp", "tests"),
    });
  });

  it("starts a program of one test at the test, and writes where its folder is mirrored", () => {
    const alone = RunnerTests.test("tests/own/alone", { isAlone: true });
    expect(program("tests.own.alone-host-c", [alone])).toEqual({
      name: "tests.own.alone-host-c",
      entry: alone.path,
      mode: "c",
      target: "host",
      tests: [alone],
      folder: join(PLACE.output, "tests.own.alone-host-c"),
      output: join(PLACE.output, "tests.own.alone-host-c", "tests", "own"),
    });
  });
});

describe("a program", () => {
  const first = RunnerTests.test("tests/math/add", {
    isExecuted: true,
    run: "runAdd",
  });
  const second = RunnerTests.test("tests/math/only-compiled");
  const third = RunnerTests.test("tests/deep/er/sub", {
    isExecuted: true,
    run: "runSub",
  });
  const alone = RunnerTests.test("tests/own/alone", { isAlone: true });
  const tests = [first, second, third, alone];

  it("has an entry that includes every one of its tests, and nothing else", () => {
    expect(Programs.entryOf(PLACE, program("all-tests-host-c", tests))).toBe(
      '#include "math/add.test.cnx"\n' +
        '#include "math/only-compiled.test.cnx"\n' +
        '#include "deep/er/sub.test.cnx"\n',
    );
  });

  it("has a main in C that declares and calls the run function of each executed test", () => {
    expect(Programs.mainOf(program("all-tests-host-c", tests))).toBe(
      [
        '#include "report.h"',
        "",
        "uint32_t runAdd(void);",
        "uint32_t runSub(void);",
        "",
        "int main(void) {",
        "    report(runAdd());",
        "    report(runSub());",
        "    return 0;",
        "}",
        "",
      ].join("\n"),
    );
  });

  it("declares the run functions with C linkage in C++", () => {
    expect(Programs.mainOf(program("all-tests-host-cpp", tests))).toBe(
      [
        '#include "report.h"',
        "",
        'extern "C" uint32_t runAdd(void);',
        'extern "C" uint32_t runSub(void);',
        "",
        "int main(void) {",
        "    report(runAdd());",
        "    report(runSub());",
        "    return 0;",
        "}",
        "",
      ].join("\n"),
    );
  });

  it("is a single one when it is one test and no generated main", () => {
    expect(Programs.isSingle(program("all-tests-host-c", [first]))).toBe(false);
    expect(Programs.isSingle(program("tests.own.alone-host-c", tests))).toBe(
      true,
    );
  });

  it("is the home of a test when it is for the host, or for the target that the test names", () => {
    const pinned = RunnerTests.test("tests/pinned/board", {
      target: "cortex-m4",
    });
    const all = [first, pinned];
    expect(
      Programs.of(PLACE, all)
        .filter((one) => Programs.isHomeOf(one, first))
        .map((one) => one.name),
    ).toEqual(["all-tests-host-c", "all-tests-host-cpp"]);
    expect(
      Programs.of(PLACE, all)
        .filter((one) => Programs.isHomeOf(one, pinned))
        .map((one) => one.name),
    ).toEqual(["all-tests-cortex-m4-c", "all-tests-cortex-m4-cpp"]);
  });

  it("has what cnx writes for a file where the file is below the place's root", () => {
    const shared = program("all-tests-host-c", tests);
    expect(Programs.writtenFor(PLACE, shared, first.path, "h")).toBe(
      join(shared.folder, "tests", "math", "add.test.h"),
    );
    expect(
      Programs.writtenFor(
        PLACE,
        shared,
        join(PLACE.folder, "math", "helper.cnx"),
        "c",
      ),
    ).toBe(join(shared.folder, "tests", "math", "helper.c"));
  });
});

describe("the target that cnx is given", () => {
  it.each([
    ["the program's, for tests that name none", {}, "cortex-m7", "cortex-m7"],
    [
      "the host, for a test that names a target outside the matrix",
      { target: "cortex-m4" },
      "cortex-m4",
      "host",
    ],
    [
      "none, for a test about where a target comes from",
      { isGivenTarget: false, target: "atmega328p" },
      "atmega328p",
      undefined,
    ],
  ])("is %s", (_what, changes, target, given) => {
    const test = RunnerTests.test("tests/math/add", changes);
    const [first] = Programs.of(PLACE, [test]).filter(
      (one) => one.target === target,
    );
    expect(CnxLaunch.givenTarget(first)).toBe(given);
  });
});
