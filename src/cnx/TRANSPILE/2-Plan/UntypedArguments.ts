/**
 * The integer literals of the arguments that no parameter types: those behind
 * a C function's `...`, or given to one declared `f()`.
 */
import Evaluated from "../../utils/Evaluated";
import ExpressionShape from "../../utils/ExpressionShape";
import LiteralUtils from "../../utils/LiteralUtils";
import OperandTyper from "../../utils/OperandTyper";
import TypeCheckUtils from "../../utils/TypeCheckUtils";
import type ITypingContext from "../../types/ITypingContext";
import type TExpression from "../../types/syntax/TExpression";

type TUnsigned = "u32" | "u64";

/** The largest value of each */
const LARGEST: Readonly<Record<TUnsigned, bigint>> = {
  u32: 2n ** 32n - 1n,
  u64: 2n ** 64n - 1n,
};

class UntypedArguments {
  /**
   * The literals among `passed` that keep their `U`, with the type each has.
   * `passed` holds every expression of such an argument.
   *
   * Without it C reads `4000000000` as a `long long` on a 32-bit target, which
   * fills 64 bits where the callee may read 32. With it C calculates without a
   * sign, so the literal has it only where that changes no value on the way:
   * not beside `-1` in a ternary, and not in a sum past 32 bits.
   */
  static unsignedLiterals(
    passed: readonly TExpression[],
    typing: ITypingContext,
  ): ReadonlyMap<TExpression, TUnsigned> {
    const inside = new Set(passed.flatMap(UntypedArguments.partsOf));
    const literals = new Map<TExpression, TUnsigned>();
    for (const whole of passed.filter((each) => !inside.has(each))) {
      const nodes = OperandTyper.valueNodes(whole);
      for (const node of nodes) {
        const type =
          node.kind === "literal"
            ? LiteralUtils.unsignedOnlyType(node.text)
            : null;
        if (
          type !== null &&
          nodes.every((each) => UntypedArguments.isHeld(each, type, typing))
        ) {
          literals.set(node, type);
        }
      }
    }
    return literals;
  }

  /** What `expr`'s value is made of; a cast's operand has a type of its own */
  private static partsOf(expr: TExpression): readonly TExpression[] {
    const parts = OperandTyper.valueNodes(expr).slice(1);
    return expr.kind === "unary"
      ? [...parts, ExpressionShape.unparenthesized(expr.operand)]
      : parts;
  }

  /** Whether `expr` has the same value when C calculates it as `type` */
  private static isHeld(
    expr: TExpression,
    type: TUnsigned,
    typing: ITypingContext,
  ): boolean {
    // Its value is one of its parts', and each of those is asked
    if (expr.kind === "parenthesized" || expr.kind === "ternary") return true;
    if (expr.kind === "literal") {
      return LiteralUtils.integerValue(expr.text) !== null;
    }
    const constant = Evaluated.isOperation(expr)
      ? Evaluated.operation(expr, typing).constant
      : null;
    if (constant?.kind === "value") {
      return constant.value >= 0n && constant.value <= LARGEST[type];
    }
    const typeName = OperandTyper.typeOf(expr, typing)?.typeName ?? null;
    return typeName !== null && TypeCheckUtils.isUnsigned(typeName);
  }
}

export default UntypedArguments;
