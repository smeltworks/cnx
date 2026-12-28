/**
 * The C for a constant expression only C can evaluate (#1175): an array
 * dimension naming a macro from an included header (`u8[BUF_SIZE + 1]`).
 *
 * Written from the expression's STRUCTURE, never from its source text. Every
 * part that has a value is written as that value, so a cnx const (which C
 * cannot see) never reaches the C by name; operators are C's (`=` is `==`);
 * and a negative value is parenthesized, so no two tokens can join into one
 * (`1 - -1` must never become `1--1`). The .c and the .h both print a
 * dimension here, so they cannot disagree about it.
 */
import ConstantEvaluator from "./ConstantEvaluator";
import invariant from "./invariant";
import ELEMENT_STEP from "../types/ELEMENT_STEP";
import type IConstantEnvironment from "./types/IConstantEnvironment";
import type TConstExpr from "../types/TConstExpr";

/** The cnx operators C spells differently */
const C_OPERATOR: Readonly<Record<string, string>> = { "=": "==" };

class ConstExprPrinter {
  static toC(expr: TConstExpr, env: IConstantEnvironment): string {
    const result = ConstantEvaluator.evaluate(expr, env);
    if (result.kind === "value") return result.value.toString();
    switch (expr.kind) {
      case "name":
        // A memory size is C's `sizeof` (ADR-058); a header's name C spells as is
        return result.kind === "foreign" && result.c !== undefined
          ? result.c
          : expr.path.join(".");
      case "cast":
        return `(${env.cTypeName(expr.typeName, expr.at)})${ConstExprPrinter.operand(expr.operand, env)}`;
      case "unary":
        return `${expr.op}${ConstExprPrinter.operand(expr.operand, env)}`;
      case "binary":
        return `${ConstExprPrinter.operand(expr.left, env)} ${C_OPERATOR[expr.op] ?? expr.op} ${ConstExprPrinter.operand(expr.right, env)}`;
      case "ternary":
        return `(${ConstExprPrinter.toC(expr.condition, env)}) ? ${ConstExprPrinter.operand(expr.whenTrue, env)} : ${ConstExprPrinter.operand(expr.whenFalse, env)}`;
      default:
        invariant(
          false,
          `only an expression C can evaluate is printed, not a '${expr.kind}' -- 2.1 rejects one with no value first`,
        );
    }
  }

  /**
   * The expression as written in cnx, without evaluating it. Used where an
   * unresolved dimension is projected back to an editor symbol response.
   */
  static toSource(expr: TConstExpr): string {
    switch (expr.kind) {
      case "literal":
        return expr.text;
      case "name":
        return ConstExprPrinter.sourceName(expr);
      case "cast":
        return `(${expr.typeName})${ConstExprPrinter.sourceOperand(expr.operand)}`;
      case "unary":
        return `${expr.op}${ConstExprPrinter.sourceOperand(expr.operand)}`;
      case "binary":
        return `${ConstExprPrinter.sourceOperand(expr.left)} ${expr.op} ${ConstExprPrinter.sourceOperand(expr.right)}`;
      case "ternary":
        return `(${ConstExprPrinter.toSource(expr.condition)}) ? ${ConstExprPrinter.sourceOperand(expr.whenTrue)} : ${ConstExprPrinter.sourceOperand(expr.whenFalse)}`;
      case "other":
        return expr.spelling;
    }
  }

  private static sourceName(
    expr: Extract<TConstExpr, { kind: "name" }>,
  ): string {
    const dotted = expr.path
      .join(".")
      .replaceAll(`.${ELEMENT_STEP}`, ELEMENT_STEP);
    return expr.root === null ? dotted : `${expr.root}.${dotted}`;
  }

  /** A source operand, parenthesized unless it is one token */
  private static sourceOperand(expr: TConstExpr): string {
    const text = ConstExprPrinter.toSource(expr);
    return /^\w+$/.test(text) ? text : `(${text})`;
  }

  /** An operand, parenthesized unless it is one token that cannot join another */
  private static operand(expr: TConstExpr, env: IConstantEnvironment): string {
    const text = ConstExprPrinter.toC(expr, env);
    return /^\w+$/.test(text) ? text : `(${text})`;
  }
}

export default ConstExprPrinter;
