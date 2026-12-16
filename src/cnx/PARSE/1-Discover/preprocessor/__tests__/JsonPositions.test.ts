import { describe, it, expect } from "vitest";
import JsonPositions from "../JsonPositions";

/** Where `text` goes wrong, as a line, a column and what is wrong */
function faultOf(text: string): { line: number; column: number; what: string } {
  const read = JsonPositions.of(text);
  if (read.kind !== "fault") expect.unreachable(`a fault in ${text}`);
  return { ...JsonPositions.lineAndColumn(text, read.offset), what: read.what };
}

describe("JsonPositions", () => {
  it("finds where each element of the outer array starts", () => {
    const text = '[\n  {"a": 1},\n  "two",\n  [3, [4]],\n  null\n]';
    const read = JsonPositions.of(text);

    expect(read).toEqual({ kind: "read", elements: [4, 16, 25, 37] });
    if (read.kind !== "read" || read.elements === null) return;
    expect(
      read.elements.map((offset) => JsonPositions.lineAndColumn(text, offset)),
    ).toEqual([
      { line: 2, column: 2 },
      { line: 3, column: 2 },
      { line: 4, column: 2 },
      { line: 5, column: 2 },
    ]);
  });

  it("reads an empty array as one with no elements", () => {
    expect(JsonPositions.of(" [ ] ")).toEqual({ kind: "read", elements: [] });
  });

  it("reads a value that is not an array as one with no elements to name", () => {
    expect(JsonPositions.of('{"a": [1]}')).toEqual({
      kind: "read",
      elements: null,
    });
  });

  it.each([
    [
      "a trailing comma in an array",
      "[1,\n2,\n]",
      2,
      1,
      "a trailing comma before ']'",
    ],
    [
      "a trailing comma in an object",
      '[{"a": 1, }]',
      1,
      8,
      "a trailing comma before '}'",
    ],
    ["a missing comma", "[1\n 2]", 2, 1, "a missing ',' before '2'"],
    [
      "a name not in double quotes",
      "[{a: 1}]",
      1,
      2,
      "a property name that is not in double quotes",
    ],
    [
      "a missing colon",
      '[{"a" 1}]',
      1,
      6,
      "a missing ':' after a property name",
    ],
    ["a string never closed", '["abc', 1, 1, "a string that is never closed"],
    [
      "a line break in a string",
      '["a\nb"]',
      1,
      3,
      "a control character, such as a line break, in a string",
    ],
    [
      "an escape JSON lacks",
      '["\\q"]',
      1,
      2,
      "an escape JSON does not have: '\\q'",
    ],
    [
      "a short unicode escape",
      '["\\u12"]',
      1,
      2,
      "an escape JSON does not have: '\\u'",
    ],
    ["a single quote", "['a']", 1, 1, "an unexpected '''"],
    ["a leading zero", "[01]", 1, 2, "a missing ',' before '1'"],
    ["a bare minus", "[-]", 1, 1, "an unexpected '-'"],
    ["an empty text", "", 1, 0, "the file ends where a value should be"],
    [
      "an array never closed",
      "[1, 2",
      1,
      5,
      "the file ends before its value is complete",
    ],
    ["text after the value", "[1] x", 1, 4, "text after the end of its value"],
    ["a comment", "[1] // build", 1, 4, "text after the end of its value"],
  ])("names %s and where it is", (_what, text, line, column, what) => {
    expect(faultOf(text)).toEqual({ line, column, what });
  });

  it("refuses values nested deeper than a compile database can be", () => {
    const deep = "[".repeat(300) + "]".repeat(300);
    expect(faultOf(deep).what).toBe("values nested more than 256 deep");
    const shallow = "[".repeat(200) + "]".repeat(200);
    expect(JsonPositions.of(shallow).kind).toBe("read");
  });

  it.each([
    '[{"file": "a.c", "arguments": ["gcc", "-DX=\\"1\\""]}]',
    '[1.5e-3, -0, 0.0, 1E+9, true, false, null, "\\u00e9\\n\\t\\/"]',
    '{"nested": {"deep": [[], {}]}}',
    '"just a string"',
    "  42  ",
  ])("reads %s as JSON.parse does", (text) => {
    expect(() => JSON.parse(text)).not.toThrow();
    expect(JsonPositions.of(text).kind).toBe("read");
  });

  // Two readers of one text: wherever JSON.parse refuses a database, the
  // positions reader must refuse it too, or an entry would be misplaced
  describe("agreeing with JSON.parse on every damaged database", () => {
    const database = JSON.stringify(
      [
        {
          directory: "/p",
          file: "a.c",
          arguments: ["gcc", '-DX="1"', "-c", "a.c"],
        },
        { directory: "/p", file: "b\u00e9.c", command: "gcc -O2 -c b.c" },
        { directory: "/p", file: "c.c", output: null, depth: [1.5e-3, true] },
      ],
      null,
      2,
    );
    const parses = (text: string): boolean => {
      try {
        JSON.parse(text);
        return true;
      } catch {
        return false;
      }
    };
    const damaged = [
      ...Array.from({ length: database.length }, (_, end) =>
        database.slice(0, end),
      ),
      ...Array.from(
        { length: database.length },
        (_, at) => database.slice(0, at) + database.slice(at + 1),
      ),
      ...Array.from(
        { length: database.length },
        (_, at) => database.slice(0, at + 1) + database.slice(at),
      ),
    ];

    it("in each of its prefixes, and each character deleted or doubled", () => {
      const disagreements = damaged.filter(
        (text) => parses(text) !== (JsonPositions.of(text).kind === "read"),
      );
      expect(damaged.length).toBeGreaterThan(1000);
      expect(disagreements).toEqual([]);
    });
  });

  it.each([
    "[1e]",
    "[+1]",
    '["a\tb"]',
    "\uFEFF[]",
    "[1,]",
    "{,}",
    "[01]",
    "[.5]",
    "[1.]",
    "['a']",
    "[NaN]",
    "tru",
  ])("refuses %s as JSON.parse does", (text) => {
    expect(() => JSON.parse(text)).toThrow();
    expect(JsonPositions.of(text).kind).toBe("fault");
  });
});
