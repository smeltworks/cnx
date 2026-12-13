import ConstantEvaluator from "./ConstantEvaluator";
import invariant from "./invariant";
import type IEvaluation from "../types/IEvaluation";
import type IEvaluations from "../types/IEvaluations";
import type ITypingContext from "../types/ITypingContext";
import type IAssignmentSyntax from "../types/syntax/IAssignmentSyntax";
import type TExpression from "../types/syntax/TExpression";
import type TExpressionOf from "../types/syntax/TExpressionOf";

/**
 * #1754: reads 2.1's evaluations, the one decision of the type each operation
 * runs at. Nothing decides one here: a context with no evaluations, or an
 * operation they never decided, is a defect in whoever typed it, so it throws
 * rather than deciding again.
 */
class Evaluated {
  /** The nodes 2.1 decides an evaluation for, and the typer reads it of */
  static isOperation(
    expr: TExpression,
  ): expr is TExpressionOf<"unary" | "ternary" | "binary"> {
    return (
      expr.kind === "unary" || expr.kind === "ternary" || expr.kind === "binary"
    );
  }

  /** An operator node's: a binary at any level, a unary or a ternary */
  static operation(expr: TExpression, ctx: ITypingContext): IEvaluation {
    return Evaluated.decided(
      Evaluated.store(ctx).of,
      expr,
      "2.1 never decided this operation's evaluation",
    );
  }

  /** A compound assignment's operation, `y op<- b` */
  static compound(site: IAssignmentSyntax, ctx: ITypingContext): IEvaluation {
    return Evaluated.decided(
      Evaluated.store(ctx).compounds,
      site,
      "2.1 never decided this compound assignment's evaluation",
    );
  }

  /** A `safe_div` or `safe_mod` call's division, by its call chain */
  static division(call: TExpression, ctx: ITypingContext): IEvaluation {
    return Evaluated.decided(
      Evaluated.store(ctx).divisions,
      call,
      "2.1 never decided this safe division's evaluation",
    );
  }

  /**
   * The value of an operand an operation checks, an integer or a float, when
   * it is known at compile time; else null. One fold, so E0811 and the
   * divisor helper 2.2 plans agree (#1790 review).
   */
  static operandValue(expr: TExpression, ctx: ITypingContext): number | null {
    return ConstantEvaluator.numberOf(
      Evaluated.decided(
        Evaluated.store(ctx).operands,
        expr,
        "2.1 never folded this operand's value",
      ),
    );
  }

  /** What 2.1 decided for `key`; one it never decided is a defect upstream */
  private static decided<K, V>(
    store: Pick<ReadonlyMap<K, V>, "get">,
    key: K,
    undecided: string,
  ): V {
    const value = store.get(key);
    invariant(value !== undefined, undecided);
    return value;
  }

  private static store(ctx: ITypingContext): IEvaluations {
    invariant(
      ctx.evaluations !== null,
      "an operation is typed from 2.1's evaluations, and this context carries none",
    );
    return ctx.evaluations;
  }
}

export default Evaluated;
