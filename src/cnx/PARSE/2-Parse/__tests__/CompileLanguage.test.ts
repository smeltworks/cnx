import { describe, expect, it } from "vitest";
import CompileLanguage from "../CompileLanguage";

/** An entry compiling `file` with `args` after the compiler */
function entry(file: string, ...args: string[]) {
  return {
    file,
    directory: "/p",
    arguments: ["cc", ...args, "-c", file],
    entry: 1,
    line: 1,
    column: 0,
  };
}

describe("CompileLanguage", () => {
  it.each([
    ["a .c file a C driver compiles", entry("/p/a.c"), "/usr/bin/gcc", true],
    ["a .c file a C++ driver compiles", entry("/p/a.c"), "/usr/bin/g++", false],
    ["a .c file c++ compiles", entry("/p/a.c"), "c++", false],
    [
      "a .c file a cross C++ driver compiles",
      entry("/p/a.c"),
      "xtensa-esp32-elf-g++",
      false,
    ],
    ["a .cpp file a C driver compiles", entry("/p/a.cpp"), "gcc", false],
    ["a .C file", entry("/p/a.C"), "gcc", false],
    ["-x c over a .cpp file", entry("/p/a.cpp", "-x", "c"), "gcc", true],
    ["-xc over a C++ driver", entry("/p/a.cc", "-xc"), "g++", true],
    ["-x c++ over a .c file", entry("/p/a.c", "-x", "c++"), "gcc", false],
    ["the last -x", entry("/p/a.c", "-x", "c", "-x", "c++"), "gcc", false],
    [
      "-x none, which leaves the extension",
      entry("/p/a.c", "-x", "c++", "-x", "none"),
      "gcc",
      true,
    ],
    ["-x c-header", entry("/p/a.h", "-x", "c-header"), "gcc", true],
    [
      "-x with nothing after it",
      {
        file: "/p/a.c",
        directory: "/p",
        arguments: ["gcc", "-x"],
        entry: 1,
        line: 1,
        column: 0,
      },
      "gcc",
      false,
    ],
  ])("decides %s", (_what, command, driver, inC) => {
    expect(CompileLanguage.isC(command, driver)).toBe(inC);
  });
});
