/**
 * What a C lexer rule finds in the characters it has not read yet.
 */
import { describe, it, expect } from "vitest";
import { CharStream } from "antlr4ng";
import CharactersAhead from "../CharactersAhead";

const ahead = (text: string): CharStream => CharStream.fromString(text);

describe("CharactersAhead.characterAt", () => {
  it("counts the next character as 1", () => {
    expect(CharactersAhead.characterAt(ahead("ab"), 1)).toBe("a");
    expect(CharactersAhead.characterAt(ahead("ab"), 2)).toBe("b");
  });

  it("finds none past the end", () => {
    expect(CharactersAhead.characterAt(ahead("ab"), 3)).toBe("");
    expect(CharactersAhead.characterAt(ahead(""), 1)).toBe("");
  });

  it("reads a character outside the basic plane whole", () => {
    expect(CharactersAhead.characterAt(ahead("\u{1F600}x"), 1)).toBe(
      "\u{1F600}",
    );
  });
});

describe("CharactersAhead.pastBlanks", () => {
  it.each([
    ["no blank", "(x)", 1, 1],
    ["spaces, a tab and a line's end", " \t\n(x)", 1, 4],
    ["a block comment", "/* of */(x)", 1, 9],
    ["a line comment", "// of\n(x)", 1, 7],
    ["comments with blanks between", " /* a */ // b\n  (x)", 1, 17],
    ["a blank that starts further on", "ab  (x)", 3, 5],
    ["a slash that starts no comment", " / 2", 1, 2],
  ])("stops behind %s", (_what, text, from, stop) => {
    expect(CharactersAhead.pastBlanks(ahead(text), from)).toBe(stop);
  });

  it.each([
    ["blanks", "  ", 3],
    ["a block comment nothing closes", "/* open", 10],
    ["a line comment at the end", "// open", 9],
  ])("runs to the end of %s", (_what, text, stop) => {
    const stream = ahead(text);
    const past = CharactersAhead.pastBlanks(stream, 1);
    expect(past).toBe(stop);
    expect(CharactersAhead.characterAt(stream, past)).toBe("");
  });
});

describe("CharactersAhead.wordAt", () => {
  it("reads the word that starts there", () => {
    expect(CharactersAhead.wordAt(ahead("volatile ("), 1)).toBe("volatile");
    expect(CharactersAhead.wordAt(ahead("a __inline__("), 3)).toBe(
      "__inline__",
    );
    expect(CharactersAhead.wordAt(ahead("goto"), 1)).toBe("goto");
  });

  it("reads none where no word starts", () => {
    expect(CharactersAhead.wordAt(ahead("(volatile"), 1)).toBe("");
    expect(CharactersAhead.wordAt(ahead(""), 1)).toBe("");
  });
});
