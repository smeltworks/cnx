import CLAMP_HELPER_FOR_OPERATOR from "../types/CLAMP_HELPER_FOR_OPERATOR";
import type TBoundedOperation from "../types/TBoundedOperation";
import type TOverflowBehavior from "../types/TOverflowBehavior";

/** ADR-044 (#1790): the signed `/ %` that overflow at `MIN / -1` */
const DIVISION_HELPER_FOR_OPERATOR: Readonly<
  Partial<Record<string, TBoundedOperation>>
> = {
  "/": "div",
  "%": "mod",
};

/**
 * ADR-044: the one rule of which integer operators go through an overflow
 * helper. A `clamp` `+ - *` saturates. A signed `/` or `%` goes through one
 * under either modifier, because C leaves `MIN / -1` and `MIN % -1` undefined:
 * the quotient is MAX for `clamp` and MIN for `wrap`, the remainder 0 (#1790).
 * A signed unary `-` is an operator of its own and does the same at `-MIN`:
 * MAX for `clamp`, MIN for `wrap` (#2418). Anything else is plain C. 2.1 (E0811) and 2.2 both ask it, so the two
 * decide alike.
 */
class OverflowOperation {
  /**
   * The helper's operation (`add`, `div`, ...), or undefined for plain C.
   * `divisor` is the right operand's value when it is known at compile time
   * (2.1's fold, `Evaluated.operandValue`), else null. A `/` or `%` overflows only at
   * `MIN / -1`, so one by a known divisor other than -1 is plain C, which
   * keeps C's multiply for a constant (#1790 review).
   */
  static of(
    operator: string,
    signed: boolean,
    behavior: TOverflowBehavior,
    divisor: number | null,
  ): string | undefined {
    const division = signed
      ? DIVISION_HELPER_FOR_OPERATOR[operator]
      : undefined;
    if (
      DIVISION_HELPER_FOR_OPERATOR[operator] !== undefined &&
      divisor !== null &&
      divisor !== -1
    ) {
      return undefined;
    }
    return (
      division ??
      (behavior === "clamp" ? CLAMP_HELPER_FOR_OPERATOR[operator] : undefined)
    );
  }

  /**
   * ADR-044: whether `operator` is arithmetic, `+ - * / %`, the operators
   * whose exact value an operation over bounded operands is reduced into
   * their bounds (#2602). A shift, a bitwise or Boolean operator and a
   * comparison reduce nothing; a store into a bounded place still narrows.
   */
  static isArithmetic(operator: string): boolean {
    return OverflowOperation.boundedOf(operator) !== undefined;
  }

  /**
   * ADR-044 (#2602): the operation an arithmetic operator's exact value is
   * computed by, when it is reduced into its operands' bounds; undefined for
   * any other operator
   */
  static boundedOf(operator: string): TBoundedOperation | undefined {
    return (
      CLAMP_HELPER_FOR_OPERATOR[operator] ??
      DIVISION_HELPER_FOR_OPERATOR[operator]
    );
  }

  /**
   * A unary `-`'s helper operation, `neg`, or undefined for plain C. `operand`
   * is its value when known at compile time, else null: only `-MIN`
   * overflows, so a known operand other than `minimum` is plain C, which
   * keeps a negated constant a C constant expression (#2418).
   */
  static ofNegation(
    signed: boolean,
    operand: number | null,
    minimum: number,
  ): string | undefined {
    if (!signed) return undefined;
    if (operand !== null && operand !== minimum) return undefined;
    return "neg";
  }
}

export default OverflowOperation;
