import { CharStream, CommonTokenStream } from "antlr4ng";

import { CLexer } from "../../src/cnx/PARSE/2-Parse/c/grammar/CLexer";
import { CParser } from "../../src/cnx/PARSE/2-Parse/c/grammar/CParser";

/**
 * The syntax errors the C grammar reports for a header's text.
 *
 * `HeaderParser.parseC` removes the error listeners, so nothing in the
 * transpiler can say whether a header was read by the grammar's rules or by
 * its error recovery. This builds its own lexer and parser to count what that
 * hides: the measurement `parseC` cites, and the tests that hold a construct
 * to a rule of the grammar.
 */
class CHeaderSyntaxErrors {
  /**
   * How many errors the lexer and the parser report for `source`.
   *
   * Both are counted because production removes both listeners: a count of the
   * parser's alone would be too low, and the lexer's findings would be printed
   * in the middle of the caller's own output.
   */
  static count(source: string): number {
    let count = 0;
    const listener = {
      syntaxError(): void {
        count += 1;
      },
      reportAmbiguity(): void {},
      reportAttemptingFullContext(): void {},
      reportContextSensitivity(): void {},
    };

    const lexer = new CLexer(CharStream.fromString(source));
    lexer.removeErrorListeners();
    lexer.addErrorListener(listener);

    const parser = new CParser(new CommonTokenStream(lexer));
    parser.removeErrorListeners();
    parser.addErrorListener(listener);

    try {
      parser.compilationUnit();
    } catch {
      count += 1;
    }
    return count;
  }
}

export default CHeaderSyntaxErrors;
