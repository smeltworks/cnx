import ExpressionShape from "../../../utils/ExpressionShape";
import OperandTyper from "../../../utils/OperandTyper";
import type ITypingContext from "../../../types/ITypingContext";
import type IAssignmentSyntax from "../../../types/syntax/IAssignmentSyntax";
import type TExpression from "../../../types/syntax/TExpression";
import type TPostfixOpSyntax from "../../../types/syntax/TPostfixOpSyntax";

/**
 * ADR-044 (#2602), "A literal step must be smaller than the bounds' span":
 * the step a write adds to or takes from its own place -- `p +<- k`,
 * `p -<- k`, `p <- p + k`, `p <- k + p`, `p <- p - k`. Any other write has
 * none: `*`, a step minus the place (`k - p`), and an operation whose other
 * operand is not the place.
 */
class BoundedStep {
  /** The step `site` writes into its target, or null */
  static of(
    site: IAssignmentSyntax,
    context: ITypingContext,
  ): TExpression | null {
    if (site.value.kind === "missing") return null;
    if (site.operator === "+<-" || site.operator === "-<-") return site.value;
    if (site.operator !== "<-") return null;
    const value = ExpressionShape.unparenthesized(site.value);
    if (value.kind !== "binary" || value.operands.length !== 2) return null;
    const operator = value.operators[0];
    if (operator !== "+" && operator !== "-") return null;
    const [left, right] = value.operands;
    if (BoundedStep.samePlace(site.target, left, context)) return right;
    return operator === "+" &&
      BoundedStep.samePlace(site.target, right, context)
      ? left
      : null;
  }

  /**
   * Whether two places are one: their roots bind to the same declaration,
   * as 1.4 bound them, so `p`, `this.p` and `global.p` can be one place and
   * a local that shadows `p` is not; and the members and elements after the
   * root are the same, with no call among them. Anything else is not the
   * place, which leaves the write to be narrowed at run time.
   */
  private static samePlace(
    first: TExpression,
    second: TExpression,
    context: ITypingContext,
  ): boolean {
    const a = BoundedStep.rooted(ExpressionShape.unparenthesized(first));
    const b = BoundedStep.rooted(ExpressionShape.unparenthesized(second));
    if (a === null || b === null || a.rest.length !== b.rest.length) {
      return false;
    }
    return (
      BoundedStep.sameBinding(a.root, b.root, context) &&
      a.rest.every((op, index) =>
        BoundedStep.sameOperation(op, b.rest[index], context),
      )
    );
  }

  /** A place as the name it starts from, and the operations after it */
  private static rooted(
    place: TExpression,
  ): { root: TExpression; rest: readonly TPostfixOpSyntax[] } | null {
    if (place.kind === "identifier") return { root: place, rest: [] };
    if (place.kind !== "postfix") return null;
    if (place.primary.kind === "identifier") {
      return { root: place.primary, rest: place.ops };
    }
    if (place.primary.kind === "root" && place.ops[0]?.kind === "member") {
      return {
        root: { ...place, ops: place.ops.slice(0, 1) },
        rest: place.ops.slice(1),
      };
    }
    return null;
  }

  private static sameBinding(
    first: TExpression,
    second: TExpression,
    context: ITypingContext,
  ): boolean {
    const a = OperandTyper.typeOf(first, context)?.binding ?? null;
    const b = OperandTyper.typeOf(second, context)?.binding ?? null;
    if (a?.kind === "local" && b?.kind === "local") {
      return a.declaration === b.declaration;
    }
    if (a?.kind === "variable" && b?.kind === "variable") {
      return a.symbol === b.symbol;
    }
    return false;
  }

  private static sameOperation(
    first: TPostfixOpSyntax,
    second: TPostfixOpSyntax,
    context: ITypingContext,
  ): boolean {
    if (first.kind === "member" && second.kind === "member") {
      return first.name === second.name;
    }
    if (first.kind === "subscript" && second.kind === "subscript") {
      return (
        BoundedStep.sameIndex(first.start, second.start, context) &&
        BoundedStep.sameIndex(first.length, second.length, context)
      );
    }
    return false;
  }

  /**
   * Two indexes that select the same element: one literal, or one name read
   * with no side effect. Any other index may differ between its two reads.
   */
  private static sameIndex(
    first: TExpression,
    second: TExpression,
    context: ITypingContext,
  ): boolean {
    const a = ExpressionShape.unparenthesized(first);
    const b = ExpressionShape.unparenthesized(second);
    if (a.kind === "literal" && b.kind === "literal") return a.text === b.text;
    if (a.kind !== "identifier" || b.kind !== "identifier") return false;
    return (
      a.name === b.name &&
      OperandTyper.typeOf(a, context)?.hasSideEffect === false &&
      BoundedStep.sameBinding(a, b, context)
    );
  }
}

export default BoundedStep;
