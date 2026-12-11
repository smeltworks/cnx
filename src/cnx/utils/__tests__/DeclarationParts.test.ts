import { describe, expect, it } from "vitest";

import CnxSourceParser from "../../PARSE/2-Parse/CnxSourceParser";
import DeclarationParts from "../DeclarationParts";
import ExpressionNodes from "../ExpressionNodes";
import TypeParts from "../TypeParts";
import type TSyntaxPart from "../../types/syntax/TSyntaxPart";

/** Every type part of the file's declarations, as `written:modifier` */
const typeParts = (source: string): string[] => {
  const parsed = CnxSourceParser.parse(source);
  expect(parsed.parseErrors).toEqual([]);
  const parts = parsed.program.members.flatMap((member) =>
    DeclarationParts.of(member.declaration),
  );
  const casts = parts
    .flatMap(ExpressionNodes.of)
    .flatMap(ExpressionNodes.namedTypes);
  return [...parts, ...casts].flatMap((part: TSyntaxPart) =>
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

  it("is none where nothing is written", () => {
    expect(typeParts("u8 a <- 0;\nstruct S { u16 b; }")).toEqual([
      "u8:none",
      "u16:none",
    ]);
  });

  it("is the array's, not its element's", () => {
    const parsed = CnxSourceParser.parse("mut wrap u8[4] a <- [0*];");
    const declaration = parsed.program.members[0].declaration;
    expect(declaration.kind).toBe("variableDeclaration");
    if (declaration.kind !== "variableDeclaration") return;
    const part = DeclarationParts.variableType(declaration);
    expect(part.kind === "type" && part.overflow).toBe("wrap");
    const inner = part.kind === "type" ? TypeParts.of(part.type) : [];
    expect(
      inner.flatMap((p) => (p.kind === "type" ? [p.overflow] : [])),
    ).toEqual([null]);
  });
});
