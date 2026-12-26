import ExpressionShape from "../../../utils/ExpressionShape";
import ForeignTypeFacts from "../../../utils/ForeignTypeFacts";
import type TExpression from "../../../types/syntax/TExpression";
import type ITypingContext from "../../../types/ITypingContext";
import type IHeaderVariable from "../types/IHeaderVariable";

/**
 * The header variable a value names, read for what the typer leaves out: a
 * C pointer, which `ForeignTypeFacts` leaves untyped. The one lookup 2.1
 * and 2.2 take of it: E0969's pointer, the C type a C callee's argument has
 * (`CHandleArgument.cTypeOf`), and the type 2.2 takes its address by: an
 * lvgl font `lv_font_montserrat_32` of type `lv_font_t` (#985; #2058 for
 * C++), and `global.c_text` as `c_text` to a `const char **`.
 */
class HeaderVariable {
  /**
   * The header variable `value` is, named bare or through `global.`, with
   * nothing after the name: its C name and its declared type. Null for
   * anything else, a header array included.
   */
  static named(
    value: TExpression,
    context: Pick<ITypingContext, "program" | "sourceFile" | "symbolTable">,
  ): IHeaderVariable | null {
    const head = ExpressionShape.placeHeadOf(value);
    if (head.ops.length !== head.opsConsumed) return null;
    const symbol = HeaderVariable.symbolAt(head, context);
    if (symbol?.kind !== "variable" || !symbol.type || symbol.isArray) {
      return null;
    }
    return { name: symbol.name, type: symbol.type };
  }

  /**
   * Whether `value` begins at a declaration of a header, whatever follows
   * its name: `box->data`'s `box`, `get_data()`'s function. A macro is no
   * declaration.
   */
  static isRootOf(
    value: TExpression,
    context: Pick<ITypingContext, "program" | "sourceFile" | "symbolTable">,
  ): boolean {
    return (
      HeaderVariable.symbolAt(ExpressionShape.placeHeadOf(value), context) !==
      undefined
    );
  }

  /** What a header declares by the name at the head of a value, if it does */
  private static symbolAt(
    head: ReturnType<typeof ExpressionShape.placeHeadOf>,
    context: Pick<ITypingContext, "program" | "sourceFile" | "symbolTable">,
  ): ReturnType<typeof ForeignTypeFacts.foreignSymbol> {
    const identifier = head.identifier;
    if (identifier === null) return undefined;
    const binding = context.program.bindValue(
      context.sourceFile,
      head.root,
      identifier.name,
      { line: identifier.span.line, column: identifier.span.column },
    );
    return binding?.kind === "foreign"
      ? ForeignTypeFacts.foreignSymbol(context.symbolTable, binding.name)
      : undefined;
  }
}

export default HeaderVariable;
