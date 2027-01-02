import { DefaultErrorStrategy, Token } from "antlr4ng";
import type {
  Parser,
  ParserRuleContext,
  RecognitionException,
  TokenStream,
} from "antlr4ng";
import { CParser, CompoundStatementContext } from "./grammar/CParser";

/**
 * How the parser of a C header goes on behind a declaration it cannot read.
 *
 * The parser's own recovery invents a token it misses where the next one
 * could follow it. Behind a declarator it took for a function's, with no body
 * there, it invented the `{`, and read the rest of the header as that body:
 * every declaration behind the unreadable one was lost.
 *
 * Here the `{` of a block is never invented. The declaration the parser
 * could not read ends where C ends it: behind the `;` at the depth of
 * brackets it started at, or behind the body that does follow. What stands
 * behind that is read as the header's next declaration.
 */
class CHeaderRecovery extends DefaultErrorStrategy {
  /** How much deeper in brackets each token leaves the parser */
  private static readonly DEPTH_CHANGES: ReadonlyMap<number, number> = new Map([
    [CParser.LeftParen, 1],
    [CParser.LeftBracket, 1],
    [CParser.LeftBrace, 1],
    [CParser.RightParen, -1],
    [CParser.RightBracket, -1],
    [CParser.RightBrace, -1],
  ]);

  /**
   * @public the parser asks this where it misses a token: whether to go on
   * as if the token stood there. Never for the `{` that opens a block
   */
  override singleTokenInsertion(recognizer: Parser): boolean {
    return (
      CHeaderRecovery.ownerOfUnopenedBlock(recognizer) === null &&
      super.singleTokenInsertion(recognizer)
    );
  }

  /**
   * @public the parser calls this where a rule could not go on. Behind a
   * function's declarator with no body, the rest of that declaration is read
   * past first
   */
  override recover(recognizer: Parser, error: RecognitionException): void {
    const owner = CHeaderRecovery.ownerOfUnopenedBlock(recognizer);
    if (owner !== null) {
      CHeaderRecovery.skipToEndOf(owner, recognizer);
    }
    super.recover(recognizer, error);
  }

  /**
   * What the block belongs to that the parser is at and has read no `{` of, a
   * function definition as a rule; null where the parser is at no such block
   */
  private static ownerOfUnopenedBlock(
    recognizer: Parser,
  ): ParserRuleContext | null {
    const block = recognizer.context;
    return block instanceof CompoundStatementContext &&
      block.getChildCount() === 0
      ? block.parent
      : null;
  }

  /** Reads past the tokens that are left of what `owner` declares, which has no block where the parser is */
  private static skipToEndOf(
    owner: ParserRuleContext,
    recognizer: Parser,
  ): void {
    const tokens = recognizer.tokenStream;
    let depth = CHeaderRecovery.depthAt(tokens, owner);
    for (;;) {
      const type = tokens.LA(1);
      const change = CHeaderRecovery.DEPTH_CHANGES.get(type) ?? 0;
      // The end of the header, or of a block the declaration stands in
      if (type === Token.EOF || depth + change < 0) return;
      recognizer.consume();
      depth += change;
      const endsHere =
        depth === 0 && (type === CParser.Semi || type === CParser.RightBrace);
      if (endsHere) return;
    }
  }

  /** How many brackets `owner` has opened and not closed in front of the parser's next token */
  private static depthAt(
    tokens: TokenStream,
    owner: ParserRuleContext,
  ): number {
    let depth = 0;
    for (let at = owner.start!.tokenIndex; at < tokens.index; at++) {
      depth += CHeaderRecovery.DEPTH_CHANGES.get(tokens.get(at).type) ?? 0;
    }
    return depth;
  }
}

export default CHeaderRecovery;
