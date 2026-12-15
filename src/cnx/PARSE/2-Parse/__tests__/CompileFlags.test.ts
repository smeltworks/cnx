import { describe, expect, it } from "vitest";

import CompileFlags from "../CompileFlags";

/** A compile command for `main.c` with `args` between its compiler and its file */
function command(...args: string[]) {
  return {
    file: "/work/main.c",
    directory: "/work",
    arguments: ["gcc", ...args, "main.c"],
  };
}

describe("CompileFlags.preprocessing", () => {
  it("keeps every argument but the compiler's, its file's included", () => {
    const kept = [
      "-I",
      "inc",
      "-DVERSION=3",
      "-std=gnu11",
      "-mcpu=cortex-m4",
      "--specs=nano.specs",
      "-include",
      "config.h",
      "-Wp,-DDEBUG",
      "-Xpreprocessor",
      "-DKEY",
      "-x",
      "c++",
    ];

    expect(CompileFlags.preprocessing(command(...kept))).toEqual([
      ...kept,
      "main.c",
    ]);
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
  ])(
    "drops what sets the run's mode or names a file it writes: %j",
    (dropped) => {
      expect(CompileFlags.preprocessing(command(...dropped))).toEqual([
        "main.c",
      ]);
    },
  );

  it.each([
    [["@flags.rsp"]],
    [["-Wp,-MD,main.d"]],
    [["-Wp,-DDEBUG,-MMD,main.d"]],
    [["-Xpreprocessor", "-MD"]],
  ])(
    "is null for what may write a file, or hide what the run reads: %j",
    (hiding) => {
      expect(CompileFlags.preprocessing(command(...hiding))).toBeNull();
    },
  );
});
