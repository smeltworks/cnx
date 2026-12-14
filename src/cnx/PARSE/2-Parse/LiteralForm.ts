/**
 * ADR-044 "Integer Literals" (owner ruling, 2026-10-03, #1728): an integer
 * literal is decimal, `0x` hexadecimal or `0b` binary. There is no octal
 * literal, so a decimal literal never has a leading zero: `010` is E0912.
 *
 * C reads `010` as 8. The transpiler read it as 10 in some places and as no
 * value in others, so one spelling could mean two numbers in one program.
 *
 * A string or character literal is carried into the output as written, so
 * each escape in it is one C reads: E0967 for one C rejects -- a code past
 * what a character holds, `\x` with no digit, a malformed or forbidden
 * universal character name -- or leaves undefined, such as `\q`.
 *
 * A token's spelling is syntax, so 1.2 reports it, off the tokens it already
 * lexed (#1991): every literal token is checked, wherever the grammar allows
 * one -- a const, a dimension, a bitmap field width, a case label, an operand.
 */

import type { CommonTokenStream, Token } from "antlr4ng";
import FormError from "./FormError";
import { CnxLexer } from "./grammar/CnxLexer";
import type ITranspileError from "../../types/ITranspileError";
import LiteralUtils from "../../utils/LiteralUtils";
import EscapeSequence from "../../utils/EscapeSequence";

/** The literal tokens whose text C reads escapes in */
const ESCAPED_TOKENS: ReadonlySet<number> = new Set([
  CnxLexer.STRING_LITERAL,
  CnxLexer.CHAR_LITERAL,
]);

/** The decimal literal tokens, suffixed or not; hex and binary have a prefix */
const DECIMAL_TOKENS: ReadonlySet<number> = new Set([
  CnxLexer.INTEGER_LITERAL,
  CnxLexer.SUFFIXED_DECIMAL,
]);

class LiteralForm {
  /**
   * E0912 for each decimal literal written with a leading zero, and E0967
   * for each escape C rejects or leaves undefined
   */
  static errorsIn(tokens: CommonTokenStream): ITranspileError[] {
    return [
      ...LiteralForm.leadingZeros(tokens),
      ...tokens
        .getTokens()
        .filter((token) => ESCAPED_TOKENS.has(token.type))
        .flatMap((token) => LiteralForm.escapeErrors(token)),
    ];
  }

  /** E0967 at each escape in `token` C rejects or leaves undefined */
  private static escapeErrors(token: Token): ITranspileError[] {
    const text = token.text ?? "";
    const errors: ITranspileError[] = [];
    let at = 0;
    while (at < text.length) {
      if (text[at] !== "\\") {
        at += 1;
        continue;
      }
      const problem = EscapeSequence.problem(text, at);
      if (problem !== null) {
        errors.push(
          FormError.at(
            { line: token.line, column: token.column + at },
            "E0967",
            problem.message,
            problem.help,
          ),
        );
      }
      at += EscapeSequence.at(text, at).length;
    }
    return errors;
  }

  private static leadingZeros(tokens: CommonTokenStream): ITranspileError[] {
    return tokens
      .getTokens()
      .filter(
        (token) =>
          DECIMAL_TOKENS.has(token.type) &&
          LiteralUtils.hasLeadingZero(token.text ?? ""),
      )
      .map((token) =>
        FormError.at(
          token,
          "E0912",
          `Integer literal '${token.text}' has a leading zero: cnx has no octal literal (ADR-044)`,
          "Write the value in decimal without the leading zero, or as 0x... or 0b...",
        ),
      );
  }
}

export default LiteralForm;
