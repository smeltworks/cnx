/**
 * Unit tests for TestList: the tests of a place as their markers and the list
 * of the tests that are alone declare them, and the tests that declare
 * themselves wrongly.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TestList from "../runner/TestList";
import type ITest from "../runner/types/ITest";
import TargetMatrix from "../TargetMatrix";
import TempPlace from "./TempPlace";
import TestSources from "./TestSources";

const MATRIX = new TargetMatrix(NodeFileSystem.instance);

describe("TestList", () => {
  let temp: TempPlace;

  function listOf(files: Readonly<Record<string, string>>): TestList {
    temp.write(files);
    return new TestList(temp.place, MATRIX);
  }

  /** The one test of a place that has this source. */
  function testOf(source: string, alone = ""): ITest {
    const list = listOf({
      "tests/one/only.test.cnx": source,
      "tests/alone.txt": alone,
    });
    const tests = list.at(temp.place.folder);
    expect(tests).toHaveLength(1);
    return tests[0];
  }

  beforeEach(() => {
    temp = new TempPlace({});
  });

  afterEach(() => {
    temp.remove();
  });

  it("finds the tests below a folder, at any depth, in the order of their paths", () => {
    const list = listOf({
      "tests/b/second.test.cnx": TestSources.compiled("Second"),
      "tests/a/deep/er/first.test.cnx": TestSources.compiled("First"),
      "tests/a/helper.cnx": TestSources.compiled("Helper"),
      "tests/a/first.expected.c": "",
      "tests/top.test.cnx": TestSources.compiled("Top"),
    });
    expect(
      list.at(temp.place.folder).map((test) => temp.place.nameOf(test.path)),
    ).toEqual([
      "tests/a/deep/er/first.test.cnx",
      "tests/b/second.test.cnx",
      "tests/top.test.cnx",
    ]);
    expect(
      list.at(temp.at("tests/a")).map((test) => temp.place.nameOf(test.path)),
    ).toEqual(["tests/a/deep/er/first.test.cnx"]);
  });

  it("takes the path of one test for that test, and a path where nothing is for no test", () => {
    const list = listOf({
      "tests/a/first.test.cnx": TestSources.compiled("First"),
      "tests/a/second.test.cnx": TestSources.compiled("Second"),
    });
    expect(
      list.at(temp.at("tests/a/second.test.cnx")).map((test) => test.path),
    ).toEqual([temp.at("tests/a/second.test.cnx")]);
    expect(list.at(temp.at("tests/gone"))).toEqual([]);
  });

  it("gives the files of one test: the test and its `.expected` files that are there", () => {
    listOf({
      "tests/a/first.test.cnx": "",
      "tests/a/first.expected.c": "",
      "tests/a/first.expected.hpp": "",
      "tests/a/first.expected.error": "",
      "tests/a/second.expected.c": "",
    });
    expect(TestList.filesAt(temp.at("tests/a/first.test.cnx"))).toEqual(
      ["first.test.cnx", "first.expected.c", "first.expected.hpp"].map((name) =>
        temp.at(`tests/a/${name}`),
      ),
    );
  });

  it("reads a test with no marker as one for C and C++ that is compiled for the matrix", () => {
    expect(testOf(TestSources.compiled("Plain"))).toEqual({
      path: temp.at("tests/one/only.test.cnx"),
      modes: ["c", "cpp"],
      target: null,
      isGivenTarget: true,
      isError: false,
      isExecuted: false,
      isCompiled: true,
      isAlone: false,
      run: null,
      links: [],
      xfails: [],
      markerProblem: null,
    });
  });

  it.each<readonly [string, Partial<ITest>]>([
    ["// test-c-only", { modes: ["c"] }],
    ["// test-cpp-only", { modes: ["cpp"] }],
    ["// test-error", { isError: true }],
    ["// test-transpile-only", { isCompiled: false }],
    [
      "// test-no-target\n#pragma target atmega328p",
      { isGivenTarget: false, target: "atmega328p" },
    ],
    ["// test-no-target", { isGivenTarget: false, target: null }],
    ["#pragma target cortex-m4", { target: "cortex-m4" }],
    ["#pragma target host", { target: "host" }],
    [
      '// test-target-xfail: atmega328p host cpp #12 "is too large"',
      {
        xfails: [
          {
            target: "atmega328p",
            mode: "cpp",
            issue: 12,
            expect: "is too large",
          },
          { target: "host", mode: "cpp", issue: 12, expect: "is too large" },
        ],
      },
    ],
    [
      "// test-target-xfail: cortex-m7 #7",
      { xfails: [{ target: "cortex-m7", issue: 7 }] },
    ],
  ])("reads `%s`", (marker, declared) => {
    expect(
      testOf(`${marker}\n${TestSources.compiled("Marked")}`),
    ).toMatchObject(declared);
  });

  it("reads the hand-written files that a test's program is linked with, beside the test", () => {
    const marked = testOf(
      `// test-link: one.c  two.c\n// test-link: sub/three.cpp\n${TestSources.compiled("Linked")}`,
    );
    expect(marked.links).toEqual(
      ["one.c", "two.c", "sub/three.cpp"].map((link) =>
        temp.at(`tests/one/${link}`),
      ),
    );
  });

  it("reads an executed test's run function, which the global main calls", () => {
    expect(testOf(TestSources.executed("Sums"))).toMatchObject({
      isExecuted: true,
      run: "runSums",
    });
  });

  it("knows the tests that alone.txt lists, whatever its comments and empty lines", () => {
    const list = listOf({
      "tests/own/alone.test.cnx": TestSources.withMain(),
      "tests/own/shared.test.cnx": TestSources.compiled("Shared"),
      "tests/alone.txt":
        "# why it is alone\n\n  tests/own/alone.test.cnx  # and here\n",
    });
    expect(
      list
        .at(temp.place.folder)
        .map((test) => [temp.place.nameOf(test.path), test.isAlone]),
    ).toEqual([
      ["tests/own/alone.test.cnx", true],
      ["tests/own/shared.test.cnx", false],
    ]);
  });

  it("names each file that the list of the tests that are alone names and that is not there", () => {
    const list = listOf({
      "tests/own/here.test.cnx": TestSources.withMain(),
      "tests/alone.txt":
        "tests/own/gone.test.cnx\ntests/own/here.test.cnx\ntests/own/lost.test.cnx\n",
    });
    expect(list.problems).toEqual([
      {
        path: null,
        message:
          "tests/alone.txt names tests/own/gone.test.cnx, and there is no such file",
      },
      {
        path: null,
        message:
          "tests/alone.txt names tests/own/lost.test.cnx, and there is no such file",
      },
    ]);
  });

  it("has nothing against a list of the tests that are alone whose files are all there", () => {
    const list = listOf({
      "tests/own/here.test.cnx": TestSources.withMain(),
      "tests/alone.txt": "tests/own/here.test.cnx\n",
    });
    expect(list.problems).toEqual([]);
  });

  it.each([
    ["no issue", "// test-target-xfail: atmega328p", "must name targets"],
    [
      "a target that the catalog does not have",
      "// test-target-xfail: no-such-board #1",
      "names 'no-such-board', which is not a catalog target",
    ],
  ])(
    "says what is wrong with a marker of where a test must fail with %s",
    (_what, marker, why) => {
      const test = testOf(`${marker}\n`);
      expect(test.markerProblem).toContain(why);
      expect(test.xfails).toEqual([]);
      expect(TestList.problemOf(test)).toEqual([
        { path: test.path, message: test.markerProblem },
      ]);
    },
  );
});

