import { CharStream, CommonTokenStream } from "antlr4ng";
import { describe, expect, it } from "vitest";
import AssemblyStart from "../AssemblyStart";
import { CLexer } from "../grammar/CLexer";

/** Whether assembly follows the word `asm` with `behind` written behind it */
function followsWord(behind: string): boolean {
  const characters = CharStream.fromString("asm" + behind);
  characters.seek(3);
  return AssemblyStart.follows(characters);
}

/** Whether a block of assembly may start at the word `asm` with `front` written in front of it */
function mayStartBlock(front: string): boolean {
  const characters = CharStream.fromString(front + "asm { nop; }");
  characters.seek(front.length + 3);
  return AssemblyStart.mayStartBlock(characters);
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
    ["a comment to the line's end and a template", '// wait\n(// now\n"nop")'],
    ["a comment with a star in it and a template", '/* wait * once */("nop")'],
    ["an empty comment and a qualifier", "/**/volatile("],
    ["volatile", ' volatile("nop")'],
    ["__volatile", ' __volatile("nop")'],
    ["__volatile__", ' __volatile__("nop")'],
    ["inline", ' inline("nop")'],
    ["__inline", ' __inline("nop")'],
    ["__inline__", ' __inline__("nop")'],
    ["goto", ' goto("jmp %l0" : : : : done)'],
    ["a qualifier at the end", " volatile"],
  ])("assembly follows the word with %s behind it", (_what, behind) => {
    expect(followsWord(behind)).toBe(true);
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
    ["another word", " volatiles("],
    ["a word that a qualifier starts", " go("],
    ["a division", ' / ("nop")'],
    ["a comment that does not close", '/* ("nop")'],
    ["a comment `/*/` does not close", '/*/ ("nop")'],
    ["a comment to the end", '// ("nop")'],
    ["a template in a comment", '(/* "nop" */ 1)'],
  ])("a name has %s behind it", (_what, behind) => {
    expect(followsWord(behind)).toBe(false);
  });

  it.each([
    ["nothing", ""],
    ["a function's brace", "void pause(void) { "],
    ["a statement", "wait();\n"],
    ["a word that ends as a key does", "construct "],
    ["a key and another word", "struct other "],
    ["a key and a mark", "struct *"],
  ])("a block may start at the word with %s in front of it", (_what, front) => {
    expect(mayStartBlock(front)).toBe(true);
  });

  it.each([
    ["struct", "struct "],
    ["union", "union "],
    ["enum", "enum "],
    ["a key at the header's start", "struct "],
    ["a key behind a declaration", "int a;\nstruct "],
    ["a key on the line above", "typedef struct\n\t"],
  ])("no block starts at the word with %s in front of it", (_what, front) => {
    expect(mayStartBlock(front)).toBe(false);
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
