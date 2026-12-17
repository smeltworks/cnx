/**
 * The source of a regular expression for each C token a scan of C code
 * matches whole, so that no name is read inside one (C11 6.4). A scan joins
 * the ones it needs with `anyOf`, a name last.
 */
class CTokenSource {
  /** A string literal, its escapes included */
  static readonly STRING_LITERAL = String.raw`"(?:[^"\\\n]|\\.)*"`;

  /** A character constant, its escapes included */
  static readonly CHARACTER_CONSTANT = String.raw`'(?:[^'\\\n]|\\.)*'`;

  /**
   * A C++ raw string literal, `R"tag(...)tag"` with any prefix, read whole:
   * what it holds is no code, quotes and newlines included
   */
  static readonly RAW_STRING_LITERAL = String.raw`(?:u8|[uUL])?R"([^()\\\s]{0,16})\([\s\S]*?\)\1"`;

  /** A block comment */
  static readonly BLOCK_COMMENT = String.raw`/\*[\s\S]*?\*/`;

  /** A line comment */
  static readonly LINE_COMMENT = String.raw`//[^\n]*`;

  /**
   * A preprocessing number (C11 6.4.8): `1e+5` and `0x1p-3` are one token
   * each, and so is `1e+X`, whose `X` is no name
   */
  static readonly PP_NUMBER = String.raw`\.?\d(?:[eEpP][+-]|[\w.])*`;

  /** A name, captured as group 1 */
  static readonly NAME = String.raw`([A-Za-z_]\w*)`;

  /** One regular expression matching the first of `alternatives` that matches */
  static anyOf(alternatives: readonly string[], flags: string): RegExp {
    return new RegExp(alternatives.join("|"), flags);
  }
}

export default CTokenSource;
