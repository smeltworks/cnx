import ExpressionShape from "../../../utils/ExpressionShape";
import ForeignTypeFacts from "../../../utils/ForeignTypeFacts";
import type TExpression from "../../../types/syntax/TExpression";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IHeaderVariable from "../types/IHeaderVariable";

/**
 * The header variable a value names, read for what the typer leaves out: a
 * C pointer, which `ForeignTypeFacts` leaves untyped. The one lookup 2.1
 * takes of it, for E0969's pointer and for the C type a C callee's
 * argument has (`CHandleArgument.cTypeOf`).
 */
class HeaderVariable {
  /**
   * The header variable `value` is, named bare or through `global.`, with
   * nothing after the name: its C name and its declared type. Null for
   * anything else, a header array included.
   */
  static named(
    value: TExpression,
    context: IAnalysisContext,
  ): IHeaderVariable | null {
    const head = ExpressionShape.placeHeadOf(value);
    const identifier = head.identifier;
    if (identifier === null || head.ops.length !== head.opsConsumed) {
      return null;
    }
    const binding = context.program.bindValue(
      context.sourceFile,
      head.root,
      identifier.name,
      { line: identifier.span.line, column: identifier.span.column },
    );
    if (binding?.kind !== "foreign") return null;
    const symbol = ForeignTypeFacts.foreignSymbol(
      context.symbolTable,
      binding.name,
    );
    if (symbol?.kind !== "variable" || !symbol.type || symbol.isArray) {
      return null;
    }
    return { name: binding.name, type: symbol.type };
  }
}

export default HeaderVariable;
