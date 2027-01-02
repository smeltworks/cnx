/**
 * GNU C's `__typeof__` and `typeof` take a type name as well as an
 * expression. The C grammar read an expression alone, and `typeof` as a
 * name, so the parser gave up inside the brackets and its recovery dropped
 * every declaration of the header behind the first one written so.
 */
import { describe, it, expect } from "vitest";
import { CharStream } from "antlr4ng";
import HeaderParser from "../../HeaderParser";
import CResolver from "../../../3-Declare/c/index";
import TypeofWord from "../TypeofWord";

describe("TypeofWord.hasBracketBehind", () => {
  it.each(["(int) count;", " (int) count;", "\n\t(limit)", "/* of */ (int)"])(
    "finds the bracket of %j",
    (behind) => {
      expect(TypeofWord.hasBracketBehind(CharStream.fromString(behind))).toBe(
        true,
      );
    },
  );

  // NEGATIVE CONTROL -- a name's end, a longer name, and the header's end
  it.each([";", " = 3;", "s(int)", "_unqual(int)", " total (", ""])(
    "finds none in %j",
    (behind) => {
      expect(TypeofWord.hasBracketBehind(CharStream.fromString(behind))).toBe(
        false,
      );
    },
  );
});

/** Each symbol a C header declares: its kind, name, type and parameter types */
function declared(header: string): unknown[][] {
  return CResolver.resolve(
    HeaderParser.parseC(header).syntax!,
    "h.h",
  ).symbols.map((symbol) => [
    symbol.kind,
    symbol.name,
    ...("type" in symbol ? [symbol.type] : []),
    ...("parameters" in symbol && symbol.parameters
      ? [symbol.parameters.map((parameter) => parameter.type)]
      : []),
  ]);
}

const LAST = ["function", "last", "unsigned long"];

describe("a C header's declaration behind one whose type is a typeof", () => {
  it.each([
    [
      "a type name",
      "unsigned int take(__typeof__(int) which);",
      ["function", "take", "unsigned int", ["__typeof__(int)"]],
    ],
    [
      "a pointer's type name, its words kept apart",
      "unsigned int take(__typeof__(unsigned char *) bytes);",
      ["function", "take", "unsigned int", ["__typeof__(unsigned char*)"]],
    ],
    [
      "the keyword's short spelling",
      "unsigned int take(__typeof(long) which);",
      ["function", "take", "unsigned int", ["__typeof(long)"]],
    ],
    [
      "GNU C's `typeof`",
      "unsigned int take(typeof(int) which);",
      ["function", "take", "unsigned int", ["typeof(int)"]],
    ],
    [
      "a variable's type",
      "extern __typeof__(unsigned long) total;",
      ["variable", "total", "__typeof__(unsigned long)"],
    ],
    [
      "a variable's `typeof`",
      "extern typeof(unsigned long) total;",
      ["variable", "total", "typeof(unsigned long)"],
    ],
    [
      "C23's `typeof_unqual`",
      "extern typeof_unqual(const unsigned long) total;",
      ["variable", "total", "typeof_unqual(const unsigned long)"],
    ],
    [
      "GNU C's `__typeof_unqual__`",
      "extern __typeof_unqual__(const unsigned long) total;",
      ["variable", "total", "__typeof_unqual__(const unsigned long)"],
    ],
    [
      "its short spelling",
      "extern __typeof_unqual(const unsigned long) total;",
      ["variable", "total", "__typeof_unqual(const unsigned long)"],
    ],
    [
      "a `typeof` with a comment in front of its bracket",
      "extern typeof /* of */ (unsigned long) total;",
      ["variable", "total", "typeof(unsigned long)"],
    ],
    [
      "a `typeof` of an expression",
      "extern typeof(1UL + 1UL) total;",
      ["variable", "total", "typeof(1UL+1UL)"],
    ],
    [
      "a typedef of a function pointer's type name",
      "typedef __typeof__(int (*)(void)) hook_t;",
      ["type", "hook_t", "__typeof__(int(*)(void))"],
    ],
  ])("reads both, the first of %s", (_what, first, symbol) => {
    expect(declared(`${first}\nunsigned long last(void);`)).toEqual([
      symbol,
      LAST,
    ]);
  });

  // NEGATIVE CONTROL -- an expression's type, which the grammar read before
  it("reads both, the first of an expression", () => {
    expect(
      declared(
        "unsigned int take(__typeof__(1 + 1) which);\nunsigned long last(void);",
      ),
    ).toEqual([
      ["function", "take", "unsigned int", ["__typeof__(1+1)"]],
      LAST,
    ]);
  });
});

