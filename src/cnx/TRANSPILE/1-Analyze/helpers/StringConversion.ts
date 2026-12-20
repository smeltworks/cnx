import type TExpression from "../../../types/syntax/TExpression";
import type IBaseAnalysisError from "../types/IBaseAnalysisError";

/** ADR-045's words for a string where it does not land, and the reverse */
class StringConversion {
  /** E0914: a string where a number goes */
  static stringAtNumber(leaf: TExpression, target: string): IBaseAnalysisError {
    return {
      code: "E0914",
      span: leaf.span,
      message: `A string value cannot be assigned to ${target}: '${leaf.written}'`,
      helpText:
        "A string lands only in a string<N> (ADR-045); a u8 array may be initialized by a string literal (ADR-035)",
    };
  }

  /** E0923: a value that is no string where a `string<N>` goes */
  static intoString(leaf: TExpression, target: string): IBaseAnalysisError {
    return {
      code: "E0923",
      span: leaf.span,
      message: `A value that is not a string cannot be assigned to ${target}: '${leaf.written}'`,
      helpText:
        "A string<N> holds only a string (ADR-045): a literal, another string<N>, a concatenation, a substring or a C string",
    };
  }
}

export default StringConversion;
