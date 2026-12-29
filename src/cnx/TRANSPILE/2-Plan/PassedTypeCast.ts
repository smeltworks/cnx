import type TExpression from "../../types/syntax/TExpression";
import type TExpressionOf from "../../types/syntax/TExpressionOf";
import TYPE_WIDTH from "../../types/TYPE_WIDTH";
import ExpressionShape from "../../utils/ExpressionShape";
import NarrowingCastHelper from "./NarrowingCastHelper";
import type IWrittenArgumentForms from "./types/IWrittenArgumentForms";
import TYPE_MAP from "./types/TYPE_MAP";

/**
 * How C types what 2.3 writes for a value, against the type it is passed at:
 * `exact` is that type on every target; `lower` is a type C converts to it,
 * a narrower one's or an `int`; `number` is a number's, which is another
 * type on some target; `unknown` is one a header spelled, of any rank.
 */
type TWrittenType = "exact" | "lower" | "number" | "unknown";

/** The operators whose result C types from their operands */
const ARITHMETIC_LEVELS: ReadonlySet<string> = new Set([
  "bitwiseOr",
  "bitwiseXor",
  "bitwiseAnd",
  "shift",
  "additive",
  "multiplicative",
]);

/**
 * ADR-024 "Positions without a destination" (#2768): the cast that hands C or
 * C++ an argument at the type 2.1 evaluated it at, where the parameter's type
 * comes from the argument itself -- a variadic argument, or one of a C++
 * overload set, which C++ picks the overload by.
 *
 * What 2.3 writes for a value is not always of the value's type. C has no
 * literal narrower than an `int`, and its literals' types differ by target
 * (`5ULL` is no `uint64_t` where that is `unsigned long`, and `5U` no
 * `uint32_t` where that is one), so a number that names its type and a const
 * written as its value (ADR-016) are cast. C computes an operation on
 * operands narrower than an `int` at `int` (C11 6.3.1.1p2), and a wider one
 * at the type its operands give it (6.3.1.8), so an operation or a ternary is
 * cast unless an object of the passed type gives it that type on every
 * target. An object, a call's result and an operation 2.3 already writes at
 * its type have it, and a lone object is passed as C types it.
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
    const cType = TYPE_MAP[passedType];
    switch (written.kind) {
      case "literal":
        return cType;
      case "identifier":
      case "postfix":
        // An object is passed as it is, whatever C calls its type
        return forms.isInlinedConst(written) ? cType : null;
      case "unary":
      case "binary":
      case "ternary":
        return PassedTypeCast.writtenType(written, passedType, forms) ===
          "exact"
          ? null
          : cType;
      default:
        return null;
    }
  }

  /** How C types what is written for `expression`, against `passedType` */
  private static writtenType(
    expression: TExpression,
    passedType: string,
    forms: IWrittenArgumentForms,
  ): TWrittenType {
    const written = ExpressionShape.unparenthesized(expression);
    switch (written.kind) {
      case "literal":
        return "number";
      case "identifier":
      case "postfix":
      case "cast":
        if (forms.isInlinedConst(written)) return "number";
        return PassedTypeCast.ofTyped(written, passedType, forms);
      case "unary":
      case "binary":
        return PassedTypeCast.ofOperation(written, passedType, forms);
      case "ternary":
        return PassedTypeCast.ofTernary(written, passedType, forms);
      default:
        return "unknown";
    }
  }

  /**
   * A value 2.3 writes at its own type: the passed type, a narrower one, or
   * one whose C type or rank is not known on every target
   */
  private static ofTyped(
    written: TExpression,
    passedType: string,
    forms: IWrittenArgumentForms,
  ): TWrittenType {
    const type = forms.fixedType(written);
    if (type === passedType) return "exact";
    const width = type === null ? undefined : TYPE_WIDTH[type];
    return width !== undefined && width < TYPE_WIDTH[passedType]
      ? "lower"
      : "unknown";
  }

  /**
   * An operation's: a number's, its helper's or cast's, or its operands'. One
   * 2.3 writes as its value has only numbers for operands, so its operands'
   * is a number's
   */
  private static ofOperation(
    written: TExpressionOf<"unary"> | TExpressionOf<"binary">,
    passedType: string,
    forms: IWrittenArgumentForms,
  ): TWrittenType {
    if (PassedTypeCast.isNumber(written)) return "number";
    if (forms.isWrittenAtItsType(written)) {
      return PassedTypeCast.ofTyped(written, passedType, forms);
    }
    // C computes it at `int`, whatever its operands are
    if (PassedTypeCast.isPromoted(passedType)) return "lower";
    return PassedTypeCast.fromOperands(
      PassedTypeCast.typingOperands(written),
      passedType,
      forms,
    );
  }

  /**
   * The operands C types an operation's result from: a shift's left one, and
   * none of a comparison's or a logical operation's, whose result is `int`
   */
  private static typingOperands(
    written: TExpressionOf<"unary"> | TExpressionOf<"binary">,
  ): readonly TExpression[] {
    if (written.kind === "unary") {
      return written.operator === "!" ? [] : [written.operand];
    }
    if (!ARITHMETIC_LEVELS.has(written.level)) return [];
    return written.level === "shift"
      ? written.operands.slice(0, 1)
      : written.operands;
  }

  /**
   * A ternary's. Two arms of one type narrower than an `int` have that type
   * in C++, and are the object chosen where both are objects, which a cast
   * would make a temporary; C makes them an `int` of the same value
   */
  private static ofTernary(
    written: TExpressionOf<"ternary">,
    passedType: string,
    forms: IWrittenArgumentForms,
  ): TWrittenType {
    const arms = [written.whenTrue, written.whenFalse];
    if (!PassedTypeCast.isPromoted(passedType)) {
      return PassedTypeCast.fromOperands(arms, passedType, forms);
    }
    return arms.every(
      (arm) => PassedTypeCast.writtenType(arm, passedType, forms) === "exact",
    )
      ? "exact"
      : "lower";
  }

  /**
   * What C's usual arithmetic conversions give operands of `passedType`'s
   * width or less, where that is at least an `int`'s: the passed type where
   * an operand has it and none outranks it. A type a header spelled may, and
   * a 64-bit number does: `1ULL` is an `unsigned long long`, which outranks
   * a `uint64_t` that is an `unsigned long`. With no operand of the passed
   * type, a number's type is the result's, and an `int` otherwise.
   *
   * #1754: the cast that follows goes around the operation, which C has
   * already computed at its operands' type. Where the target's `int` has 16
   * bits and the passed type 32, `(uint32_t)(small + 5U)` is the 16-bit sum,
   * as `uint32_t stored = small + 5U` is in every other position. ADR-024's
   * _Generated C_ converts each operand where it is read instead; that is
   * #1754's, for every position alike, and this cast is spare once it lands
   */
  private static fromOperands(
    operands: readonly TExpression[],
    passedType: string,
    forms: IWrittenArgumentForms,
  ): TWrittenType {
    const types = operands.map((operand) =>
      PassedTypeCast.writtenType(operand, passedType, forms),
    );
    if (types.includes("unknown")) return "unknown";
    if (TYPE_WIDTH[passedType] === 64 && types.includes("number")) {
      return "number";
    }
    if (types.includes("exact")) return "exact";
    return types.includes("number") ? "number" : "lower";
  }

  /** A negated literal, `-5i8`, which is one number */
  private static isNumber(written: TExpression): boolean {
    return (
      written.kind === "unary" &&
      written.operator === "-" &&
      ExpressionShape.unparenthesized(written.operand).kind === "literal"
    );
  }

  /** A type narrower than an `int`, which C computes at `int` */
  private static isPromoted(passedType: string): boolean {
    return NarrowingCastHelper.narrowingOf("int", passedType)?.kind === "cast";
  }
}

export default PassedTypeCast;
