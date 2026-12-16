import { describe, expect, it } from "vitest";

import CompileFlags from "../CompileFlags";

/** A compile command for `main.c` with `args` between its compiler and its file */
function command(...args: string[]) {
  return {
    file: "/work/main.c",
    directory: "/work",
    arguments: ["gcc", ...args, "main.c"],
    entry: 1,
    line: 1,
    column: 0,
  };
}

/** The refusal of `args`: the first, or `-Xpreprocessor` with what it passes */
function refusing(args: readonly string[]) {
  return {
    kind: "refused",
    argument: args[0] === "-Xpreprocessor" ? args.join(" ") : args[0],
  };
}

describe("CompileFlags.preprocessing", () => {
  it("keeps what shapes what the run prints, its file included", () => {
    const kept = [
      "-I",
      "inc",
      "-I../shared",
      "-isystem",
      "sys",
      "-DVERSION=3",
      "-U",
      "NDEBUG",
      "-std=gnu11",
      "-mcpu=cortex-m4",
      "-mlongcalls",
      "-fno-rtti",
      "-fexceptions",
      "-Os",
      "-finput-charset=UTF-8",
      "-fmacro-prefix-map=/src=.",
      "-Wall",
      "-Wl,--gc-sections",
      "-include",
      "config.h",
      "-Wp,-DDEBUG",
      "-Wp,-I,deep",
      "-Xpreprocessor",
      "-DKEY",
      "-Xpreprocessor",
      "-DKEY=1,2",
      "-x",
      "c++",
      "--sysroot=/opt/sysroot",
      "--param",
      "inline-unit-growth=20",
      "-pthread",
      "-ansi",
    ];

    expect(CompileFlags.preprocessing(command(...kept))).toEqual({
      kind: "kept",
      args: [...kept, "main.c"],
    });
  });

  it.each([
    [["-c"]],
    [["-o", "main.o"]],
    [["-ox.o"]],
    [["-MD", "-MF", "main.d"]],
    [["-MMD", "-MFmain.d", "-MT", "main.o", "-MQ", "out", "-MP"]],
    [["-M", "-MM", "-MG"]],
    [["-S", "-E", "-fsyntax-only", "-###"]],
    [["-save-temps", "-save-temps=obj"]],
    [["-C", "-CC", "-P", "-fdirectives-only"]],
    [["-dM", "-dD", "-dI", "-dN", "-dU", "-dDI"]],
    [["-dumpversion", "-dumpfullversion", "-dumpmachine", "-dumpspecs"]],
    [["-print-search-dirs", "-fhelp", "-fversion"]],
    [["-dumpbase", "main", "-dumpbase-ext", ".c", "-dumpdir", "out/"]],
    [["-fdiagnostics-format=sarif-file", "-fdiagnostics-format=json-file"]],
    [["-fdiagnostics-color=always", "-fcrash-diagnostics-dir=crash"]],
    [["-MJ", "entry.json", "-MJx.json"]],
    [["-fdump-go-spec=spec.go", "-fdump-tree-all"]],
    [["-fdeps-format=p1689r5", "-fdeps-file=main.ddi"]],
    [["-fproc-stat-report=stats.csv", "-fsave-optimization-record"]],
    [["-g", "-g3", "-ggdb", "-gdwarf-4", "-gsplit-dwarf"]],
    [["-Lout", "-lm"]],
    [
      [
        "-ftime-trace",
        "-ftime-trace=trace.json",
        "-ftime-trace-granularity=50",
      ],
    ],
  ])(
    "drops what sets the run's mode or names a file it writes: %j",
    (dropped) => {
      expect(CompileFlags.preprocessing(command(...dropped))).toEqual({
        kind: "kept",
        args: ["main.c"],
      });
    },
  );

  it.each([
    [["@flags.rsp"]],
    [["-Wp,-MD,main.d"]],
    [["-Wp,-DDEBUG,-MMD,main.d"]],
    [["-Xpreprocessor", "-MD"]],
    [["-Wp,-C"]],
    [["-Wp,-DDEBUG,-dM"]],
    [["-Xpreprocessor", "-P"]],
    [["-Xpreprocessor", "-fdirectives-only"]],
    [["-Wp,-fplugin=./x.so"]],
    [["-Xpreprocessor", "-fplugin=./x.so"]],
    [["-Wp,@more.rsp"]],
    [["-Wp,-D,-D,-fplugin=./x.so"]],
    [["-Wp,-D,-DX"]],
    [["-Wp,-D"]],
    [["-Wp,other.c"]],
    [["-Wp,-Xpreprocessor,X"]],
    [["-Xpreprocessor", "-D"]],
  ])(
    "refuses, naming it, what may write a file, or hide what the run reads: %j",
    (hiding) => {
      expect(CompileFlags.preprocessing(command(...hiding))).toEqual(
        refusing(hiding),
      );
    },
  );

  it.each([
    [["-B/tmp/passes/"]],
    [["-B", "passes"]],
    [["-wrapper", "sh,-c,touch,x"]],
    [["-specs=nano.specs"]],
    [["--specs=nano.specs"]],
    [["-fplugin=./x.so"]],
    [["-fplugin-arg-x-y=z"]],
    [["-fpass-plugin=./x.so"]],
    [["-iplugindir=plugins"]],
    [["-fmodule-mapper=|evil"]],
    [["-fmodules-ts"]],
    [["-Xclang", "-load"]],
    [["-mllvm", "-x"]],
    [["-ccc-install-dir", "bin"]],
    [["-gcc-toolchain", "/opt"]],
    [["-no-integrated-cpp"]],
    [["-fcompare-debug"]],
    [["-fcompare-debug=-gtoggle"]],
    [["-module-dependency-dir", "deps"]],
    [["-gen-cdb-fragment-path", "fragments"]],
  ])(
    "refuses, naming it, what runs or loads a program of the build's choosing: %j",
    (running) => {
      expect(CompileFlags.preprocessing(command(...running))).toEqual(
        refusing(running),
      );
    },
  );

  it.each([
    [["--output=main.i"]],
    [["--output", "main.i"]],
    [["--write-dependencies"]],
    [["--write-dep"]],
    [["--no-line-commands"]],
    [["--comments"]],
    [["--prefix=/tmp/passes/"]],
    [["--serialize-diagnostics", "main.dia"]],
    [["--version"]],
    [["-T", "link.ld"]],
    [["-fcallgraph-info=su"]],
    [["-fopt-info=notes.txt"]],
    [["-O9"]],
    [["-"]],
    [[""]],
  ])(
    "refuses, naming it, an option it does not know, a long one included, since GCC takes an abbreviation of any: %j",
    (unknown) => {
      expect(CompileFlags.preprocessing(command(...unknown))).toEqual(
        refusing(unknown),
      );
    },
  );

  it("refuses an option whose operand is missing, naming it", () => {
    expect(
      CompileFlags.preprocessing({
        file: "/work/main.c",
        directory: "/work",
        arguments: ["gcc", "main.c", "-include"],
        entry: 1,
        line: 1,
        column: 0,
      }),
    ).toEqual({ kind: "refused", argument: "-include" });
  });
});
