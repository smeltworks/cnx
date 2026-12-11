import type IBitmapFieldTarget from "../types/IBitmapFieldTarget";
import type ITypingContext from "../types/ITypingContext";
import type IProgramSyntax from "../types/syntax/IProgramSyntax";
import type TExpression from "../types/syntax/TExpression";
import type TPostfixOpSyntax from "../types/syntax/TPostfixOpSyntax";
import ConstantFold from "./ConstantFold";
import ConstExprLowering from "./ConstExprLowering";
import DeclarationParts from "./DeclarationParts";
import ExpressionNodes from "./ExpressionNodes";

/**
 * How long a subscript is (ADR-007): `x[start, n]`'s `n`, when it folds.
 *
 * One rule, `of`, and one stored answer per file, `ofProgram`. 2.1 folds
 * every subscript length of a file once and hands the map on beside its value
 * positions (`IFileAnalysis.subscriptWidths`); E0872, 2.2's plans and 2.3's
 * masks read the map and never fold a length again (third review of #2604).
 * `OperandTyper` still calls `of` each time it types a chain, which is the
 * typer's own repeat (#2627).
 */
class SubscriptWidth {
  /**
   * The rule: a length that folds, in the constants visible where it is
   * written, to a positive number. Null for a length known only at run time,
   * and for one that folds to 0 or less.
   */
  static of(
    length: TExpression | null | undefined,
    context: ITypingContext,
  ): number | null {
    if (!length) return null;
    const value = ConstExprLowering.valueOf(
      length,
      ConstantFold.environment(context.program, context.sourceFile),
    );
    return value !== undefined && value > 0 ? value : null;
  }

  /** Every subscript length the file writes, folded once by `of` */
  static ofProgram(
    program: IProgramSyntax,
    context: ITypingContext,
  ): ReadonlyMap<TExpression, number> {
    const widths = new Map<TExpression, number>();
    const nodes = program.members.flatMap(({ declaration }) =>
      DeclarationParts.of(declaration).flatMap(ExpressionNodes.of),
    );
    for (const node of nodes) {
      if (node.kind !== "postfix") continue;
      for (const op of node.ops) {
        if (op.kind !== "subscript" || op.length === null) continue;
        const width = SubscriptWidth.of(op.length, context);
        if (width !== null) widths.set(op.length, width);
      }
    }
    return widths;
  }

  /**
   * How many bits a write that writes bits stores, read from the stored
   * widths: a bitmap field's declared width, one bit for `x[start]`, or the
   * stored length of `x[start, n]`. Null for a length known only at run time.
   * E0872, 2.2's plans and the register store all ask it.
   */
  static written(
    field: IBitmapFieldTarget | null,
    last: TPostfixOpSyntax | undefined,
    widths: ReadonlyMap<TExpression, number>,
  ): number | null {
    if (field !== null) return field.layout.width;
    if (last?.kind !== "subscript") return null;
    return last.length === null ? 1 : (widths.get(last.length) ?? null);
  }
}

export default SubscriptWidth;
