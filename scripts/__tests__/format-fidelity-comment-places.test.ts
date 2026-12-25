/**
 * The generated programs with a comment or a blank line in them. The formatter
 * check is only as good as the gaps it tries, so a gap that no text has must stop
 * the run.
 */
import { describe, expect, it } from "vitest";

import CommentPlaces from "../format-fidelity/CommentPlaces";
import GrammarPrograms from "../format-fidelity/GrammarPrograms";
import ParsedGaps from "../format-fidelity/ParsedGaps";
import SourceTokens from "../format-fidelity/SourceTokens";

const kindsOf = (...programs: string[]): Set<string> =>
  new Set(programs.flatMap(ParsedGaps.read).map((gap) => gap.kind));

const commentsOf = (text: string): string[] =>
  SourceTokens.read(text)
    .filter((token) => token.isComment)
    .map((token) => token.text);

/** `x` for code, `L` for `//`, `D` for `///`, `B` for a block, `M` for a long one. */
const draw = (text: string): string =>
  text
    .replaceAll(/\/{3}.*/g, "D")
    .replaceAll(/\/{2}.*/g, "L")
    .replaceAll(/\/\*.*?\*\//g, "B")
    .replaceAll(/\/\*[^]*?\*\//g, "M")
    .replaceAll(/u8|a|;/g, "x");

describe("CommentPlaces.write, of cnx", () => {
  const grammar = GrammarPrograms.ofCnx();
  const kinds = grammar.gapKinds();
  const texts = CommentPlaces.write(grammar.all(), kinds);

  /** Which kinds of gap a text tries, found by taking its sample out again. */
  const kindsTried = (text: string): string[] => {
    const tokens = SourceTokens.read(text);
    const at = tokens.findIndex(
      (token) => token.isComment || SourceTokens.lineBreaksBefore(token) > 1,
    );
    const program = SourceTokens.write(
      tokens.filter((each) => !each.isComment),
    );
    return ParsedGaps.read(program)
      .filter((gap) => gap.at === at)
      .map((gap) => gap.kind);
  };

  it("puts each sample in every kind of gap", () => {
    // Each sample has comments of its own, so they tell the samples apart
    const tried = new Map<string, Set<string>>();
    for (const text of texts) {
      const sample = commentsOf(text).join(" ");
      const found = tried.get(sample) ?? new Set();
      tried.set(sample, new Set([...found, ...kindsTried(text)]));
    }

    expect(tried.size).toBe(7);
    for (const [sample, found] of tried) expect(found, sample).toEqual(kinds);
  });

  it("puts one on the line of every token but a define", () => {
    // SourceTokens.takesComment says why there is none
    const beside = texts.filter((text) => {
      const tokens = SourceTokens.read(text);
      const at = tokens.findIndex((token) => token.isComment);
      return SourceTokens.besideCode(tokens)[at];
    });
    const tried = new Set(beside.flatMap(kindsTried));
    const isLeft = (kind: string): boolean =>
      kind.endsWith(" > any") && !tried.has(kind);

    expect([...kinds].filter(isLeft)).toEqual([
      expect.stringMatching(/^defineDirective \d+ > any$/),
    ]);
  });
});

describe("CommentPlaces.write", () => {
  it("puts the same comments in every gap, one gap at a time", () => {
    const texts = CommentPlaces.write(["u8 a;"], kindsOf("u8 a;"));
    const beside = texts.filter((text) => text.includes("///"));

    expect(beside).toEqual([
      " /*c1*/ ///c2\nu8 a;",
      "u8 /*c1*/ ///c2\na;",
      "u8 a /*c1*/ ///c2\n;",
      "u8 a; /*c1*/ ///c2\n",
    ]);
  });

  // One sample can show several of these, so one that is changed can lose one
  // without a word. Each is a place where a formatter had a fault, or was given one
  it.each([
    ["`///`, and code below it", /D\nx/],
    ["a line comment beside a block comment", /x B D/],
    ["code behind the last line of a comment", /x M x/],
    ["blank lines around comments", /x\n\nL\nL\n\nL\n\nx/],
    ["a blank line without a comment", /x\n\nx/],
    ["a comment below one that is behind code", /x L\n[LB]/],
    ["a comment below the last line of another", /x\nM\nB/],
    ["a block comment that has its line for itself", /x\nB\nx/],
    ["two comments on a line of their own", /\nB [LB]/],
    ["code beside a comment on a line of its own", /\n(B )+x/],
    ["a line comment that alone ends its line", /x\n([MB]\s)*L\nx/],
  ])("tries %s", (_what, picture) => {
    const pictures = CommentPlaces.write(["u8 a;"], kindsOf("u8 a;")).map(draw);

    expect(pictures.filter((each) => picture.test(each))).not.toEqual([]);
  });

  // What a comment says is its author's. A formatter that tidies it shows only
  // where a comment is not tidy yet
  it.each([
    ["a line comment without a blank behind its slashes", / \/\/c/],
    ["the same with three slashes", / \/{3}c/],
    ["a block comment without blanks at its ends", /\/\*c1\*\//],
    ["blanks at the end of a line inside a comment", /c1 \t\n/],
    ["a tab inside a comment", /\/\/\tc/],
    ["a comment whose stars are out of line", /\/\* c1\n {3}\* c1\n/],
    ["one comment twice", /(\/\/ c1\n){2}/],
  ])("tries %s", (_what, spelling) => {
    const texts = CommentPlaces.write(["u8 a;"], kindsOf("u8 a;"));

    expect(texts.filter((text) => spelling.test(text))).not.toEqual([]);
  });

  it("changes no token of the program", () => {
    const texts = CommentPlaces.write(["u8 a;"], kindsOf("u8 a;"));

    expect(texts.length).toBeGreaterThan(4);
    for (const text of texts) {
      const code = SourceTokens.read(text).filter((token) => !token.isComment);
      expect(code.map((token) => token.text)).toEqual(["u8", "a", ";", ""]);
    }
  });

  it("tries a kind of gap once, in the first program that has it", () => {
    const programs = ["u8 a;", "u8 bb;"];

    expect(CommentPlaces.write(programs, kindsOf(...programs))).toEqual(
      CommentPlaces.write(["u8 a;"], kindsOf("u8 a;")),
    );
  });

  it("puts a comment below a define, and not on its line", () => {
    // cnx reads `#define FAST // why` as a define with a value (E0502)
    const texts = CommentPlaces.write(
      ["#define FAST"],
      kindsOf("#define FAST"),
    );

    expect(texts).toContain("#define FAST\n /*c1*/ ///c2\n");
    expect(texts.filter((text) => /^#define FAST./.test(text))).toEqual([]);
  });

  it("throws when a kind of gap is in no program", () => {
    const kinds = kindsOf("u8 a;").add("rule 1 > 2").add("rule 3 > 4");

    expect(() => CommentPlaces.write(["u8 a;"], kinds)).toThrow(
      "The check itself is broken: no program has a gap rule 1 > 2, rule 3 > 4. " +
        "When two alternatives accept the same text, the parser takes the first.",
    );
  });

  it("throws when a program has a gap the grammar does not", () => {
    const kinds = kindsOf("u8 a;");
    const [first] = kinds;
    kinds.delete(first);

    expect(() => CommentPlaces.write(["u8 a;"], kinds)).toThrow(
      `The check itself is broken: the grammar has no gap ${first}`,
    );
  });
});
