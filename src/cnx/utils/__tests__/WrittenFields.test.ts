/**
 * Unit tests for WrittenFields: which fields a value written whole writes
 * (ADR-044, #2602).
 */
import { describe, it, expect } from "vitest";
import WrittenFields from "../WrittenFields";
import CnxSourceParser from "../../PARSE/2-Parse/CnxSourceParser";
import SyntaxLowering from "../../PARSE/2-Parse/SyntaxLowering";
import type TExpression from "../../types/syntax/TExpression";

/** The initializer of `x` in `void main() { Rack x <- <source>; }`, lowered */
function initializer(source: string): TExpression {
  const { tree, parseErrors } = CnxSourceParser.parse(
    `void main() { Rack x <- ${source}; }`,
  );
  expect(parseErrors).toEqual([]);
  const main = tree.declaration()[0].functionDeclaration()!;
  const declaration = main.block().statement()[0].variableDeclaration()!;
  return SyntaxLowering.expression(declaration.expression()!);
}

describe("WrittenFields (ADR-044, #2602)", () => {
  describe("of", () => {
    it("lists a struct initializer's fields, each with its own", () => {
      expect(
        WrittenFields.of(initializer("{ tag: 3, first: { width: 2 } }")),
      ).toEqual([
        { name: "tag", fields: null },
        { name: "first", fields: [{ name: "width", fields: null }] },
      ]);
    });

    it.each([
      [
        "each element it lists, by index",
        "[{ tag: 1, first: { width: 2 } }, { first: { width: 3, depth: 4 } }]",
        [
          {
            name: "[0]",
            fields: [
              { name: "tag", fields: null },
              { name: "first", fields: [{ name: "width", fields: null }] },
            ],
          },
          {
            name: "[1]",
            fields: [
              {
                name: "first",
                fields: [
                  { name: "width", fields: null },
                  { name: "depth", fields: null },
                ],
              },
            ],
          },
        ],
      ],
      [
        "a fill's element, for every element",
        "[{ tag: 1 }*]",
        [{ name: "[*]", fields: [{ name: "tag", fields: null }] }],
      ],
      [
        "an element written whole beside one in part",
        "[other, { tag: 1 }]",
        [
          { name: "[0]", fields: null },
          { name: "[1]", fields: [{ name: "tag", fields: null }] },
        ],
      ],
    ])("lists, for an array initializer, %s", (_case, source, expected) => {
      expect(WrittenFields.of(initializer(source))).toEqual(expected);
    });

    it.each([
      [
        "what both a ternary's arms list",
        "(c = 1) ? { tag: 1 } : { tag: 2, first: { width: 5 } }",
        [{ name: "tag", fields: null }],
      ],
      [
        "a ternary arm's list beside one written whole",
        "(c = 1) ? other : { tag: 2 }",
        [{ name: "tag", fields: null }],
      ],
      [
        "what parentheses hold",
        "({ tag: 3 })",
        [{ name: "tag", fields: null }],
      ],
    ])("lists %s", (_case, source, expected) => {
      expect(WrittenFields.of(initializer(source))).toEqual(expected);
    });

    it("lists nothing for a value written whole, or for no value", () => {
      expect(WrittenFields.of(initializer("other"))).toBeNull();
      expect(WrittenFields.of(null)).toBeNull();
    });
  });

  describe("leavesOut", () => {
    const written = WrittenFields.of(
      initializer("{ tag: 3, first: { width: 2 } }"),
    );

    it.each([
      ["a field the initializer does not list", "spare", true],
      ["a field inside one it lists only in part", "first.depth", true],
      ["a field it lists", "tag", false],
      ["a field inside one it lists", "first.width", false],
      ["the place itself", "", false],
    ])("%s", (_case, path, expected) => {
      expect(WrittenFields.leavesOut(written, path)).toBe(expected);
    });

    it("leaves nothing out of a value written whole", () => {
      expect(WrittenFields.leavesOut(null, "first.width")).toBe(false);
    });

    it.each([
      ["an element's field its element lists", "[0].tag", false],
      ["an element's field its element leaves out", "[1].tag", true],
      ["an element the initializer does not list", "[2].tag", true],
      ["an element at no constant index", "[*].tag", true],
    ])("leaves out, of an array initializer, %s", (_case, path, expected) => {
      const elements = WrittenFields.of(
        initializer("[{ tag: 1 }, { first: other }]"),
      );
      expect(WrittenFields.leavesOut(elements, path)).toBe(expected);
    });

    it.each([
      ["an element at a constant index", "[3].tag"],
      ["an element at no constant index", "[*].tag"],
    ])("writes, through a fill, %s", (_case, path) => {
      const filled = WrittenFields.of(initializer("[{ tag: 1 }*]"));
      expect(WrittenFields.leavesOut(filled, path)).toBe(false);
    });

    it("writes every field under one given a whole value", () => {
      const whole = WrittenFields.of(initializer("{ first: other }"));
      expect(WrittenFields.leavesOut(whole, "first.width")).toBe(false);
    });
  });
});
