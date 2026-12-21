import FunctionOperand from "./FunctionOperand";
import ValidTypeAssignment from "./ValidTypeAssignment";
import type IOperandType from "../types/IOperandType";
import type ITypeAssignmentPair from "../types/ITypeAssignmentPair";
import type TTypeAssignmentValue from "../types/TTypeAssignmentValue";
import type TTypeAssignmentVerdict from "../types/TTypeAssignmentVerdict";

const CONVERTS: TTypeAssignmentVerdict = { kind: "converts" };
const DECIDED_ELSEWHERE: TTypeAssignmentVerdict = { kind: "decidedElsewhere" };

/**
 * The check of a cast, `(T)e`, made before the value it makes lands
 * anywhere (ADR-024 Nesting; owner ruling 2026-12-20: "a cast should be
 * handled FIRST in the order of operations"). It asks whether a cast can
 * convert one operand -- a lone value, or one arm of a ternary -- to `T`.
 * It is pure: it reads only its arguments.
 *
 * A cast converts only between numbers (ADR-024): a struct is no cast's type
 * (E0971), a C pointer and a number never convert (E0969, `ValidTypeAssignment`'s pair,
 * which a store and a cast share), and a function, an array or a string is
 * no number, nor is anything made a string by a cast (E0978). A bitmap converts as the integer
 * that holds it (ADR-034). What a cast may do with a number -- narrow it,
 * change its sign, truncate a float -- is the integer rules' until they
 * move into `ValidTypeAssignment` (the #1498 plan's Step 3c).
 */
class ValidTypeCast {
  static judge(
    value: TTypeAssignmentValue,
    into: IOperandType,
    facts: ITypeAssignmentPair,
  ): TTypeAssignmentVerdict {
    if (facts.place.struct !== null) {
      return ValidTypeCast.noConversion("toStruct");
    }
    const held = ValidTypeAssignment.heldValue(value, facts);
    if (held !== null) return held;
    // A header's type cnx does not read is C's to judge
    if (into.unreadHeaderType === true) return CONVERTS;
    switch (value.kind) {
      case "cnxUntyped":
        return { kind: "untypedValue" };
      case "leftToC":
        return CONVERTS;
      case "bareEnumMember":
        return DECIDED_ELSEWHERE;
      case "untypedLiteral":
        return ValidTypeCast.ofLiteral(value.literal, into);
      case "constant":
        return FunctionOperand.isFunction(into)
          ? ValidTypeCast.noConversion("notFunction")
          : DECIDED_ELSEWHERE;
      case "typed":
        return ValidTypeCast.ofTyped(value, into);
    }
  }

  /** A literal: a string is no number, and no cast makes a string */
  private static ofLiteral(
    literal: Extract<
      TTypeAssignmentValue,
      { kind: "untypedLiteral" }
    >["literal"],
    into: IOperandType,
  ): TTypeAssignmentVerdict {
    if (literal !== "string") return DECIDED_ELSEWHERE;
    return ValidTypeCast.noConversion(
      into.stringCapacity === null ? "string" : "toString",
    );
  }

  private static ofTyped(
    typed: Extract<TTypeAssignmentValue, { kind: "typed" }>,
    into: IOperandType,
  ): TTypeAssignmentVerdict {
    const value = typed.type;
    if (FunctionOperand.isFunction(into)) {
      // Which function a callback type takes is E0879's and E0880's
      return FunctionOperand.isFunction(value)
        ? DECIDED_ELSEWHERE
        : ValidTypeCast.noConversion("notFunction");
    }
    if (FunctionOperand.isFunction(value)) {
      return ValidTypeCast.noConversion("function");
    }
    if (into.stringCapacity !== null) {
      return ValidTypeCast.noConversion("toString");
    }
    if (value.dimensions.length > 0) {
      return ValidTypeCast.noConversion("array");
    }
    if (value.stringCapacity !== null) {
      return ValidTypeCast.noConversion("string");
    }
    // ADR-024: a cast evaluates its operation at the type it casts to
    if (typed.evaluated) {
      return ValidTypeAssignment.evaluatedConversion(value, into);
    }
    // A bitmap cast to an integer is its holding integer's cast (ADR-034)
    return ValidTypeAssignment.holdsOneNumber(into) &&
      ValidTypeAssignment.kindOf(value) === "bitmap" &&
      (into.category === "signed" || into.category === "unsigned")
      ? ValidTypeAssignment.fromBitmap(value, into)
      : DECIDED_ELSEWHERE;
  }

  private static noConversion(
    reason: Extract<TTypeAssignmentVerdict, { kind: "noConversion" }>["reason"],
  ): TTypeAssignmentVerdict {
    return { kind: "noConversion", reason };
  }
}

export default ValidTypeCast;
