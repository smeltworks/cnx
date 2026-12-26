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

  it("ends the line of a comment that is behind a directive", () => {
    // Code on that line would be the value of the define
    for (const layout of TextLayouts.ALL) {
      const gaps = gapsOf("#define A /* b */\nc;", layout);
      expect(gaps[1], layout.name).not.toContain("\n");
      expect(gaps[2].split("\n").length, layout.name).toBe(2);
    }
  });

  it.each(["#endif u8 a;", "#endif /* why */ u8 a;"])(
    "moves the code of `%s` to the next line",
    (text) => {
      for (const layout of TextLayouts.ALL) {
        const gaps = gapsOf(text, layout).slice(0, -3);
        expect(gaps.at(-1)?.split("\n").length, layout.name).toBe(2);
        // The comment stays where it is
        expect(gaps.slice(1, -1).join(""), layout.name).not.toContain("\n");
      }
    },
  );

  it("leaves one blank, or several, behind what ends its line", () => {
    // They are part of a `//` comment for the lexer, and of a define's value. A
    // formatter has to take off all of them
    const blanksBehind = (layout: ITextLayout): number[] => {
      const gaps = gapsOf("#endif\na; // b\nc;", layout);
      return [gaps[1], gaps[4]].map((gap) => gap.indexOf("\n"));
    };

    expect(blanksBehind(TextLayouts.TALL)).toEqual([1, 1]);
    expect(blanksBehind(TextLayouts.WIDE)).toEqual([4, 4]);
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
