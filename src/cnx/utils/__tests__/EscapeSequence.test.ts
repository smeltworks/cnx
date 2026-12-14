import { describe, expect, it } from "vitest";
import EscapeSequence from "../EscapeSequence";

describe("EscapeSequence", () => {
  describe("at", () => {
    it.each([
      [String.raw`\101b`, String.raw`\101`],
      [String.raw`\1018`, String.raw`\101`],
      [String.raw`\x41b`, String.raw`\x41b`],
      [String.raw`\x41g`, String.raw`\x41`],
      [String.raw`\xg`, String.raw`\x`],
      [String.raw`\nb`, String.raw`\n`],
      [String.raw`\u00e9`, String.raw`\u`],
      ["\\", "\\"],
    ])("reads %s as %s, as C reads its length", (text, escape) => {
      expect(EscapeSequence.at(text, 0)).toBe(escape);
    });
  });

  describe("code", () => {
    it.each([
      [String.raw`\101`, 65],
      [String.raw`\0`, 0],
      [String.raw`\x41`, 65],
      [String.raw`\xff`, 255],
      [String.raw`\n`, null],
      [String.raw`\x`, null],
    ])("gives %s the code %s", (escape, code) => {
      expect(EscapeSequence.code(escape)).toBe(code);
    });
  });

  describe("problem", () => {
    it("is null for a code a character holds, and names one past it", () => {
      expect(EscapeSequence.problem(String.raw`\377`, 0)).toBeNull();
      expect(EscapeSequence.problem(String.raw`\xFF`, 0)).toBeNull();
      expect(EscapeSequence.problem(String.raw`\400`, 0)?.message).toContain(
        "is 256 (octal 400)",
      );
      expect(EscapeSequence.problem(String.raw`\x100`, 0)?.message).toContain(
        "is 0x100",
      );
    });

    it("allows $, @ and the backtick below U+00A0, and U+00A0 itself", () => {
      for (const name of ["0024", "0040", "0060", "00A0"]) {
        expect(EscapeSequence.problem(`\\u${name}`, 0)).toBeNull();
      }
      expect(EscapeSequence.problem(String.raw`\u009F`, 0)).not.toBeNull();
    });

    it("forbids a surrogate, and allows the code points either side", () => {
      expect(EscapeSequence.problem(String.raw`\uD7FF`, 0)).toBeNull();
      expect(EscapeSequence.problem(String.raw`\uD800`, 0)).not.toBeNull();
      expect(EscapeSequence.problem(String.raw`\uDFFF`, 0)).not.toBeNull();
      expect(EscapeSequence.problem(String.raw`\uE000`, 0)).toBeNull();
      expect(EscapeSequence.problem(String.raw`\U0010FFFF`, 0)).toBeNull();
    });
  });
});
