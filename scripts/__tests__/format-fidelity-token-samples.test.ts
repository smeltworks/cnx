/**
 * The text the formatter check writes for each token of the grammar. A sample
 * that is read as another token leaves its own token out of the check, and the
 * check stays green.
 */
import { describe, expect, it } from "vitest";

import SourceTokens from "../format-fidelity/SourceTokens";
import TokenSamples from "../format-fidelity/TokenSamples";
import { CnxLexer } from "../../src/cnx/PARSE/2-Parse/grammar/CnxLexer";
import { CnxParser } from "../../src/cnx/PARSE/2-Parse/grammar/CnxParser";

describe("TokenSamples.textOf", () => {
  it("is read as the token it is for, whatever token that is", () => {
    const readable = new Set(
      CnxParser._ATN.states.flatMap((state) =>
        (state?.transitions ?? []).flatMap(
          (step) => step.label?.toArray() ?? [],
        ),
      ),
    );

    expect(readable.size).toBeGreaterThan(100);
    for (const type of readable) {
      const text = TokenSamples.textOf(type);
      const [token] = SourceTokens.read(text);
      expect([token.type, token.text], text).toEqual([type, text]);
    }
  });

  it.each([
    { type: CnxLexer.STRING_LITERAL, part: "  ", fault: "make one blank of" },
    { type: CnxLexer.STRING_LITERAL, part: "//", fault: "find a comment at" },
    { type: CnxLexer.STRING_LITERAL, part: "/*", fault: "find a comment at" },
    { type: CnxLexer.STRING_LITERAL, part: '\\"', fault: "end the string at" },
    { type: CnxLexer.CHAR_LITERAL, part: '"', fault: "begin a string at" },
    { type: CnxLexer.FLOAT_LITERAL, part: "E+", fault: "write a plain e for" },
  ])("has a text for a formatter that would $fault $part", ({ type, part }) => {
    expect(TokenSamples.textOf(type)).toContain(part);
  });

  it("throws for a token it has no text for, and says which", () => {
    expect(() => TokenSamples.textOf(CnxLexer.LINE_COMMENT)).toThrow(
      "The check itself is broken: TokenSamples has no text for LINE_COMMENT",
    );
  });
});
