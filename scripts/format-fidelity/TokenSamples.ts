import { Token } from "antlr4ng";

import { CnxParser } from "../../src/cnx/PARSE/2-Parse/grammar/CnxParser";

/**
 * One text for each kind of token, to write programs with.
 *
 * A keyword or an operator is its own text, and the parser has it. Only the
 * tokens with more than one text are listed here.
 */
class TokenSamples {
  /**
   * A formatter that looks into a token changes the program. So the string has
   * two blanks and what starts a comment outside it, the character has a quote,
   * and the number has a capital letter.
   */
  private static readonly TEXTS: Readonly<Record<string, string>> = {
    IDENTIFIER: "name",
    INTEGER_LITERAL: "5",
    HEX_LITERAL: "0xFF",
    BINARY_LITERAL: "0b101",
    FLOAT_LITERAL: "1.5E+3",
    SUFFIXED_DECIMAL: "42u8",
    SUFFIXED_HEX: "0xFFu16",
    SUFFIXED_BINARY: "0b1U8",
    SUFFIXED_FLOAT: "3.14f32",
    STRING_LITERAL: String.raw`"a  // b \" /* c"`,
    CHAR_LITERAL: "'\"'",
    INCLUDE_DIRECTIVE: "#include <a.h>",
    DEFINE_FLAG: "#define FLAG",
    DEFINE_WITH_VALUE: "#define SIZE 5",
    DEFINE_FUNCTION: "#define MAX(a) a",
    IFDEF_DIRECTIVE: "#ifdef FLAG",
    IFNDEF_DIRECTIVE: "#ifndef FLAG",
    ELSE_DIRECTIVE: "#else",
    ENDIF_DIRECTIVE: "#endif",
    PRAGMA_DIRECTIVE: "#pragma target teensy41",
  };

  static textOf(type: number): string {
    if (type === Token.EOF) return "";
    const literal = CnxParser.literalNames[type];
    if (literal) return literal.slice(1, -1);
    const name = CnxParser.symbolicNames[type] ?? "";
    const text = TokenSamples.TEXTS[name];
    if (text !== undefined) return text;
    throw new Error(
      `The check itself is broken: TokenSamples has no text for ${name}`,
    );
  }
}

export default TokenSamples;
