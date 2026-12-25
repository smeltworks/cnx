/** What a compiler's attribute in a C++ header leaves of the declaration it is written on */
import { CharStream, CommonTokenStream } from "antlr4ng";
import { describe, expect, it } from "vitest";

import CppResolver from "../../../3-Declare/cpp";
import HeaderParser from "../../HeaderParser";
import SymbolTable from "../../../3-Declare/SymbolTable";
import { CPP14Lexer } from "../grammar/CPP14Lexer";
import HeaderAttributes from "../HeaderAttributes";

/** What a C++ header declares: each symbol's kind, name and type, and each class's fields */
function declared(header: string): string[] {
  const { syntax } = HeaderParser.parseCpp(header);
  if (syntax === null) throw new Error("the header did not parse");
  const table = new SymbolTable();
  const { symbols } = CppResolver.resolve(syntax, "api.hpp", table);
  return symbols.map((symbol) => {
    const fields = table.getStructFields(symbol.name);
    return [
      symbol.kind,
      symbol.name,
      "type" in symbol ? symbol.type : undefined,
      fields && `{ ${[...fields.keys()].join(", ")} }`,
    ]
      .filter((part) => part !== undefined)
      .join(" ");
  });
}

describe("a C++ header's declaration", () => {
  it.each([
    [
      "a class, before its name",
      "struct __attribute__((packed)) Message { int kind; int value; };",
      "struct Message { int kind; int value; };",
    ],
    [
      "a class, behind its body",
      "struct Message { int kind; } __attribute__((packed));",
      "struct Message { int kind; };",
    ],
    [
      "a field",
      "struct Pair { int first __attribute__((unused)); int second; };",
      "struct Pair { int first; int second; };",
    ],
    [
      "a field, with brackets of its own",
      "struct Pair { int first __attribute__((aligned(alignof(int)))); int second; };",
      "struct Pair { int first; int second; };",
    ],
    [
      "a method",
      'class Port { public: __attribute__((deprecated("open(1)"))) void open(); void open(int baud); };',
      "class Port { public: void open(); void open(int baud); };",
    ],
    [
      "a typedef",
      "typedef __attribute__((unused)) void result_t;",
      "typedef void result_t;",
    ],
    [
      "a function",
      "void fail(int code) __attribute__((noreturn)); int next();",
      "void fail(int code); int next();",
    ],
    [
      "a parameter",
      "int sum(int a __attribute__((unused)), __attribute__((unused)) int b);",
      "int sum(int a, int b);",
    ],
    [
      "a variable",
      "extern int count __attribute__((weak));",
      "extern int count;",
    ],
    [
      "one spelled otherwise",
      "struct __declspec(align(4)) Pair { int first __attribute((unused)); };",
      "struct Pair { int first; };",
    ],
    [
      "the header's first token",
      "__attribute__((cold)) int slow(int code);",
      "int slow(int code);",
    ],
  ])("is read as without the attribute on %s", (_place, written, without) => {
    expect(declared(without).length).toBeGreaterThan(0);
    expect(declared(written)).toEqual(declared(without));
  });

  it("is the first the parser reads behind an attribute", () => {
    const header = CharStream.fromString("__attribute__((cold)) int slow();");
    const stream = new CommonTokenStream(new CPP14Lexer(header));
    HeaderAttributes.hide(stream);
    expect(stream.LT(1)?.text).toBe("int");
  });

  it("is kept behind an attribute whose brackets do not close", () => {
    expect(declared("int first; int second __attribute__((unused;")).toContain(
      "variable first int",
    );
  });

  it.each([
    ["[[nodiscard]] int read();", "function read int"],
    ["int attribute(int code);", "function attribute int"],
  ])("is no attribute itself: %s", (header, symbol) => {
    expect(declared(header)).toEqual([symbol]);
  });
});
