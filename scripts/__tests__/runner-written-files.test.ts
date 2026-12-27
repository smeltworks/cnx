/**
 * Unit tests for WrittenFiles: the list of what the last run of every test
 * generated, which the checks of generated files read.
 */
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import Programs from "../runner/Programs";
import type IProgram from "../runner/types/IProgram";
import type ITest from "../runner/types/ITest";
import WrittenFiles from "../runner/WrittenFiles";
import RunnerTests from "./RunnerTests";
import TempPlace from "./TempPlace";

describe("WrittenFiles", () => {
  let temp: TempPlace;

  function test(name: string, changes: Partial<ITest> = {}): ITest {
    return RunnerTests.test(name, changes, temp.place);
  }

  /** Puts files where cnx writes them for a program, as empty files. */
  function generate(program: IProgram, names: readonly string[]): void {
    for (const name of names) {
      temp.write({ [temp.place.nameOf(join(program.output, name))]: "" });
    }
  }

  /** As cnx writes for every program: each `.cnx` file in its language. */
  function generateAll(
    programs: readonly IProgram[],
    sources: (program: IProgram) => readonly string[],
  ): void {
    for (const program of programs) {
      const kinds = program.mode === "cpp" ? ["cpp", "hpp"] : ["c", "h"];
      generate(
        program,
        sources(program).flatMap((source) =>
          kinds.map((kind) => `${source}.${kind}`),
        ),
      );
    }
  }

  function listed(): string[] {
    return temp.read(".cnx/tests/written.txt").split("\n");
  }

  beforeEach(() => {
    temp = new TempPlace({});
  });

  afterEach(() => {
    temp.remove();
  });

  it("lists each test's files from the program that is its home, and no other target's", () => {
    const programs = Programs.of(temp.place, [test("tests/math/add")]);
    generateAll(programs, () => ["math/add.test"]);
    // Whatever the order of the programs: the host's are the first as a rule
    WrittenFiles.record(temp.place, [...programs].reverse());
    expect(listed()).toEqual([
      ".cnx/tests/all-tests-host-c/tests/math/add.test.c",
      ".cnx/tests/all-tests-host-c/tests/math/add.test.h",
      ".cnx/tests/all-tests-host-cpp/tests/math/add.test.cpp",
      ".cnx/tests/all-tests-host-cpp/tests/math/add.test.hpp",
      "",
    ]);
  });

  it("lists the files of a test that names a target from that target's program", () => {
    const programs = Programs.of(temp.place, [
      test("tests/math/add"),
      test("tests/pinned/board", { target: "cortex-m4", modes: ["c"] }),
    ]);
    generateAll(programs, (program) =>
      program.target === "cortex-m4"
        ? ["pinned/board.test"]
        : ["math/add.test"],
    );
    WrittenFiles.record(temp.place, programs);
    expect(listed()).toEqual([
      ".cnx/tests/all-tests-cortex-m4-c/tests/pinned/board.test.c",
      ".cnx/tests/all-tests-cortex-m4-c/tests/pinned/board.test.h",
      ".cnx/tests/all-tests-host-c/tests/math/add.test.c",
      ".cnx/tests/all-tests-host-c/tests/math/add.test.h",
      ".cnx/tests/all-tests-host-cpp/tests/math/add.test.cpp",
      ".cnx/tests/all-tests-host-cpp/tests/math/add.test.hpp",
      "",
    ]);
  });

  it("lists the files of a `.cnx` file that tests include once, from the first program that wrote them", () => {
    const programs = Programs.of(temp.place, [
      test("tests/math/add", { modes: ["c"] }),
      test("tests/own/alone", { modes: ["c"], isAlone: true }),
    ]);
    generateAll(programs, (program) =>
      Programs.isSingle(program)
        ? ["alone.test", "shared"]
        : ["math/add.test", "own/shared"],
    );
    WrittenFiles.record(temp.place, programs);
    expect(listed()).toEqual([
      ".cnx/tests/all-tests-host-c/tests/math/add.test.c",
      ".cnx/tests/all-tests-host-c/tests/math/add.test.h",
      ".cnx/tests/all-tests-host-c/tests/own/shared.c",
      ".cnx/tests/all-tests-host-c/tests/own/shared.h",
      ".cnx/tests/tests.own.alone-host-c/tests/own/alone.test.c",
      ".cnx/tests/tests.own.alone-host-c/tests/own/alone.test.h",
      "",
    ]);
  });

  it("leaves out what cnx wrote for the file that only includes every test", () => {
    const programs = Programs.of(temp.place, [
      test("tests/math/add", { modes: ["c"] }),
    ]);
    generateAll(programs, (program) => ["math/add.test", program.name]);
    WrittenFiles.record(temp.place, programs);
    expect(listed()).toEqual([
      ".cnx/tests/all-tests-host-c/tests/math/add.test.c",
      ".cnx/tests/all-tests-host-c/tests/math/add.test.h",
      "",
    ]);
  });

  it("leaves out what is no generated file, and a program that wrote nothing", () => {
    const programs = Programs.of(temp.place, [
      test("tests/math/add", { modes: ["c"] }),
      test("tests/refused/write", { isError: true }),
    ]);
    const [host] = programs;
    generate(host, ["math/add.test.c", "math/add.test.c.o", "math/notes.txt"]);
    WrittenFiles.record(temp.place, programs);
    expect(listed()).toEqual([
      ".cnx/tests/all-tests-host-c/tests/math/add.test.c",
      "",
    ]);
  });

  it("reads back the files with one of the extensions, each with its source and its include folders", () => {
    const programs = Programs.of(temp.place, [
      test("tests/math/add", { modes: ["c"] }),
      test("tests/own/alone", { modes: ["c"], isAlone: true }),
    ]);
    generateAll(programs, (program) =>
      Programs.isSingle(program) ? ["alone.test"] : ["math/add.test"],
    );
    WrittenFiles.record(temp.place, programs);
    const { root, output } = temp.place;
    const shared = join(output, "all-tests-host-c");
    const single = join(output, "tests.own.alone-host-c");
    expect(WrittenFiles.read(temp.place, ".test.h", ".hpp")).toEqual([
      {
        path: join(shared, "tests/math/add.test.h"),
        source: join(root, "tests/math/add.test.cnx"),
        folders: [
          join(shared, "tests"),
          join(shared, "tests/math"),
          join(root, "tests/math"),
          join(shared, "tests/include"),
          join(root, "tests/include"),
        ],
      },
      {
        path: join(single, "tests/own/alone.test.h"),
        source: join(root, "tests/own/alone.test.cnx"),
        folders: [
          join(single, "tests"),
          join(single, "tests/own"),
          join(root, "tests/own"),
          join(single, "tests/include"),
          join(root, "tests/include"),
        ],
      },
    ]);
  });

  it("reads nothing where no run of every test wrote a list", () => {
    expect(WrittenFiles.read(temp.place, ".c", ".h")).toEqual([]);
  });
});
