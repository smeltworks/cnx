import { describe, expect, it } from "vitest";
import LineSplice from "../LineSplice";

/** Written so that a reader, and a failure's name, can see what the text holds */
const written = (text: string): string => JSON.stringify(text);

describe("LineSplice", () => {
  // Measured with gcc 13.3, arm-none-eabi-gcc 10.2 and avr-gcc 7.3, and read
  // in Clang 18's lexer: what each skips between a backslash and a line's end
  const JOINED = [
    "\\",
    "\\ ",
    "\\\t",
    "\\\f",
    "\\\v",
    "\\\0",
    "\\ \t \v\f ",
    "a comment C:\\logs\\ ",
  ].map((line) => [written(line), line]);

  it.each(JOINED)("joins the next line to %s", (_name, line) => {
    expect(LineSplice.ends(line)).toBe(true);
  });

  it.each(
    [
      "",
      " ",
      "\\n",
      "\\ n",
      "C:\\logs is the folder ",
      // Blank to a reader, and to JavaScript's `trim`, but not to a C compiler
      "\\\u00A0",
      "\\ \u00A0",
      "\\\uFEFF",
      "\\\u2028",
    ].map((line) => [written(line), line]),
  )("ends the line at %s", (_name, line) => {
    expect(LineSplice.ends(line)).toBe(false);
  });

  it.each(
    (
      [
        ["\\\n", 2],
        ["\\ \n", 3],
        ["\\\t \f\v\n", 6],
        ["\\\r\n", 3],
        ["\\ \r\n", 4],
        ["\\\n\n", 2],
      ] as const
    ).map(([text, length]) => [written(text), text, length] as const),
  )("measures the splice %s, its newline included", (_name, text, length) => {
    expect(LineSplice.lengthAt(text, 0)).toBe(length);
    expect(LineSplice.lengthAt(`x${text}y`, 1)).toBe(length);
  });

  it.each(
    ["\\", "\\ ", "\\n", "\\ n\n", "\n", " \n", "\\\r \n", "\\\u00A0\n"].map(
      (text) => [written(text), text],
    ),
  )("finds no splice at %s", (_name, text) => {
    expect(LineSplice.lengthAt(text, 0)).toBe(0);
  });

  it("joins a text's lines, and keeps every other backslash", () => {
    expect(LineSplice.joined("a\\\nb\\ \r\nc\nd\\n e\\ f\\")).toBe(
      "abc\nd\\n e\\ f\\",
    );
    expect(LineSplice.joined("")).toBe("");
  });
});
