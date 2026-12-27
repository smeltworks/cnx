import { describe, expect, it } from "vitest";
import LineSplice from "../LineSplice";

/** Written so that a reader, and a failure's name, can see what the text holds */
const written = (text: string): string => JSON.stringify(text);

describe("LineSplice", () => {
  // Measured with gcc 13.3, arm-none-eabi-gcc 10.2 and avr-gcc 7.3, and read
  // in Clang 18's lexer: what each skips between a backslash and a line's end.
  // A no-break space is blank to a reader, and to `trim`, but not to a compiler
  it.each(
    (
      [
        ["\\\n", 2],
        ["\\ \n", 3],
        ["\\\t \f\v\0\n", 7],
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
    [
      "\\",
      "\\ ",
      "\\n",
      "\\ n\n",
      "\n",
      " \n",
      "\\\r \n",
      "\\\u00A0\n",
      "\\ \uFEFF\n",
      "\\\u2028\n",
    ].map((text) => [written(text), text]),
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