// Under -std=c99 `typeof` and `typeof_unqual` are names like any other, and
// stay names wherever no operand in brackets follows them as a type. Each
// header here is one a C99 compiler takes
describe("a C header that uses typeof as a name", () => {
  it.each([
    ["a variable", "extern int typeof;", [["variable", "typeof", "int"]]],
    [
      "a function",
      "int typeof(int value);",
      [["function", "typeof", "int", ["int"]]],
    ],
    [
      "a function whose parameter has no name",
      "int typeof(int);",
      [["function", "typeof", "int", ["int"]]],
    ],
    [
      "a function that returns a pointer, a calling convention in front of its name",
      "int *__stdcall typeof(int value);",
      [["function", "typeof", "int*", ["int"]]],
    ],
    [
      "a function that returns a pointer, a qualifier in front of its name",
      "int *const typeof(void);",
      [["function", "typeof", "int*"]],
    ],
    // A call of it is an expression the parser does not read. The body's
    // recovery stays inside the body
    [
      "a function, and a call of it in a body",
      "int typeof(int value); static inline int twice(int code) { return typeof(code) + typeof(code); }",
      [
        ["function", "typeof", "int", ["int"]],
        ["function", "twice", "int", ["int"]],
      ],
    ],
    [
      "a member, and a call of it in a body",
      "struct ops { int (*typeof)(int code); }; static inline int through(struct ops *ops) { return ops->typeof(1) + (*ops).typeof(2); }",
      [
        ["struct", "ops"],
        ["function", "through", "int", ["ops*"]],
      ],
    ],
    [
      "a typedef, and a pointer to a function that returns it",
      "typedef int typeof; extern typeof (*handler)(void);",
      [
        ["type", "typeof", "int"],
        ["variable", "handler", "typeof (*)(void)"],
      ],
    ],
    // GNU C reads a parameter with no name here, of the type `limit` has.
    // Both fit the grammar, which takes the parameter with a name
    [
      "a typedef, and a parameter of it in brackets",
      "typedef int typeof; int take(typeof(limit));",
      [
        ["type", "typeof", "int"],
        ["function", "take", "int", ["typeof"]],
      ],
    ],
    [
      "a typedef, and a variable of it",
      "typedef int typeof; extern typeof total;",
      [
        ["type", "typeof", "int"],
        ["variable", "total", "typeof"],
      ],
    ],
    [
      "a typedef named typeof_unqual, a function's result and parameter",
      "typedef int typeof_unqual; typeof_unqual counted(typeof_unqual by);",
      [
        ["type", "typeof_unqual", "int"],
        ["function", "counted", "typeof_unqual", ["typeof_unqual"]],
      ],
    ],
  ])("reads %s", (_what, header, symbols) => {
    expect(declared(`${header}\nunsigned long last(void);`)).toEqual([
      ...symbols,
      LAST,
    ]);
  });
});

// `getText()` joined the words of an operand in brackets into one
describe("a type specifier with an operand in brackets", () => {
  it("keeps the operand's words apart in a variable's and a parameter's type", () => {
    expect(
      declared(
        "extern _Atomic(unsigned int) ticks;\nunsigned int take(_Atomic(unsigned int) which);",
      ),
    ).toEqual([
      ["variable", "ticks", "_Atomic(unsigned int)"],
      ["function", "take", "unsigned int", ["_Atomic(unsigned int)"]],
    ]);
  });
});
