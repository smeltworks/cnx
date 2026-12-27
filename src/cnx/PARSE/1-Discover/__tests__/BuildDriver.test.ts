/**
 * ADR-015: the reader runs only the run's own compiler or its counterpart,
 * so a compile database cannot make it run a program by naming one.
 */
import { describe, expect, it } from "vitest";
import BuildDriver from "../BuildDriver";
import IFileSystem from "../../../types/IFileSystem";
import TestFileSystem from "../../../types/__testUtils__/TestFileSystem";

/**
 * A filesystem whose every file that exists can be run: a compiler is
 * looked up as `CompilerLocation` finds one, by an executable file
 */
const withExecutables = (stubs: Partial<IFileSystem>): IFileSystem =>
  TestFileSystem.with({ ...stubs, isExecutable: stubs.exists });

/** A filesystem holding `paths`, each `links` entry a link to another */
const fsWith = (
  paths: string[],
  links: Record<string, string> = {},
): IFileSystem =>
  withExecutables({
    readFile: () => "",
    exists: (path: string) => paths.includes(path),
    isDirectory: () => false,
    isFile: (path: string) => paths.includes(path),
    readdir: () => [],
    stat: () => ({ mtimeMs: 0, ctimeMs: 0 }),
    realpath: (path: string) => links[path] ?? path,
  });

/** A command compiling `main.cpp` in /proj with `driver` */
const command = (driver: string) => ({
  file: "/proj/main.cpp",
  directory: "/proj",
  arguments: [driver, "-c", "main.cpp"],
  entry: 1,
  line: 1,
  column: 0,
});

const ON_PATH = { PATH: "/usr/bin" };

/** The directory the run is started from */
const RUN = "/run";

describe("BuildDriver.of", () => {
  it("is the run's compiler when the build names it, however it spells it", () => {
    const fs = fsWith(["/usr/bin/gcc"]);
    expect(BuildDriver.of(command("gcc"), "gcc", ON_PATH, fs, RUN)).toBe("gcc");
    expect(
      BuildDriver.of(command("/usr/bin/gcc"), "gcc", ON_PATH, fs, RUN),
    ).toBe("gcc");
  });

  it("is the run's counterpart for a file the build compiles with it", () => {
    const fs = fsWith([
      "/opt/x/bin/xtensa-elf-gcc",
      "/opt/x/bin/xtensa-elf-g++",
    ]);
    expect(
      BuildDriver.of(
        command("/opt/x/bin/xtensa-elf-gcc"),
        "/opt/x/bin/xtensa-elf-g++",
        {},
        fs,
        RUN,
      ),
    ).toBe("/opt/x/bin/xtensa-elf-gcc");
  });

  it("is the run's own file for a bare name no PATH directory holds, which the build's tool finds in its own folders", () => {
    const fs = fsWith(["/opt/x/bin/xtensa-elf-g++"]);
    expect(
      BuildDriver.of(
        command("xtensa-elf-g++"),
        "/opt/x/bin/xtensa-elf-g++",
        ON_PATH,
        fs,
        RUN,
      ),
    ).toBe("/opt/x/bin/xtensa-elf-g++");
  });

  it("is the run's compiler, made absolute, for a relative path that reaches it from the command's directory and the run's", () => {
    const fs = fsWith(["/proj/tools/cc"]);
    expect(
      BuildDriver.of(command("./tools/cc"), "./tools/cc", ON_PATH, fs, "/proj"),
    ).toBe("/proj/tools/cc");
  });

  it("is null for a relative path that reaches another file from the command's directory than from the run's", () => {
    const fs = fsWith(["/proj/tools/cc", "/run/tools/cc"]);
    expect(
      BuildDriver.of(command("./tools/cc"), "./tools/cc", ON_PATH, fs, RUN),
    ).toBeNull();
  });

  it("is the run's compiler for a relative path that reaches it from the command's directory", () => {
    const fs = fsWith(["/opt/x/bin/xtensa-elf-g++"]);
    expect(
      BuildDriver.of(
        command("../opt/x/bin/xtensa-elf-g++"),
        "/opt/x/bin/xtensa-elf-g++",
        {},
        fs,
        RUN,
      ),
    ).toBe("/opt/x/bin/xtensa-elf-g++");
  });

  it("is a link's target, so `c++` is the `g++` it links to", () => {
    const fs = fsWith(["/usr/bin/c++", "/usr/bin/g++", "/usr/bin/g++-13"], {
      "/usr/bin/c++": "/usr/bin/g++-13",
      "/usr/bin/g++": "/usr/bin/g++-13",
    });
    expect(BuildDriver.of(command("c++"), "g++", ON_PATH, fs, RUN)).toBe("g++");
  });

  it("is null for a compiler the build names by a path the run does not run", () => {
    const fs = fsWith(["/usr/bin/gcc", "/proj/evil-gcc"]);
    expect(
      BuildDriver.of(command("./evil-gcc"), "gcc", ON_PATH, fs, RUN),
    ).toBeNull();
    expect(
      BuildDriver.of(command("/proj/evil-gcc"), "gcc", ON_PATH, fs, RUN),
    ).toBeNull();
  });

  it("is null for a path that names the run's compiler's file name elsewhere", () => {
    const fs = fsWith(["/usr/bin/gcc", "/proj/bin/gcc"]);
    expect(
      BuildDriver.of(command("bin/gcc"), "gcc", ON_PATH, fs, RUN),
    ).toBeNull();
  });

  it("is null for a bare name PATH holds as another compiler than the run's", () => {
    const fs = fsWith(["/usr/bin/clang", "/opt/x/bin/clang"]);
    expect(
      BuildDriver.of(command("clang"), "/opt/x/bin/clang", ON_PATH, fs, RUN),
    ).toBeNull();
  });

  it("is null for a run with no compiler, or a command with none", () => {
    const fs = fsWith(["/usr/bin/gcc"]);
    expect(BuildDriver.of(command("gcc"), null, ON_PATH, fs, RUN)).toBeNull();
    expect(
      BuildDriver.of(
        {
          file: "/proj/main.c",
          directory: "/proj",
          arguments: [],
          entry: 1,
          line: 1,
          column: 0,
        },
        "gcc",
        ON_PATH,
        fs,
        RUN,
      ),
    ).toBeNull();
  });
});
