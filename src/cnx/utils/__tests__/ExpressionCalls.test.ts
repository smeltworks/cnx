/**
 * Unit tests for ExpressionCalls.callsAnywhere: whether a call runs anywhere
 * in an expression (E0702, MISRA 13.5). Whether evaluating one has a side
 * effect is `OperandTyper.hasSideEffect`'s question (#2724).
 */
import { describe, it, expect } from "vitest";
import { CharStream, CommonTokenStream } from "antlr4ng";
import { CnxLexer } from "../../PARSE/2-Parse/grammar/CnxLexer";
import {
  CnxParser,
  ExpressionContext,
} from "../../PARSE/2-Parse/grammar/CnxParser";
import SyntaxLowering from "../../PARSE/2-Parse/SyntaxLowering";
import ExpressionCalls from "../ExpressionCalls";

/**
 * Helper to parse cnx code and extract the expression from a variable declaration.
 * Parses: "void main() { u32 x <- <expression>; }"
 */
function extractExpression(exprText: string): ExpressionContext | null {
  const code = `void main() { u32 x <- ${exprText}; }`;
  const charStream = CharStream.fromString(code);
  const lexer = new CnxLexer(charStream);
  const tokenStream = new CommonTokenStream(lexer);
  const parser = new CnxParser(tokenStream);
  const tree = parser.program();

  const funcDecl = tree.declaration(0)?.functionDeclaration();
  if (!funcDecl) return null;

  const block = funcDecl.block();
  if (!block) return null;

  const stmt = block.statement(0);
  if (!stmt) return null;

  const varDecl = stmt.variableDeclaration();
  if (!varDecl) return null;

  return varDecl.expression() ?? null;
}

describe("ExpressionCalls.callsAnywhere (E0702)", () => {
  it.each([
    ["finds a call in a subscript's index", "arr[idx(1)]", true],
    ["finds a call in a call's argument", "f(g(1))", true],
    ["finds a call at the top too", "getValue() + 1", true],
    ["finds no call in a member read", "point.x + arr[i]", false],
  ])("%s", (_name, text, expected) => {
    const expr = extractExpression(text);
    expect(expr).not.toBeNull();
    expect(
      ExpressionCalls.callsAnywhere(SyntaxLowering.expression(expr!)),
    ).toBe(expected);
  });
});
