import { describe, expect, it } from "vitest";

import CnxSourceParser from "../CnxSourceParser";

/** #1728, #1991: E0912 is 1.2's, reported with the file's parse errors */
const e0912 = (source: string) =>
  CnxSourceParser.parse(source).formErrors.filter((e) =>
    e.message.startsWith("error[E0912]"),
  );

describe("LiteralForm (E0912)", () => {
  it("reports a leading-zero decimal at its token", () => {
    const found = e0912("u8 x <- 010;\n");
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ line: 1, column: 8 });
    expect(found[0].message).toContain("'010'");
  });

  it("reports a suffixed decimal", () => {
    expect(e0912("u8 x <- 010u8;\n")).toHaveLength(1);
  });

  it("leaves zero, hex, binary and plain decimals alone", () => {
    expect(
      e0912("u8 a <- 0;\nu8 b <- 0x10;\nu8 c <- 0b10;\nu8 d <- 10;\n"),
    ).toEqual([]);
  });

  it("does not read a literal in a comment", () => {
    expect(e0912("// 010\nu8 x <- 1;\n")).toEqual([]);
  });
});

/** E0967 is 1.2's too: an escape C requires a compiler to reject */
const e0967 = (source: string) =>
  CnxSourceParser.parse(source).formErrors.filter((e) =>
    e.message.startsWith("error[E0967]"),
  );

describe("LiteralForm (E0967)", () => {
  it("reports a hex escape past a character at the escape, with its value", () => {
    const found = e0967(String.raw`string<8> s <- "a\x41b";` + "\n");
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ line: 1, column: 17 });
    expect(found[0].message).toContain(String.raw`'\x41b' is 0x41B`);
  });

  it.each([
    [String.raw`"\777"`, "is 511 (octal 777)"],
    [String.raw`"\x"`, "has no hex digit"],
    [String.raw`"\u12"`, String.raw`'\u12' has 2 hex digits, but \u takes 4`],
    [
      String.raw`"\U0001F6"`,
      String.raw`'\U0001F6' has 6 hex digits, but \U takes 8`,
    ],
    [String.raw`"\ud800"`, "names a code point C forbids"],
    [String.raw`"\u0041"`, "names a code point C forbids"],
    [String.raw`"\U00110000"`, "names a code point C forbids"],
    [String.raw`"\q"`, "is no escape C defines"],
  ])("reports %s", (literal, text) => {
    const found = e0967(`string<16> s <- ${literal};\n`);
    expect(found).toHaveLength(1);
    expect(found[0].message).toContain(text);
  });

  it("reports a character literal's escape", () => {
    expect(e0967(String.raw`char c <- '\q';` + "\n")).toHaveLength(1);
  });

  it("reads each escape C defines, and a code point a name may name, as silent", () => {
    expect(
      e0967(
        String.raw`string<32> s <- "\x41\x62\101\0\377\xFF\n\t\r\a\b\f\v\\\"\'\?\u00E9\u0024\U0001F600";` +
          "\n" +
          String.raw`char c <- '\'';` +
          "\n",
      ),
    ).toEqual([]);
  });

  it("reads an escaped backslash as one escape, not the start of the next", () => {
    expect(e0967(String.raw`string<8> s <- "\\q";` + "\n")).toEqual([]);
  });

  it("does not read a literal in a comment", () => {
    expect(e0967(String.raw`// "\q"` + "\nu8 x <- 1;\n")).toEqual([]);
  });
});
