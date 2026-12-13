import type TExpression from "../types/syntax/TExpression";
import type TSyntaxPart from "../types/syntax/TSyntaxPart";
import ExpressionChildren from "./ExpressionChildren";
import TypeParts from "./TypeParts";
import DeclarationParts from "./DeclarationParts";
import type IProgramSyntax from "../types/syntax/IProgramSyntax";

/**
 * Every expression in one part of 1.2's syntax, nested ones included, through
 * the types an expression names (a cast's, a `sizeof`'s) and the dimensions
 * those types carry (#1991). A rule that asks "is there an X anywhere here"
 * reads this instead of walking the parse tree.
 */
class ExpressionNodes {
  static of(part: TSyntaxPart): readonly TExpression[] {
    return part.kind === "type"
      ? TypeParts.inside(part).flatMap(ExpressionNodes.of)
      : ExpressionNodes.expression(part.expression);
  }

  /** Every expression of every declaration in a program */
  static ofProgram(program: IProgramSyntax): readonly TExpression[] {
    return program.members.flatMap((member) =>
      DeclarationParts.of(member.declaration).flatMap(ExpressionNodes.of),
    );
  }

  /**
   * Every type part a program writes: each declaration's, then the types the
   * expressions inside it name, each with the modifier written on it. A rule
   * about written types reads this one walk (#2726 review)
   */
  static typePartsOfProgram(program: IProgramSyntax): readonly TSyntaxPart[] {
    return program.members.flatMap((member) =>
      ExpressionNodes.typePartsIn(DeclarationParts.of(member.declaration)),
    );
  }

  /** Every type part `parts` write: each type part, then the types the expressions inside each name */
  static typePartsIn(parts: readonly TSyntaxPart[]): readonly TSyntaxPart[] {
    return parts.flatMap((part) => [
      ...(part.kind === "type" ? [part] : []),
      ...ExpressionNodes.of(part).flatMap(ExpressionNodes.namedTypes),
    ]);
  }

  /** `expr` and every expression nested in it, but not through a type */
  static direct(expr: TExpression): readonly TExpression[] {
    return [
      expr,
      ...ExpressionChildren.of(expr).flatMap(ExpressionNodes.direct),
    ];
  }

  private static expression(expr: TExpression): readonly TExpression[] {
    return ExpressionNodes.direct(expr).flatMap((node) => [
      node,
      ...ExpressionNodes.namedTypes(node).flatMap(ExpressionNodes.of),
    ]);
  }

  /** The types an expression names: a cast's, with the modifier written on it */
  static namedTypes(expr: TExpression): readonly TSyntaxPart[] {
    if (expr.kind === "cast") {
      return [TypeParts.part(expr.type, expr.overflow, expr.overflowBounds)];
    }
    return [];
  }
}

export default ExpressionNodes;