describe("TestList.problemOf", () => {
  let temp: TempPlace;

  /** What is wrong with the one test of a place, as a line says it. */
  function problemsOf(
    source: string,
    files: Readonly<Record<string, string>> = {},
    alone = "",
  ): string[] {
    temp.write({
      "tests/one/only.test.cnx": source,
      "tests/alone.txt": alone,
      ...files,
    });
    const [test] = new TestList(temp.place, MATRIX).at(temp.place.folder);
    return TestList.problemOf(test).map((problem) => {
      expect(problem.path).toBe(test.path);
      return problem.message;
    });
  }

  beforeEach(() => {
    temp = new TempPlace({});
  });

  afterEach(() => {
    temp.remove();
  });

  it.each([
    ["an executed test with a run function", TestSources.executed("Sums")],
    ["a test that is only compiled", TestSources.compiled("Plain")],
    ["a test that cnx must refuse", TestSources.refused("Write")],
  ])("has nothing against %s", (_what, source) => {
    expect(problemsOf(source)).toEqual([]);
  });

  it("has nothing against a test that cnx must refuse and its .expected.error", () => {
    expect(
      problemsOf(TestSources.refused("Write"), {
        "tests/one/only.expected.error": "4:4 an error\n",
      }),
    ).toEqual([]);
  });

  it("names the generated code that an error test has `.expected` files for", () => {
    expect(
      problemsOf(TestSources.refused("Write"), {
        "tests/one/only.expected.c": "",
        "tests/one/only.expected.hpp": "",
      }),
    ).toEqual(["is an error test, but has only.expected.c, only.expected.hpp"]);
  });

  it("fails an .expected.error beside a test that is not `// test-error`", () => {
    expect(
      problemsOf(TestSources.compiled("Plain"), {
        "tests/one/only.expected.error": "4:4 an error\n",
      }),
    ).toEqual(["has an .expected.error, but not `// test-error`"]);
  });

  it("fails a test that is not compiled and that alone.txt does not list", () => {
    expect(
      problemsOf(`// test-transpile-only\n${TestSources.compiled("Plain")}`),
    ).toEqual(["is `// test-transpile-only`, but is not in alone.txt"]);
  });

  it("has nothing against a test that is not compiled and that alone.txt lists", () => {
    expect(
      problemsOf(
        `// test-transpile-only\n${TestSources.compiled("Plain")}`,
        {},
        "tests/one/only.test.cnx\n",
      ),
    ).toEqual([]);
  });

  it("has nothing against a test that cnx must refuse and that says it is not compiled", () => {
    expect(
      problemsOf(`// test-transpile-only\n${TestSources.refused("Write")}`),
    ).toEqual([]);
  });

  it("fails a test with a `main` that alone.txt does not list", () => {
    expect(problemsOf(TestSources.withMain())).toEqual([
      "has a `main`, but is not in alone.txt",
    ]);
  });

  it("has nothing against a test with a `main` that alone.txt lists", () => {
    expect(
      problemsOf(TestSources.withMain(), {}, "tests/one/only.test.cnx\n"),
    ).toEqual([]);
  });

  it("fails an executed test that is alone and has no `main`", () => {
    expect(
      problemsOf(TestSources.executed("Sums"), {}, "tests/one/only.test.cnx\n"),
    ).toEqual(["is executed alone, so it needs a `main`"]);
  });

  it("has nothing against a test that is alone, is not executed and has no `main`", () => {
    expect(
      problemsOf(
        TestSources.compiled("Plain"),
        {},
        "tests/one/only.test.cnx\n",
      ),
    ).toEqual([]);
  });

  it("fails `// test-execution` with no run function", () => {
    expect(
      problemsOf(`// test-execution\n${TestSources.compiled("Plain")}`),
    ).toEqual(["is `// test-execution`, but has no `u32 run...()` function"]);
  });

  it("fails a run function with no `// test-execution`", () => {
    expect(
      problemsOf(
        TestSources.executed("Sums").replace("// test-execution\n", ""),
      ),
    ).toEqual(["has runSums(), but is not `// test-execution`"]);
  });
});
