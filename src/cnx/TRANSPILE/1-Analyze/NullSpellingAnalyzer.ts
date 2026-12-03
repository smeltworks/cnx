/**
 * ADR-046 (#2559): cnx writes C's null pointer `C_NULL` -- E0949.
 *
 * Owner ruling (#2559): cnx values are never null (ADR-039); only a C pointer
 * can be, so its null is spelled to say it is for C interop only. C's `NULL`
 * is parsed only so that it is rejected with a code and a help naming
 * `C_NULL`, rather than as a parse error. Generated C still writes `NULL`
 * (`nullptr` in C++).
 */

import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import ProgramAccesses from "../../utils/ProgramAccesses";
import INullSpellingError from "./types/INullSpellingError";

class NullSpellingAnalyzer {
  public analyze(program: IProgramSyntax): INullSpellingError[] {
    return ProgramAccesses.expressions(program)
      .filter(
        (expr) =>
          expr.kind === "literal" &&
          expr.literalKind === "null" &&
          expr.text === "NULL",
      )
      .map((expr) => ({
        code: "E0949",
        span: expr.span,
        aboutItsPosition: true,
        message: "'NULL' is not cnx: C's null pointer is written 'C_NULL'",
        helpText:
          "Write C_NULL (ADR-046). Only a C pointer can be null, and the C_ says so; the generated C still writes NULL.",
      }));
  }
}

export default NullSpellingAnalyzer;
