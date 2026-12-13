import { describe, expect, it } from "vitest";

import CnxSourceParser from "../../PARSE/2-Parse/CnxSourceParser";
import DeclarationParts from "../DeclarationParts";
import ExpressionNodes from "../ExpressionNodes";
import TypeParts from "../TypeParts";
import type TSyntaxPart from "../../types/syntax/TSyntaxPart";

/** Every type part the file writes, as `written:modifier`, by the walk production reads */
const typeParts = (source: string): string[] => {
  const parsed = CnxSourceParser.parse(source);
  expect(parsed.parseErrors).toEqual([]);
  return ExpressionNodes.typePartsOfProgram(parsed.program).flatMap(
    (part: TSyntaxPart) =>
      part.kind === "type"
        ? [`${part.type.text}:${part.overflow ?? "none"}`]
        : [],
  );
};

describe("DeclarationParts -- the modifier written on a type (ADR-044, #1988)", () => {
  it("carries a variable's, a field's, a result's and a cast's", () => {
    const source = [
      "mut wrap u8 a <- 0;",
      "struct S { clamp u16 b; }",
      "wrap u32 f(u8 x) { return (clamp u16)x; }",
    ].join("\n");
    expect(typeParts(source)).toEqual([
      "u8:wrap",
      "u16:clamp",
      "u32:wrap",
      "u8:none",
      "u16:clamp",
    ]);
  });

  it("carries a parameter's (#2602)", () => {
    expect(typeParts("void f(mut wrap u8 x, clamp u16 y, u32 z) {}")).toEqual([
      "void:none",
      "u8:wrap",
      "u16:clamp",
      "u32:none",
    ]);
  });

  it("is none where nothing is written", () => {
    expect(typeParts("u8 a <- 0;\nstruct S { u16 b; }")).toEqual([
      "u8:none",
      "u16:none",
    ]);
  });

  it("is the array's, not its element's", () => {
    const parsed = CnxSourceParser.parse("mut wrap u8[4] a <- [0*];");
    const [part] = DeclarationParts.of(parsed.program.members[0].declaration);
    expect(part.kind === "type" && part.overflow).toBe("wrap");
    const inner = part.kind === "type" ? TypeParts.of(part.type) : [];
    expect(
      inner.flatMap((p) => (p.kind === "type" ? [p.overflow] : [])),
    ).toEqual([null]);
  });
});

/** What is inside one type part, as `written:kind` */
const insideOf = (part: TSyntaxPart): string[] =>
  part.kind === "type"
    ? TypeParts.inside(part).map((inner) =>
        inner.kind === "type"
          ? `${inner.type.text}:type`
          : `${inner.expression.written}:${inner.constant ? "constant" : "value"}`,
      )
    : [];

/** Each type part of the first declaration, by what is inside it */
const inside = (source: string): string[][] => {
  const parsed = CnxSourceParser.parse(source);
  expect(parsed.parseErrors).toEqual([]);
  return DeclarationParts.of(parsed.program.members[0].declaration)
    .filter((part) => part.kind === "type")
    .map(insideOf);
};

describe("DeclarationParts -- a bitmap field's modifier (ADR-044, #2592)", () => {
  // 1.2 lowers none until the grammar takes one; an integer field has no type
  // part, so a modifier on one must not be dropped where nothing checks it
  it("refuses a modifier on a field that writes no type", () => {
    const parsed = CnxSourceParser.parse("bitmap8 B { A[4], C[4] }");
    const declaration = parsed.program.members[0].declaration;
    if (declaration.kind !== "bitmap") throw new Error("expected a bitmap");
    const modified = {
      ...declaration,
      members: [{ ...declaration.members[0], overflow: "wrap" as const }],
    };
    expect(() => DeclarationParts.of(modified)).toThrow(
      "a modifier on bitmap field 'A' has no type part",
    );
    expect(DeclarationParts.of(declaration)).toEqual([]);
  });
});

describe("TypeParts.inside -- a modifier's bounds are constant parts (ADR-044, #2602)", () => {
  it("gives the bounds first, then the type's element and dimensions", () => {
    expect(inside("mut clamp(0, COUNT - 1) u8[4] a <- [0*];")).toEqual([
      ["0:constant", "COUNT - 1:constant", "u8:type", "4:constant"],
    ]);
  });

  it("gives a result's and a parameter's bounds", () => {
    expect(
      inside("wrap(1, 9) u8 f(clamp(2, LIMIT) u8 p) { return p; }"),
    ).toEqual([
      ["1:constant", "9:constant"],
      ["2:constant", "LIMIT:constant"],
    ]);
  });

  it("gives a cast's bounds through the type it names", () => {
    const parsed = CnxSourceParser.parse(
      "u8 f(u8 x) { return (clamp(0, MAX) u8)x; }",
    );
    expect(parsed.parseErrors).toEqual([]);
    const written = parsed.program.members
      .flatMap((member) => DeclarationParts.of(member.declaration))
      .flatMap(ExpressionNodes.of)
      .map((expr) => expr.written);
    expect(written).toContain("MAX");
  });

  it("is nothing for a bare modifier", () => {
    expect(inside("mut wrap u8 a <- 0;")).toEqual([[]]);
  });
});
