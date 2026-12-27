/**
 * A function whose name and parameter list stand inside parentheses, in a C
 * header and in a C++ one: `void (*signal(int number))(int)` declares the
 * function `signal`, which takes an `int`. The list after the parentheses is
 * that of the function it returns a pointer to; read as `signal`'s own, a
 * call was judged by another function's parameters.
 */
import { describe, expect, it } from "vitest";

import HeaderParser from "../../2-Parse/HeaderParser";
import CResolver from "../c/index";
import CppResolver from "../cpp/index";

/** Each symbol `header` declares: its kind, its type and its parameters */
function declared(header: string, language: "C" | "C++"): object[] {
  const { symbols } =
    language === "C"
      ? CResolver.resolve(HeaderParser.parseC(header).syntax!, "api.h", null)
      : CppResolver.resolve(HeaderParser.parseCpp(header).syntax!, "api.hpp");
  return symbols.map((symbol) => ({
    name: symbol.name,
    kind: symbol.kind,
    type: "type" in symbol ? symbol.type : undefined,
    parameters:
      symbol.kind === "function"
        ? (symbol.parameters ?? []).map((parameter) => parameter.name)
        : undefined,
  }));
}

const FUNCTIONS = [
  [
    "returns a pointer to a function",
    "void (*signal(int number, int flags))(int);",
    ["signal", "void (*)(int)", ["number", "flags"]],
  ],
  [
    "defined in the header",
    "static inline void (*handler_of(int number))(int) { return 0; }",
    ["handler_of", "void (*)(int)", ["number"]],
  ],
  [
    "whose returned function returns a pointer",
    "char *(*text_of(int number))(void);",
    ["text_of", "char* (*)(void)", ["number"]],
  ],
  [
    "returns a pointer to an array",
    "int (*row_of(int row, int flags))[3];",
    ["row_of", "int (*)[3]", ["row", "flags"]],
  ],
  [
    "returns a pointer to an array of arrays",
    "int (*grid_of(int page))[3][4];",
    ["grid_of", "int (*)[3][4]", ["page"]],
  ],
  [
    "returns a pointer to a function that returns one",
    "int (*(*chain(int a, int b))(char c))(long d);",
    ["chain", "int (*(*)(char c))(long d)", ["a", "b"]],
  ],
  [
    "with the whole in parentheses",
    "int *((*wrapped(int a, int b))(char));",
    ["wrapped", "int* (*)(char)", ["a", "b"]],
  ],
  [
    "in parentheses that only group it",
    "int *(grouped(int a, int b));",
    ["grouped", "int*", ["a", "b"]],
  ],
] as const;

describe.each(["C", "C++"] as const)(
  "a function in a %s header",
  (language) => {
    it.each(FUNCTIONS)("%s", (_case, header, [name, type, parameters]) => {
      expect(declared(header, language)).toEqual([
        { name, kind: "function", type, parameters },
      ]);
    });

    it("control: a pointer to an array is a variable", () => {
      expect(declared("extern int (*rows)[3];", language)).toMatchObject([
        { name: "rows", kind: "variable" },
      ]);
    });
  },
);

describe("what a C header's name points to", () => {
  it.each([
    ["void (*callback)(int);", "void (*)(int)"],
    ["void (*(*source)(int a))(char);", "void (*(*)(int a))(char)"],
    ["int (*(*rows)(int a))[3];", "int (*(*)(int a))[3]"],
  ])("a variable stays one: %s", (header, type) => {
    expect(declared(`extern ${header}`, "C")).toMatchObject([
      { kind: "variable", type },
    ]);
  });
});

it("a C++ function that returns a reference to an array", () => {
  expect(declared("int (&view(int a))[3];", "C++")).toEqual([
    { name: "view", kind: "function", type: "int (&)[3]", parameters: ["a"] },
  ]);
});
