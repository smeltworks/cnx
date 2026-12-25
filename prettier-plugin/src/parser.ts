/**
 * Parser for the cnx Prettier plugin (#1364).
 *
 * This file used to be 1,993 lines converting ANTLR contexts into a bespoke AST
 * declared in `nodes.ts`. That conversion was the hand-maintained mapping of the
 * grammar, and it is what silently rotted when #572 moved the parser: it went on
 * referencing eight rules that no longer exist.
 *
 * Now it delegates to `CnxSourceParser`, the transpiler's single parse entry
 * point, hands Prettier the parse tree unchanged, and records around each token
 * the comments and blank lines the source had there.
 */

import { Token } from "antlr4ng";

import CnxSourceParser from "../../src/cnx/PARSE/2-Parse/CnxSourceParser";
import { CnxLexer } from "../../src/cnx/PARSE/2-Parse/grammar/CnxLexer";

import Cst from "./cst";
import IComment from "./types/IComment";
import ITokenSurroundings from "./types/ITokenSurroundings";
import TCstRoot from "./types/TCstRoot";

/** Prettier reports a parse failure through an error carrying `loc`. */
interface IPrettierSyntaxError extends Error {
  loc: { start: { line: number; column: number } };
}

/** Build the error Prettier expects, pointing at the first parse failure. */
function syntaxError(
  message: string,
  line: number,
  column: number,
): IPrettierSyntaxError {
  const error = new Error(message) as IPrettierSyntaxError;
  error.loc = { start: { line, column } };
  return error;
}

/** The line a token ends on; a block comment or a string can span several. */
function lastLineOf(token: Token): number {
  return token.line + (token.text ?? "").split("\n").length - 1;
}

/**
 * Record around every token what the source had there.
 *
 * A comment trails the token before it exactly when it starts on the line where
 * that token, or the comment behind it, ends. Any other comment leads the next
 * token. Nothing here may consult where the *formatter* will put the line
 * breaks: a predicate that does gives a different answer on the second run, and
 * the comment migrates. The printer holds up the other half of this -- it gives
 * a leading comment its own line, so parsing its output again decides the same.
 *
 * `grammar/Cnx.g4` skips whitespace, so a blank line is known only from the
 * numbers of the lines around it. They are measured from the end of whatever
 * stands directly above, be it a token or a comment: measured from anything
 * further up, the lines that lie in between read as a blank one.
 */
function recordSurroundings(tokens: Token[]): void {
  let previous: ITokenSurroundings | null = null;
  let previousEndLine: number | null = null;
  let leading: IComment[] = [];

  for (const token of tokens) {
    const blankLineAbove =
      previousEndLine !== null && token.line - previousEndLine > 1;
    const sharesLine = token.line === previousEndLine;
    previousEndLine = lastLineOf(token);

    // ADR-043: comments, and nothing else, are on the HIDDEN channel.
    if (token.channel === Token.HIDDEN_CHANNEL) {
      const comment: IComment = {
        value: token.text ?? "",
        block: token.type === CnxLexer.BLOCK_COMMENT,
        blankLineAbove,
      };
      const trails = sharesLine && leading.length === 0;
      if (previous !== null && trails) previous.trailing.push(comment);
      else leading.push(comment);
      continue;
    }

    const surroundings: ITokenSurroundings = {
      leading,
      trailing: [],
      blankLineAbove,
      followsLineComment: previous?.trailing.at(-1)?.block === false,
    };
    Cst.surround(token, surroundings);
    previous = surroundings;
    leading = [];
  }
}

/**
 * Parse cnx source into the parse tree Prettier will print.
 *
 * Throws on any syntax error: a formatter that cannot parse a file must leave
 * it alone rather than emit a guess.
 */
function parse(source: string): TCstRoot {
  const { tree, tokenStream, parseErrors } = CnxSourceParser.parse(source);

  if (parseErrors.length > 0) {
    const first = parseErrors[0];
    throw syntaxError(first.message, first.line, first.column);
  }

  tokenStream.fill();
  recordSurroundings(tokenStream.getTokens());
  return tree as TCstRoot;
}

export default parse;
