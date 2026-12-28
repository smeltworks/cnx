import ConstantEvaluator from "./ConstantEvaluator";
import invariant from "./invariant";
import type IEvaluation from "../types/IEvaluation";
import type IEvaluations from "../types/IEvaluations";
import type IBoundedStore from "../types/IBoundedStore";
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

  /**
   * ADR-044 (#2602): each value stored into a bounded place, folded at the
   * place's type (`IEvaluations.stores`)
   */
  static boundedStores(
    ctx: ITypingContext,
  ): ReadonlyMap<TExpression, IBoundedStore> {
    return Evaluated.store(ctx).stores;
  }

  /**
   * ADR-044 (#2602): each argument passed to a bounded parameter, folded at
   * the parameter's type (`IEvaluations.arguments`)
   */
  static boundedArguments(
    ctx: ITypingContext,
  ): ReadonlyMap<TExpression, IBoundedStore> {
    return Evaluated.store(ctx).arguments;
  }

  /**
   * ADR-044 (#2602): each safe division's quotient known at compile time,
   * stored into a bounded output (`IEvaluations.quotients`)
   */
  static boundedQuotients(
    ctx: ITypingContext,
  ): ReadonlyMap<TExpression, IBoundedStore> {
    return Evaluated.store(ctx).quotients;
  }

  /**
   * The integer type an argument no parameter types is evaluated at, null for
   * a macro's that is written as it stands, and undefined for any other
   * (`IEvaluations.untypedArguments`)
   */
  static untypedArgument(
    argument: TExpression,
    ctx: ITypingContext,
  ): string | null | undefined {
    return Evaluated.store(ctx).untypedArguments.get(argument);
  }

  /**
   * The integer type C or C++ is handed an argument at, where the
   * parameter's type comes from the argument; undefined for any other
   * (`IEvaluations.passedTypes`)
   */
  static passedType(
    argument: TExpression,
    ctx: ITypingContext,
  ): string | undefined {
    return Evaluated.store(ctx).passedTypes.get(argument);
  }

  /** Every `safe_div` and `safe_mod` 2.1 evaluated, by its call (`IEvaluations.divisions`) */
  static divisions(ctx: ITypingContext): ReadonlyMap<TExpression, IEvaluation> {
    return Evaluated.store(ctx).divisions;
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
