/**
 * #1668: 2.2's readings of the one operand typer's facts -- the policy rows
 * for the plan's typing sites, which the design (§5) keeps in one 2-Plan
 * module because several sites share them. The typer reports facts; each row
 * here decides what one site does with them, and nowhere else does.
 */
import type IOperandType from "../../types/IOperandType";
import type ITypingContext from "../../types/ITypingContext";
import type TExpression from "../../types/syntax/TExpression";
import Evaluated from "../../utils/Evaluated";
import ExpressionChildren from "../../utils/ExpressionChildren";
import invariant from "../../utils/invariant";
import LiteralUtils from "../../utils/LiteralUtils";

class PlanTyping {
  /**
   * An operand's value where it is written, when it is known at compile
   * time: 2.1's fold (#1754), the one E0811 reads too
   */
  static constantValue(
    expr: TExpression,
    typing: ITypingContext,
  ): number | null {
    return Evaluated.operandValue(expr, typing);
  }

  /**
   * Whether each literal in an expression is an `int` to C as cnx writes it
   * with no suffix: it has none in cnx (`5u8` is a `u8`), and it fits the
   * target's `int`. A larger one is a `long`, or an `unsigned int` in
   * hexadecimal (C11 6.4.4.1p5).
   */
  static holdsPlainInts(expr: TExpression, typing: ITypingContext): boolean {
    const target = typing.program.target();
    invariant(
      target.kind === "resolved",
      "Stage 3b halts a run whose target did not resolve",
    );
    const limit = 2 ** (target.description.int_bits - 1) - 1;
    const isPlain = (part: TExpression): boolean => {
      if (part.kind !== "literal") {
        return ExpressionChildren.of(part).every(isPlain);
      }
      const value = LiteralUtils.integerValue(part.text);
      return (
        LiteralUtils.typeOf(part.text) === "int" &&
        value !== null &&
        value <= limit
      );
    };
    return isPlain(expr);
  }

  /**
   * The type a cast converts FROM, for ADR-024's saturation decision: the
   * typer's type, so a call, a callback, a struct field, an element and a C
   * or C++ header's value are typed like a variable, and a float among them
   * saturates. A Boolean -- `!k`, a comparison -- is the typer's `bool`,
   * whatever its operand was: `(u32)!k` converts 0 or 1, nothing to saturate.
   */
  static castSourceType(t: IOperandType | null): string | null {
    return t?.typeName ?? null;
  }
}

export default PlanTyping;
