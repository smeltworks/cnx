import { CharStream, CommonToken, CommonTokenStream } from "antlr4ng";
import { describe, expect, it } from "vitest";
import AssemblyStart from "../AssemblyStart";
import { CLexer } from "../grammar/CLexer";

/** An `AssemblyStart` that has read each token of `front`, comments and white space too */
function behind(front: string): AssemblyStart {
  const start = new AssemblyStart();
  for (const token of new CLexer(CharStream.fromString(front)).getAllTokens()) {
    start.read(token);
  }
  return start;
}

/** Whether the word `asm` is the keyword with `front` in front of it and `behindWord` behind it */
function isKeyword(front: string, behindWord: string): boolean {
  const characters = CharStream.fromString("asm" + behindWord);
  characters.seek(3);
  return behind(front).isKeyword(characters);
}

/** The symbolic name of each token the C lexer gives the parser for `source` */
function tokenNames(source: string): (string | null)[] {
  const stream = new CommonTokenStream(
    new CLexer(CharStream.fromString(source)),
  );
  stream.fill();
  return stream
    .getTokens()
    .filter((token) => token.channel === 0 && token.type !== -1)
    .map((token) => CLexer.symbolicNames[token.type]);
}

describe("AssemblyStart", () => {
  it.each([
    ["a template", '("nop")'],
    ["a space and a template", ' ("nop")'],
    ["a template on the next line", '\n(\n\t"nop")'],
    ["a comment and a template", '/* wait */(/* one cycle */"nop")'],
    ["a comment with a star in it and a template", '/* wait * once */("nop")'],
    ["a comment to the line's end and a template", '// wait\n(// now\n"nop")'],
    ["an empty comment and a qualifier", '/**/volatile("nop")'],
    ["volatile", ' volatile("nop")'],
    ["__volatile", ' __volatile("nop")'],
    ["__volatile__", ' __volatile__("nop")'],
    ["inline", ' inline("nop")'],
    ["__inline", ' __inline("nop")'],
    ["__inline__", ' __inline__("nop")'],
    ["goto", ' goto("jmp %l0" : : : : done)'],
    ["two qualifiers", ' volatile inline("nop")'],
    ["a qualifier, a comment and a template", ' volatile /* now */ ("nop")'],
    ["a qualifier and a template that is a macro", " volatile(TEMPLATE)"],
  ])("the keyword has %s behind it", (_what, behindWord) => {
    expect(isKeyword("", behindWord)).toBe(true);
  });

  it.each([
    ["nothing", ""],
    ["the end of a declaration", ";"],
    ["a value", " = 1;"],
    ["parameters", "(void);"],
    ["no parameters", "();"],
    ["an argument", "(1);"],
    ["an argument that is a character", "('n');"],
    ["a bracket alone", "("],
    ["a template that is a macro", "(TEMPLATE);"],
    ["a qualifier alone", " volatile"],
    ["a qualifier and what it declares", " volatile read_value(void);"],
    ["a qualifier and a declarator in brackets", " volatile (*handler)(void);"],
    ["a qualifier and a bracket alone", " volatile ("],
    ["another word", ' volatiles("nop")'],
    ["a word that a qualifier starts", ' go("nop")'],
    ["a division", ' / ("nop")'],
    ["a comment that does not close", '/* ("nop")'],
    ["a comment `/*/` does not close", '/*/ ("nop")'],
    ["a comment to the end", '// ("nop")'],
    ["a template in a comment", '(/* "nop" */ 1)'],
  ])("a name has %s behind it", (_what, behindWord) => {
    expect(isKeyword("", behindWord)).toBe(false);
  });

  it.each([
    ["a declaration", "int a;"],
    ["a function's brace", "void wait(void) {"],
    ["a block", "void wait(void) { }"],
    ["a condition", "if (ready)"],
    ["an array", "int counts[2]"],
    ["a label", "done:"],
    ["a name", "extern int counter"],
    ["else", "if (ready) { } else"],
    ["do", "do"],
    ["a comment that ends in return", "int a; // then return\n"],
  ])("assembly can stand behind %s", (_what, front) => {
    expect(isKeyword(front, '("nop")')).toBe(true);
  });

  it.each([
    ["a bracket of an array", "int values["],
    ["a bracket of a call", "apply("],
    ["an argument", "apply(first,"],
    ["a value's sign", "int code ="],
    ["an operator", "code +"],
    ["return", "return"],
    ["return and a comment", "return /* the code */"],
    ["sizeof", "sizeof"],
    ["case", "case"],
  ])("a name stands behind %s", (_what, front) => {
    expect(isKeyword(front, '("pattern")')).toBe(false);
  });

  it.each([
    ["a function's parameters", "int first(int a)", true],
    ["an array's size", "int counts[2]", true],
    ["a variable's name", "extern int counter", false],
    ["a declaration", "int a;", false],
    ["nothing", "", false],
  ])("a label that is a macro behind %s: %s", (_what, front, isLabel) => {
    expect(isKeyword(front, "(LABEL)")).toBe(isLabel);
  });

  it.each([
    ["a pointer", "(*count);", false],
    ["a bracket", "((count));", false],
    ["a number", "(1);", true],
    ["a word", "(count);", true],
  ])(
    "behind a condition, a bracket that starts with %s: %s",
    (_what, behindWord, isAssembly) => {
      expect(isKeyword("if (ready)", behindWord)).toBe(isAssembly);
    },
  );

  it("a token with no text is read as the header's start", () => {
    const start = behind("return");
    const characters = CharStream.fromString('asm("nop")');
    characters.seek(3);
    expect(start.isKeyword(characters)).toBe(false);

    start.read(CommonToken.fromType(CLexer.Identifier));

    expect(start.isKeyword(characters)).toBe(true);
  });

  it.each([
    ["nothing", ""],
    ["a function's brace", "void pause(void) {"],
    ["a statement", "wait();"],
    ["a tagged type's name", "struct Line"],
    [
      "a tagged type's attribute and name",
      "struct __attribute__((packed)) Line",
    ],
    ["an attribute of no tagged type", "__attribute__((packed))"],
    ["a comment that ends in struct", "wait(); // copy the struct\n"],
  ])("a block may start behind %s", (_what, front) => {
    expect(behind(front).mayStartBlock()).toBe(true);
  });

  it.each([
    ["struct", "struct"],
    ["union", "union"],
    ["enum", "typedef enum"],
    ["a key and a comment", "struct /* tag */"],
    ["a key and an attribute", "struct __attribute__((packed))"],
    [
      "a key and two attributes",
      "struct __attribute__((packed)) __attribute__((aligned(4)))",
    ],
    ["a key and an attribute that is open", "struct __attribute__((aligned(4)"],
  ])("no block starts behind %s", (_what, front) => {
    expect(behind(front).mayStartBlock()).toBe(false);
  });

  it("the lexer reads the keyword where assembly follows, and a name elsewhere", () => {
    expect(tokenNames('asm("nop"); int asm(void); asm volatile("");')).toEqual([
      "Asm",
      "LeftParen",
      "StringLiteral",
      "RightParen",
      "Semi",
      "Int",
      "Identifier",
      "LeftParen",
      "Void",
      "RightParen",
      "Semi",
      "Asm",
      "Volatile",
      "LeftParen",
      "StringLiteral",
      "RightParen",
      "Semi",
    ]);
  });
});
