import type TExpression from "../../types/syntax/TExpression";
import ExpressionShape from "../../utils/ExpressionShape";
import NarrowingCastHelper from "./NarrowingCastHelper";
import type IWrittenArgumentForms from "./types/IWrittenArgumentForms";
import TYPE_MAP from "./types/TYPE_MAP";

/**
 * ADR-024 "Positions without a destination" (#2768): the cast that hands C or
 * C++ an argument at the type 2.1 evaluated it at, where the parameter's type
 * comes from the argument itself -- a variadic argument, or one of a C++
 * overload set, which C++ picks the overload by.
 *
 * What 2.3 writes for a value is not always of the value's type. C has no
 * literal narrower than an `int`, and its literals' types differ by target
 * (`5ULL` is no `uint64_t` where that is `unsigned long`), so a number that
 * names its type and a const written as its value (ADR-016) are cast. C
 * computes an operation on operands narrower than an `int` at `int` (C11
 * 6.3.1.1p2), so its result is cast back to the type it was evaluated at. An
 * object, a call's result and an operation 2.3 already writes at its type
 * have it.
 */
class PassedTypeCast {
  /**
   * The C type `argument` is cast to, or null where what is written for it
   * already has `passedType`, the type 2.1 passes it at
   */
  static of(
    argument: TExpression,
    passedType: string,
    forms: IWrittenArgumentForms,
  ): string | null {
    const written = ExpressionShape.unparenthesized(argument);
    const cType = TYPE_MAP[passedType] ?? passedType;
    switch (written.kind) {
      case "literal":
        return cType;
      case "identifier":
      case "postfix":
        return forms.isInlinedConst(written) ? cType : null;
      case "unary":
      case "binary":
        if (PassedTypeCast.isNumber(written) || forms.isFolded(written)) {
          return cType;
        }
        return forms.isWrittenAtItsType(written)
          ? null
          : PassedTypeCast.ofPromoted(passedType);
      case "ternary":
        return PassedTypeCast.ofPromoted(passedType);
      default:
        return null;
    }
  }

  /** A negated literal, `-5i8`, which is one number */
  private static isNumber(written: TExpression): boolean {
    return (
      written.kind === "unary" &&
      written.operator === "-" &&
      ExpressionShape.unparenthesized(written.operand).kind === "literal"
    );
  }

  /** The cast back from the `int` C computes a narrower type's operation at */
  private static ofPromoted(passedType: string): string | null {
    const narrowing = NarrowingCastHelper.narrowingOf("int", passedType);
    return narrowing?.kind === "cast" ? narrowing.cType : null;
  }
}

export default PassedTypeCast;
