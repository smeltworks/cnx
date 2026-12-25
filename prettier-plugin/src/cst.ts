/**
 * CST helpers for the cnx Prettier plugin (#1364).
 *
 * The plugin prints ANTLR's parse tree directly rather than converting it to a
 * bespoke AST first. That conversion layer is what rotted in the previous
 * implementation: it was a second, hand-maintained model of a grammar ANTLR
 * already generates typed nodes and a rule index for.
 *
 * Everything here is a view over `ParserRuleContext` / `TerminalNode`.
 */

import { TerminalNode, Token } from "antlr4ng";

import { CnxParser } from "../../src/cnx/PARSE/2-Parse/grammar/CnxParser";

import ITokenSurroundings from "./types/ITokenSurroundings";
import TCstNode from "./types/TCstNode";

/** A token with what the parser found around it. */
type TSurroundedToken = Token & { surroundings?: ITokenSurroundings };

class Cst {
  /**
   * True when the node is a token rather than a rule context.
   *
   * Structural rather than `instanceof`: the plugin and the transpiler can end
   * up holding separate `antlr4ng` module instances, and `instanceof` silently
   * returns false across them. Only a token carries `symbol`.
   */
  static isTerminal(node: TCstNode): node is TerminalNode {
    return "symbol" in node;
  }

  /** The generated rule index, or null for a token. */
  static ruleIndexOf(node: TCstNode): number | null {
    return Cst.isTerminal(node) ? null : node.ruleIndex;
  }

  /** The generated rule name, or null for a token. Diagnostics only. */
  static ruleNameOf(node: TCstNode): string | null {
    const index = Cst.ruleIndexOf(node);
    return index === null ? null : (CnxParser.ruleNames[index] ?? null);
  }

  /** Record what the source had around a token. */
  static surround(token: Token, surroundings: ITokenSurroundings): void {
    (token as TSurroundedToken).surroundings = surroundings;
  }

  /** What the source had around this token, or around a rule's first one. */
  static surroundingsOf(node: TCstNode): ITokenSurroundings {
    const token: TSurroundedToken | null = Cst.isTerminal(node)
      ? node.symbol
      : node.start;
    if (token?.surroundings === undefined) {
      // Printing on would drop the token's comments without a word.
      throw new Error("cnx formatter found a token its parser did not record");
    }
    return token.surroundings;
  }

  /** True for the synthetic end-of-file token, which contributes no text. */
  static isEndOfFile(node: TCstNode): boolean {
    return Cst.isTerminal(node) && node.symbol.type === Token.EOF;
  }

  /** Source text: a token's own text, or a context's joined token text. */
  static textOf(node: TCstNode): string {
    return node.getText() ?? "";
  }

  /** Children of a context, never null. */
  static childrenOf(node: TCstNode): TCstNode[] {
    if (Cst.isTerminal(node)) return [];
    return (node.children ?? []) as TCstNode[];
  }

  /** Character offset of the first character, for Prettier's locStart. */
  static startOffsetOf(node: TCstNode): number {
    if (Cst.isTerminal(node)) return node.symbol.start;
    return node.start?.start ?? 0;
  }

  /** Character offset of the last character, for Prettier's locEnd. */
  static endOffsetOf(node: TCstNode): number {
    if (Cst.isTerminal(node)) return node.symbol.stop;
    return node.stop?.stop ?? 0;
  }

  /** True when this node's first token carries leading comments. */
  static hasLeadingComments(node: TCstNode): boolean {
    return Cst.surroundingsOf(node).leading.length > 0;
  }

  /**
   * True when any token inside this node carries a trailing line comment.
   *
   * A line comment is emitted with `lineSuffix`, which defers it to the next
   * newline the layout produces. In a layout that never breaks, two of them
   * reach the same newline and the second ends up nested inside the first --
   * one comment silently swallowing another. Layouts consult this to decide
   * whether they must break, which depends on the comments alone and not on
   * the line widths, so it cannot drift the way a width-driven group would.
   */
  static containsTrailingLineComment(node: TCstNode): boolean {
    if (Cst.isTerminal(node)) {
      const { trailing } = Cst.surroundingsOf(node);
      return trailing.some((comment) => !comment.block);
    }
    return Cst.childrenOf(node).some((child) =>
      Cst.containsTrailingLineComment(child),
    );
  }
}

export default Cst;
