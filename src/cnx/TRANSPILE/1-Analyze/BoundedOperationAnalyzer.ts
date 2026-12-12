import BindingSite from "../../utils/BindingSite";
import Evaluated from "../../utils/Evaluated";
import ExpressionNodes from "../../utils/ExpressionNodes";
import OperandTyper from "../../utils/OperandTyper";
import OverflowBounds from "../../utils/OverflowBounds";
import SafeDivision from "../../utils/SafeDivision";
import invariant from "../../utils/invariant";
import ConstantDiagnostics from "./helpers/ConstantDiagnostics";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IBoundedOperationError from "./types/IBoundedOperationError";
import type TExpression from "../../types/syntax/TExpression";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";

/**
 * ADR-044 (#2602), "Compile time first": an operation over operands of the
 * same bounds -- a chain, or a unary `-` (#2418) -- reduces the exact value
 * of each link into them, and a clamp or
 * a wrap never applies to a value known at compile time (owner ruling on
 * #1618). So arithmetic whose operands are all known, one link of which
 * leaves the bounds, is E0910, as one that leaves its type's range is. Where
 * no link leaves them, the fold is the value the reduction gives, so a
 * folded value and the run-time one agree.
 */
class BoundedOperationAnalyzer {
  private readonly found: IBoundedOperationError[] = [];

  public constructor(private readonly context: IAnalysisContext) {}

  public analyze(program: IProgramSyntax): IBoundedOperationError[] {
    for (const expr of ExpressionNodes.ofProgram(program)) {
      if (expr.kind !== "binary" && expr.kind !== "unary") continue;
      const evaluation = Evaluated.operation(expr, this.context);
      const bounds = evaluation.overflowBounds;
      if (bounds === null) continue;
      const range = OverflowBounds.range(bounds);
      const typeName = evaluation.type?.typeName ?? null;
      const left =
        expr.kind === "binary"
          ? this.firstLinkOutside(expr, typeName, range)
          : this.negationOutside(expr.operand, typeName, range);
      if (left === null) continue;
      this.report(
        expr.span,
        expr.kind === "binary" ? expr.operands : [expr.operand],
        left,
        range,
      );
    }
    // A safe division is one `/` or `%` link over its numerator and divisor
    for (const [call, division] of Evaluated.divisions(this.context)) {
      const bounds = division.overflowBounds;
      const quotient = division.constant;
      if (bounds === null || quotient?.kind !== "value") continue;
      if (OverflowBounds.holds(bounds, quotient.value)) continue;
      const args = SafeDivision.callOf(call)?.args;
      const operands =
        args === undefined ? undefined : SafeDivision.operandsOf(args);
      invariant(operands !== undefined, "2.1 evaluated a safe division call");
      this.report(
        call.span,
        operands,
        quotient.value,
        OverflowBounds.range(bounds),
      );
    }
    return this.found;
  }

  private report(
    span: TExpression["span"],
    operands: readonly TExpression[],
    value: bigint,
    range: { readonly low: bigint; readonly high: bigint },
  ): void {
    this.found.push({
      code: "E0910",
      span,
      declaredAt: BindingSite.ofOperands(operands, this.context),
      message: `Value ${value} is outside the bounds ${range.low} to ${range.high} at compile time: ${ConstantDiagnostics.OVERFLOW_CAUSE}`,
      helpText: `Arithmetic known at compile time is never clamped or wrapped into its operands' bounds (ADR-044); keep each step of it from ${range.low} to ${range.high}.`,
    });
  }

  /**
   * The first link's exact value outside `range`, folding left to right as
   * the operation reduces; null when one operand is not known at compile
   * time, or no link leaves the range. A division by zero is E0800's.
   */
  private firstLinkOutside(
    expr: Extract<TExpression, { kind: "binary" }>,
    typeName: string | null,
    range: { readonly low: bigint; readonly high: bigint },
  ): bigint | null {
    const values: bigint[] = [];
    for (const operand of expr.operands) {
      const folded = OperandTyper.constantResultOf(
        operand,
        this.context,
        typeName,
      );
      if (folded.kind !== "value") return null;
      values.push(folded.value);
    }
    let result = values[0];
    for (const [index, operator] of expr.operators.entries()) {
      const linked = BoundedOperationAnalyzer.link(
        operator,
        result,
        values[index + 1],
      );
      if (linked === null) return null;
      if (linked < range.low || linked > range.high) return linked;
      result = linked;
    }
    return null;
  }

  /**
   * A unary `-`'s exact value outside `range` (#2418: an operator of its
   * own); null when its operand is not known at compile time, or the value
   * lies inside the range
   */
  private negationOutside(
    operand: TExpression,
    typeName: string | null,
    range: { readonly low: bigint; readonly high: bigint },
  ): bigint | null {
    const folded = OperandTyper.constantResultOf(
      operand,
      this.context,
      typeName,
    );
    if (folded.kind !== "value") return null;
    const negated = -folded.value;
    return negated < range.low || negated > range.high ? negated : null;
  }

  /** One link's exact value, as C computes it; null at a zero divisor */
  private static link(
    operator: string,
    left: bigint,
    right: bigint,
  ): bigint | null {
    switch (operator) {
      case "+":
        return left + right;
      case "-":
        return left - right;
      case "*":
        return left * right;
      default:
        // `/` and `%`, the only other operators an operation with bounds has;
        // BigInt division truncates toward zero, as C's does
        if (right === 0n) return null;
        return operator === "/" ? left / right : left % right;
    }
  }
}

export default BoundedOperationAnalyzer;
