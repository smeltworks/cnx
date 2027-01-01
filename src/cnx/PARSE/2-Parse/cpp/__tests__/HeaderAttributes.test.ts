/** What a compiler's attribute in a C++ header leaves of the declaration it is written on */
import { CharStream, CommonTokenStream, Token } from "antlr4ng";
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

/** The tokens the parser reads of a header, once its attributes are hidden */
function read(header: string): string {
  const lexer = new CPP14Lexer(CharStream.fromString(header));
  const stream = new CommonTokenStream(lexer);
  HeaderAttributes.hide(stream);
  const texts: string[] = [];
  while (stream.LA(1) !== Token.EOF) {
    texts.push(stream.LT(1)?.text ?? "");
    stream.consume();
  }
  return texts.join(" ");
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

  it.each([
    [
      "a function",
      'int first(int code) @("real_first"); int next();',
      "int first(int code); int next();",
    ],
    [
      "a variable",
      'extern int count @("real_count"); int next();',
      "extern int count; int next();",
    ],
    [
      "a function, in front of its attribute",
      'int first(int code) @("real_first") __attribute__((cold)); int next();',
      "int first(int code); int next();",
    ],
    [
      "a function, behind its attribute",
      'int first(int code) __attribute__((cold)) @("real_first"); int next();',
      "int first(int code); int next();",
    ],
    [
      "a function, in two string literals",
      'int first(int code) @("" "real_first"); int next();',
      "int first(int code); int next();",
    ],
  ])(
    "is read as without the assembler label behind %s",
    (_place, written, without) => {
      expect(declared(without)).toHaveLength(2);
      for (const word of ["asm", "__asm__", "__asm"]) {
        expect(declared(written.replaceAll("@", word))).toEqual(
          declared(without),
        );
      }
    },
  );

  it.each([
    ["__attribute__((cold)) int slow();", "int slow ( ) ;"],
    ["int slow() __attribute__((cold));", "int slow ( ) ;"],
    // One without brackets, as a header writes that defines the word as nothing
    ["int __attribute__ slow(void);", "int __attribute__ slow ( void ) ;"],
    ["int a __attribute__", "int a __attribute__"],
    // One whose brackets do not close hides nothing behind it
    ["int a __attribute__((x; int b;", "int a __attribute__ ( ( x ; int b ;"],
    // Assembly that is a statement or a declaration of its own stays
    ['asm("nop"); int next();', 'asm ( "nop" ) ; int next ( ) ;'],
    ['int a; asm("nop");', 'int a ; asm ( "nop" ) ;'],
    ['void wait() { asm("nop"); }', 'void wait ( ) { asm ( "nop" ) ; }'],
    ['void wait() { } asm("nop");', 'void wait ( ) { } asm ( "nop" ) ;'],
    // A directive's line is not what stands in front of it
    ['int a;\n#define WAIT 1\nasm("nop");', 'int a ; asm ( "nop" ) ;'],
    // A label without brackets, or whose brackets do not close
    ["int a asm;", "int a asm ;"],
    ['int a asm("x"; int b;', 'int a asm ( "x" ; int b ;'],
  ])("is all the parser reads of %s", (header, tokens) => {
    expect(read(header)).toBe(tokens);
  });

  it.each([
    ["[[nodiscard]] int read();", "function read int"],
    ["int attribute(int code);", "function attribute int"],
  ])("is no attribute itself: %s", (header, symbol) => {
    expect(declared(header)).toEqual([symbol]);
  });
});
