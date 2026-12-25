/**
 * The other ways the formatter check writes one text. A layout that changes
 * the program blames the formatter for it, and one that moves nothing makes the
 * check pass whatever the formatter does, so both have to be seen.
 */
import { describe, expect, it } from "vitest";

import SourceTokens from "../format-fidelity/SourceTokens";
import TextLayouts from "../format-fidelity/TextLayouts";
import type ITextLayout from "../types/ITextLayout";

const write = (text: string, layout: ITextLayout): string =>
  SourceTokens.write(TextLayouts.write(SourceTokens.read(text), layout));

const gapsOf = (text: string, layout: ITextLayout): string[] =>
  TextLayouts.write(SourceTokens.read(text), layout).map((token) => token.gap);

describe("TextLayouts.write", () => {
  it("writes blanks, a line break, nothing or a blank line between two tokens", () => {
    const between = TextLayouts.ALL.map(
      (layout) => gapsOf("a + b;", layout)[1],
    );

    expect(between).toEqual(["  \t ", "\n   ", "", "\n\n\n"]);
  });

  it("puts a blank in a tight text only where two tokens would merge", () => {
    expect(write("u8 a <- 1 + b < - c;\n", TextLayouts.TIGHT)).toBe(
      "u8 a<-1+b< -c;",
    );
  });

  it("keeps a blank line, however it is written", () => {
    for (const layout of TextLayouts.ALL) {
      const gap = gapsOf("a;\n\nb;", layout)[2];
      expect(gap.split("\n").length, layout.name).toBeGreaterThan(2);
    }
  });

  it("keeps a comment on the line it is on", () => {
    for (const layout of TextLayouts.ALL) {
      const gaps = gapsOf("a; /* b */\n// c\n", layout);
      expect(gaps[2], layout.name).not.toContain("\n");
      expect(gaps[3].split("\n").length, layout.name).toBe(2);
    }
  });

  it("ends the line of a directive and of a // comment", () => {
    for (const layout of TextLayouts.ALL) {
      const gaps = gapsOf("#endif\na; // b\nc;", layout);
      expect(gaps[1].split("\n").length, layout.name).toBe(2);
      expect(gaps[4].split("\n").length, layout.name).toBe(2);
    }
  });

  it("leaves a blank behind a directive and a // comment in one layout", () => {
    // It is part of them for the lexer, and a formatter has to take it off
    expect(write("#endif\na; // b\nc;", TextLayouts.TALL)).toMatch(
      /#endif \n[^]*\/\/ b \n/,
    );
  });

  it("puts at most one blank behind a define without a value", () => {
    // cnx reads two as its value, and rejects it (E0502)
    for (const layout of TextLayouts.ALL) {
      const written = write("#define A\n\n#define B\n#define C", layout);
      expect(written, layout.name).not.toMatch(/#define \w[ \t]{2}/);
    }
  });

  it("writes no kind of gap alike in two layouts", () => {
    // Two layouts that agree about a gap are one test of it and not two
    const layouts = TextLayouts.ADDING_NO_BLANK_LINE;
    const kinds = ["edge", "blankLine", "lineBreak", "sameLine"] as const;
    for (const kind of kinds) {
      const written = new Set(layouts.map((layout) => layout[kind]));
      expect(written.size, kind).toBe(layouts.length);
    }
  });

  it("throws when a token or a comment is no longer read as before", () => {
    const merging = { ...TextLayouts.TIGHT, name: "merging", lineBreak: " " };

    expect(() => write("a; // b\nc;", merging)).toThrow(
      "The check itself is broken: merging changes the text " +
        "(line 1: expected `// b`, found `// b c;`, after `a ;`)",
    );
  });
});

describe("TextLayouts.sharedGap", () => {
  const shared = (text: string, layout: ITextLayout): string | undefined => {
    const tokens = SourceTokens.read(text);
    return TextLayouts.sharedGap(tokens, TextLayouts.write(tokens, layout))
      ?.text;
  };

  it("is undefined for formatted text written tall", () => {
    const formatted =
      "#endif\n\n// a\nvoid f() { // b\n    /* c */\n    return 1;\n}\n";

    expect(shared(formatted, TextLayouts.TALL)).toBeUndefined();
  });

  it("names the first token whose gap did not move", () => {
    const lazy = { ...TextLayouts.TALL, free: "\t" };

    expect(shared("a <- b\t+ c;", lazy)).toBe("+");
  });
});
