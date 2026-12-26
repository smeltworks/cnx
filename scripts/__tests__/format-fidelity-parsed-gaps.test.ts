/**
 * The gaps the parser itself sees in a text. The formatter check compares their
 * names with the ones it takes from the automaton, so both have to name alike.
 */
import { describe, expect, it } from "vitest";

import GrammarPrograms from "../format-fidelity/GrammarPrograms";
import ParsedGaps from "../format-fidelity/ParsedGaps";

const kindAt = (text: string, at: number): string[] =>
  ParsedGaps.read(text)
    .filter((gap) => gap.at === at)
    .map((gap) => gap.kind);

describe("ParsedGaps.read", () => {
  it("finds the gap before every token, by its number", () => {
    const places = ParsedGaps.read("u8 a;").map((gap) => gap.at);

    // Before `u8`, `a`, `;` and the end of the file
    expect(new Set(places)).toEqual(new Set([0, 1, 2, 3]));
  });

  it("counts comments as tokens, as SourceTokens does", () => {
    const places = ParsedGaps.read("/* b */ u8 /* c */ a;").map(
      (gap) => gap.at,
    );

    // A gap with a comment in it ends before the token behind the comment
    expect(new Set(places)).toEqual(new Set([1, 3, 4, 5]));
  });

  it("names a gap by the place in the grammar and not in the text", () => {
    const sum = "u8 a <- b + c + d + e;";

    // Before each `+` but the first, which has the first operand on its left
    expect(kindAt(sum, 8)).toEqual(kindAt(sum, 6));
    expect(kindAt(sum, 4)).not.toEqual(kindAt(sum, 6));
  });

  it("names a gap by each of the two tokens at it as well", () => {
    // Whatever stands on the other side, so that a token can be told apart
    // that is never next to a step of its own rule
    const gaps = ParsedGaps.read("u8 a;").map(
      ({ kind, at }) => `${at}: ${kind}`,
    );
    const before = gaps.filter((gap) => gap.includes(" any > "));
    const behind = gaps.filter((gap) => gap.endsWith(" > any"));
    const placeOf = (gap: string): string =>
      gap.replace(/^\d: | any >| > any/g, "");

    expect(before.map((gap) => gap[0])).toEqual(["0", "1", "2", "3"]);
    expect(behind.map((gap) => gap[0])).toEqual(["1", "2", "3"]);
    // The same token, once from each side
    expect(behind.map(placeOf)).toEqual(before.slice(0, 3).map(placeOf));
  });

  it("names them as the automaton does", () => {
    const kinds = GrammarPrograms.ofCnx().gapKinds();
    const text =
      "#endif\nscope A { u8 b(u8 c) { if (c > 1) { return c; } return 0; } }";
    const read = ParsedGaps.read(text).map((gap) => gap.kind);

    expect(read.length).toBeGreaterThan(25);
    expect(read.filter((kind) => !kinds.has(kind))).toEqual([]);
  });

  it("throws for a text the parser rejects", () => {
    expect(() => ParsedGaps.read("u8 8;")).toThrow(
      'The check itself is broken: cnx rejects the program "u8 8;"',
    );
  });
});
