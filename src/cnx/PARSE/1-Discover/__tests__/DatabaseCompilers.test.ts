/**
 * ADR-010, E0974: whether cnx may run the compilers a compile database
 * names, decided for every entry before any compiler runs
 */

import { describe, it, expect } from "vitest";
import DatabaseCompilers from "../DatabaseCompilers";
import ToolchainTree from "../__testUtils__/ToolchainTree";
import type ICompileCommand from "../types/ICompileCommand";
import type IFileSystem from "../../../types/IFileSystem";

/** Entry `index` (0-based), compiling `file` in /proj with `args` */
function entry(index: number, ...args: string[]): ICompileCommand {
  return {
    file: `/proj/f${index}.c`,
    directory: "/proj",
    arguments: [...args, "-c", `f${index}.c`],
    entry: index + 1,
    line: index + 2,
    column: 2,
  };
}

/** The judgement of `commands` on `fs`, `cross` naming the run's compiler */
function judge(
  commands: ICompileCommand[],
  fs: IFileSystem,
  cross: string | null = null,
) {
  return DatabaseCompilers.judge(
    commands,
    { cross, database: commands[0]?.arguments[0] ?? null },
    "/proj/compile_commands.json",
    {
      environment: { PATH: "/usr/bin" },
      fs,
      search: ToolchainTree.linux(),
      runDirectory: "/proj",
    },
  );
}

const MACHINE = ToolchainTree.of(
  "/usr/bin/gcc",
  "/usr/bin/g++",
  "/usr/bin/clang",
);

describe("DatabaseCompilers.judge", () => {
  it("runs each entry with the located compiler or its counterpart, and its kept options", () => {
    const judged = judge(
      [entry(0, "gcc", "-DA=1"), entry(1, "g++", "-I", "include")],
      MACHINE,
    );

    expect(judged.refusal).toBeNull();
    expect(judged.compilerPath).toBe("/usr/bin/gcc");
    expect(judged.entries).toEqual([
      { driver: "/usr/bin/gcc", args: ["-DA=1", "f0.c"] },
      { driver: "/usr/bin/g++", args: ["-I", "include", "f1.c"] },
    ]);
  });

  it("judges nothing when the run names no compiler", () => {
    expect(
      DatabaseCompilers.judge([], { cross: null, database: null }, null, {
        environment: {},
        fs: MACHINE,
        search: ToolchainTree.linux(),
        runDirectory: "/proj",
      }),
    ).toEqual({
      compiler: null,
      compilerPath: null,
      entries: [],
      refusal: null,
    });
  });

  it("refuses the database's compiler where no PATH directory or toolchain folder holds it", () => {
    const judged = judge(
      [entry(0, "./fake-gcc")],
      ToolchainTree.of("/proj/fake-gcc"),
    );

    expect(judged.refusal).toEqual({
      sourcePath: "/proj/compile_commands.json",
      line: 2,
      column: 2,
      message:
        "error[E0974]: cnx will not run entry 1 of this compile database: its compiler './fake-gcc' is in no directory on PATH and no known toolchain folder",
      helpText:
        "cnx runs a compiler a compile database names only from a directory on PATH or a build tool's toolchain folder (ADR-010). Put its folder on PATH, or name it with CNX_CROSS_COMPILER, which is your own choice.",
      severity: "error",
    });
  });

  it("refuses the database's compiler when it is found nowhere", () => {
    expect(judge([entry(0, "avr-gcc")], MACHINE).refusal?.message).toBe(
      "error[E0974]: cnx will not run entry 1 of this compile database: its compiler 'avr-gcc' is not found in a directory on PATH or in a known toolchain folder",
    );
  });

  it("leaves a bare name more than one toolchain folder holds to E0516, refusing nothing", () => {
    const pio = `${ToolchainTree.HOME}/.platformio/packages/toolchain-gccarmnoneeabi/bin/arm-none-eabi-gcc`;
    const idf = `${ToolchainTree.HOME}/.espressif/tools/arm/13/arm/bin/arm-none-eabi-gcc`;
    const judged = judge(
      [entry(0, "arm-none-eabi-gcc")],
      ToolchainTree.of(pio, idf),
    );

    expect(judged.refusal).toBeNull();
    expect(judged.compilerPath).toBeNull();
  });

  it("does not hold CNX_CROSS_COMPILER, the user's own choice, to the folder rule", () => {
    const judged = judge(
      [entry(0, "/opt/x/bin/cc")],
      ToolchainTree.of("/opt/x/bin/cc"),
      "/opt/x/bin/cc",
    );

    expect(judged.refusal).toBeNull();
    expect(judged.compilerPath).toBe("/opt/x/bin/cc");
  });

  it("refuses an entry another compiler than the run's builds", () => {
    expect(
      judge([entry(0, "gcc"), entry(1, "clang")], MACHINE).refusal?.message,
    ).toBe(
      "error[E0974]: cnx will not run entry 2 of this compile database: its compiler 'clang' is neither the run's compiler 'gcc' nor its C or C++ counterpart",
    );
  });

  it("refuses every entry when CNX_CROSS_COMPILER names another compiler than the database's", () => {
    const judged = judge([entry(0, "gcc"), entry(1, "gcc")], MACHINE, "clang");

    expect(judged.refusal?.message).toContain("entry 1");
    expect(judged.refusal?.helpText).toContain("1 other entry is refused too.");
  });

  it("refuses, naming it, an option cnx does not know to be safe to run", () => {
    expect(
      judge([entry(0, "gcc"), entry(1, "gcc", "-fplugin=./x.so")], MACHINE)
        .refusal?.message,
    ).toBe(
      "error[E0974]: cnx will not run entry 2 of this compile database: it passes '-fplugin=./x.so', an option cnx does not know to be safe to run",
    );
  });

  it("reports the first refused entry in the database's order, and counts the rest once each", () => {
    const judged = judge(
      [
        entry(0, "gcc"),
        entry(1, "gcc", "@flags.rsp"),
        entry(2, "clang", "@flags.rsp"),
        entry(3, "gcc", "-B/tmp/"),
      ],
      MACHINE,
    );

    expect(judged.refusal?.line).toBe(3);
    expect(judged.refusal?.message).toContain("passes '@flags.rsp'");
    expect(judged.refusal?.helpText).toContain(
      "2 other entries are refused too.",
    );
  });

  it("refuses the run's compiler's own entry once, for where it is", () => {
    const judged = judge(
      [entry(0, "./fake-gcc", "@flags.rsp")],
      ToolchainTree.of("/proj/fake-gcc"),
    );

    expect(judged.refusal?.message).toContain("in no directory on PATH");
    expect(judged.refusal?.helpText).not.toContain("refused too");
  });
});
