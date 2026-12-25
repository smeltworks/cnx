/**
 * The generated programs with a comment in them. The formatter check is only
 * as good as the gaps it tries, so a gap that no text has must stop the run.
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

  it("puts each shape of comment in every kind of gap", () => {
    const programs = grammar.all();
    const kinds = grammar.gapKinds();
    const codeOf = (text: string): string =>
      SourceTokens.read(text)
        .filter((token) => !token.isComment)
        .map((token) => token.text)
        .join(" ");
    const known = new Set(programs.map(codeOf));
    const counts = new Map<string, number>();
    for (const text of CommentPlaces.write(programs, kinds)) {
      expect(known, text).toContain(codeOf(text));
      const comments = commentsOf(text).join(" ");
      counts.set(comments, (counts.get(comments) ?? 0) + 1);
    }

    // Each shape has comments of its own, so they tell the shapes apart
    expect(counts.size).toBe(5);
    expect(new Set(counts.values())).toEqual(new Set([kinds.size]));
  });
});

describe("CommentPlaces.write", () => {
  it("puts the same comments in every gap, one gap at a time", () => {
    const texts = CommentPlaces.write(["u8 a;"], kindsOf("u8 a;"));
    const beside = texts.filter((text) => text.includes("///"));

    expect(new Set(beside)).toEqual(
      new Set([
        " /* c1 */ /// c2\nu8 a;",
        "u8 /* c1 */ /// c2\na;",
        "u8 a /* c1 */ /// c2\n;",
        "u8 a; /* c1 */ /// c2\n",
      ]),
    );
  });

  // One shape can show several of these, so a shape that is changed can lose one
  // without a word. Each is a place where a formatter had a fault, or was given one
  it.each([
    ["`///`, and code below it", /D\nx/],
    ["a line comment beside a block comment", /x B D/],
    ["code behind the last line of a comment", /x M x/],
    ["blank lines around comments", /x\n\nL\n\nL\n\nx/],
    ["a comment below one that is behind code", /x L\n[LB]/],
    ["a comment below the last line of another", /x\nM\nB/],
    ["two comments on a line of their own", /\nB [LB]/],
    ["code beside a comment on a line of its own", /\n(B )+x/],
    ["a line comment that alone ends its line", /x\n([MB]\s)*L\nx/],
  ])("tries %s", (_what, picture) => {
    const pictures = CommentPlaces.write(["u8 a;"], kindsOf("u8 a;")).map(draw);

    expect(pictures.filter((each) => picture.test(each))).not.toEqual([]);
  });

  it("adds comments, and changes no other token", () => {
    const texts = CommentPlaces.write(["u8 a;"], kindsOf("u8 a;"));

    expect(texts.length).toBeGreaterThan(4);
    for (const text of texts) {
      expect(commentsOf(text), text).not.toEqual([]);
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

  it("puts nothing on the line of a define, and takes another program", () => {
    // cnx reads `#define FAST // why` as a define with a value (E0502)
    const programs = ["#define FAST", "#endif"];
    const texts = CommentPlaces.write(programs, kindsOf(...programs));
    const besideDefine = texts.filter((text) => /^#define FAST ./.test(text));

    expect(besideDefine).toEqual([]);
    expect(texts.some((text) => text.startsWith("#define FAST\n"))).toBe(true);
    expect(texts.some((text) => text.startsWith("#endif /* c1 */ ///"))).toBe(
      true,
    );
  });

  it("throws when a kind of gap is in no program", () => {
    const kinds = kindsOf("u8 a;").add("rule 1 > 2").add("rule 3 > 4");

    expect(() => CommentPlaces.write(["u8 a;"], kinds)).toThrow(
      "The check itself is broken: no program takes a comment written " +
        `${JSON.stringify(" /* c1 */ /// c2\n")} at rule 1 > 2, rule 3 > 4. When two ` +
        "alternatives accept the same text, the parser takes the first.",
    );
  });

  it("throws when only a define stands before a kind of gap", () => {
    expect(() =>
      CommentPlaces.write(["#define FAST"], kindsOf("#define FAST")),
    ).toThrow("The check itself is broken: no program takes a comment");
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
