/**
 * A C header's declaration that the parser cannot read took every
 * declaration behind it with it: the parser's recovery invented the `{` of a
 * function body and read the rest of the header as that body. The `}` that
 * closes an `extern "C"` block ended the header the same way.
 */
import { describe, it, expect } from "vitest";
import HeaderParser from "../../HeaderParser";
import CResolver from "../../../3-Declare/c/index";

/** The kind and name of each symbol a C header declares */
function declared(header: string): string[] {
  return CResolver.resolve(
    HeaderParser.parseC(header).syntax!,
    "h.h",
  ).symbols.map((symbol) => `${symbol.kind} ${symbol.name}`);
}

const BEHIND = "\nunsigned long last(void);\nextern int more;";
const KEPT = ["function last", "variable more"];

describe("a C header's declarations behind one the parser cannot read", () => {
  it.each([
    [
      "a reference, which is C++'s",
      "unsigned int take(int &which);",
      ["function take"],
    ],
    [
      "a reference behind a parameter it reads",
      "unsigned int take(int first, int &which);",
      ["function take"],
    ],
    [
      "GNU C's forward declaration of a parameter",
      "unsigned int take(int count; const int values[count], int count);",
      ["function take"],
    ],
    [
      "a specifier's operand, in the last parameter",
      "int take(int first, _Atomic(8) second);",
      ["function take"],
    ],
    [
      "a specifier's operand, in the first parameter",
      "int take(_Atomic(8) first, int second);",
      ["function take"],
    ],
    ["a variable of a type it does not read", "extern _BitInt(8) small;", []],
    [
      "a pointer to a function",
      "extern int (*take)(int first, _Atomic(8) second);",
      ["function take"],
    ],
    [
      "brackets inside the part it skips",
      "int take(int first, _Atomic(8) second, int (*each)(int values[2]));",
      ["function take"],
    ],
  ])("are kept behind %s", (_what, unreadable, first) => {
    expect(declared(unreadable + BEHIND)).toEqual([...first, ...KEPT]);
  });

  it.each([
    [
      "a body",
      "static int take(int first, _Atomic(8) second) { return first; }",
    ],
    [
      "a body with blocks and statements in it",
      "static int take(int first, _Atomic(8) second) { if (first) { return 1; } return 0; }",
    ],
  ])("are kept behind a definition with %s", (_what, definition) => {
    expect(declared(definition + BEHIND)).toEqual(["function take", ...KEPT]);
  });

  it("are kept behind each of two", () => {
    expect(
      declared(
        "int one(int &which);\nint between(void);\nint two(int &which);" +
          BEHIND,
      ),
    ).toEqual(["function one", "function between", "function two", ...KEPT]);
  });

  it("declares nothing out of the part it skips", () => {
    // `const int values[count]` stands behind the `;` in the brackets
    expect(
      declared("int take(int count; const int values[count], int count);"),
    ).toEqual(["function take"]);
  });

  it("stops at the end of a header that ends inside the declaration", () => {
    expect(declared("int take(int first, _Atomic(8) second")).toEqual([
      "function take",
    ]);
  });

  // NEGATIVE CONTROL -- what the parser's own recovery reads stays as it was
  it.each([
    [
      "an old-style definition",
      "int take(first, second) int first; int second; { return first + second; }",
      ["function take"],
    ],
    [
      "a definition whose body nothing closes",
      "int take(void) { return 1;",
      ["function take"],
    ],
    [
      "a bracket astray in a body nothing closes, and what stands behind it",
      "int take(void) { return 1; ) int after(void);",
      ["function take", "function after"],
    ],
    ["a list with a `)` missing", "int take(int first;", ["function take"]],
    [
      "a token in front of a body",
      "int take(void) 3 { return 1; }",
      ["function take"],
    ],
  ])("reads %s", (_what, header, symbols) => {
    expect(declared(header)).toEqual(symbols);
  });
});

describe('a C header\'s declarations around an `extern "C"` block', () => {
  const OPENS = '#ifdef __cplusplus\nextern "C" {\n#endif\n';
  const CLOSES = "#ifdef __cplusplus\n}\n#endif\n";

  it("are read inside the block and behind it", () => {
    expect(
      declared(`${OPENS}int inside(int value);\n${CLOSES}${BEHIND}`),
    ).toEqual(["function inside", ...KEPT]);
  });

  it("are read in a second block, and between the two", () => {
    expect(
      declared(
        `${OPENS}int inside(void);\n${CLOSES}int between(void);\n${OPENS}int again(void);\n${CLOSES}`,
      ),
    ).toEqual(["function inside", "function between", "function again"]);
  });

  it("are read behind a block with no guard around its brackets", () => {
    expect(declared(`extern "C" {\nint inside(void);\n}${BEHIND}`)).toEqual([
      "function inside",
      ...KEPT,
    ]);
  });

  it("are read behind one in the block that the parser cannot read", () => {
    expect(
      declared(
        `${OPENS}int take(int &which);\nint inside(void);\n${CLOSES}${BEHIND}`,
      ),
    ).toEqual(["function take", "function inside", ...KEPT]);
  });

  it("are read behind the block that closes inside one the parser cannot read", () => {
    // No `;` ends `take`: the `}` is the block's, not the declaration's
    expect(
      declared(
        `extern "C" {\nint take(int first, _Atomic(8) second)\n}${BEHIND}`,
      ),
    ).toEqual(["function take", ...KEPT]);
  });

  // NEGATIVE CONTROL -- C's own `extern`, and a string that is no block's
  it("reads an `extern` declaration as before", () => {
    expect(declared("extern int count;\nextern const char *name;")).toEqual([
      "variable count",
      "variable name",
    ]);
  });
});
