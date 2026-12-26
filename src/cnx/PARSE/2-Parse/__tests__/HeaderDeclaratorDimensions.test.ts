/** The sizes 1.2 records for what a C or C++ header's declarator declares */
import { describe, expect, it } from "vitest";
import HeaderParser from "../HeaderParser";

/** The first declarator's sizes, as each language's lowering reads them */
const LANGUAGES = {
  C: (header: string) => {
    const declared = HeaderParser.parseC(header).syntax?.declarations[0];
    return declared?.kind === "declaration"
      ? declared.declarators?.[0]?.arrayDimensions
      : undefined;
  },
  "C++": (header: string) => {
    const declared = HeaderParser.parseCpp(header).syntax?.declarations[0];
    return declared?.kind === "simple"
      ? declared.declarators?.[0]?.arrayDimensions
      : undefined;
  },
};

describe.each(["C", "C++"] as const)("a %s declarator's sizes", (language) => {
  it.each([
    ["int values[2][3];", [2, 3]],
    ["int (values[4]);", [4]],
    ["int (*grid)[3];", [3]],
    ["int (*hooks[2])(int n);", [2]],
  ])("are its arrays': %s", (header, dimensions) => {
    expect(LANGUAGES[language](header)).toEqual(dimensions);
  });

  // `address[6]` was the hook's size too, so a call through it had no type
  it.each([
    ["int (*hook)(const char address[6], int n);", []],
    ["int (*hooks[2])(const char address[6], int n);", [2]],
    ["int (*hook)(int (*grid)[3]);", []],
    ["int read(const char address[6]);", []],
    ["int (*(*make)(int values[5]))(char name[8]);", []],
  ])("are none of its parameters': %s", (header, dimensions) => {
    expect(LANGUAGES[language](header)).toEqual(dimensions);
  });
});
