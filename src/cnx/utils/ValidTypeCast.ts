import IntegerConversion from "./IntegerConversion";
import NumberPlace from "./NumberPlace";
import ValidTypeAssignment from "./ValidTypeAssignment";
import TypeAssignmentVerdicts from "./TypeAssignmentVerdicts";
import type IOperandType from "../types/IOperandType";
import type ITypeAssignmentPair from "../types/ITypeAssignmentPair";
import type TTypeAssignmentValue from "../types/TTypeAssignmentValue";
import type TTypeAssignmentVerdict from "../types/TTypeAssignmentVerdict";

/**
 * The check of a cast, `(T)e`, made before the value it makes lands
 * anywhere (ADR-024 Nesting; owner ruling 2026-12-20: "a cast should be
 * handled FIRST in the order of operations"). It asks whether a cast can
 * convert one operand -- a lone value, or one arm of a ternary -- to `T`.
 * It is pure: it reads only its arguments.
 *
 * A cast converts only between numbers (ADR-024): a struct is no cast's type
 * (E0971), and a string, or anything made a string by a cast, is no number
 * (E0978). What a cast converts no more than a store does -- a C pointer's
 * and a struct value's pairs, a function's, a value with no type, a
 * header's -- is `ValidTypeAssignment`'s, asked once for both. A bitmap
 * converts as the integer that holds it (ADR-034). What a cast may do with a
 * number -- narrow it, change its sign, truncate a float -- is the integer
 * rules' until they move into `ValidTypeAssignment` (the #1498 plan's Step
 * 3c).
 */
class ValidTypeCast {
  static judge(
    value: TTypeAssignmentValue,
    into: IOperandType,
    facts: ITypeAssignmentPair,
  ): TTypeAssignmentVerdict {
    if (facts.place.struct !== null) {
      return TypeAssignmentVerdicts.noConversion("castToStruct");
    }
    const decided =
      ValidTypeAssignment.pointerOrStructPair(value, facts) ??
      ValidTypeAssignment.judgeByValueKind(value, into, facts);
    if (decided !== null) return decided;
    if (value.kind === "typed") return ValidTypeCast.judgeTyped(value, into);
    // A literal: a string is no number, and no cast makes a string
    if (value.kind !== "untypedLiteral" || value.literal !== "string") {
      return TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
    }
    return ValidTypeCast.ofString(into);
  }

  /** A string cast: to a string it makes one, to anything else it is none */
  private static ofString(into: IOperandType): TTypeAssignmentVerdict {
    return TypeAssignmentVerdicts.noConversion(
      into.stringCapacity === null ? "castStringToNumber" : "castToString",
    );
  }

  /** A typed operand that is no function in no function's place */
  private static judgeTyped(
    typed: Extract<TTypeAssignmentValue, { kind: "typed" }>,
    into: IOperandType,
  ): TTypeAssignmentVerdict {
    const valueType = typed.type;
    if (into.stringCapacity !== null) {
      return TypeAssignmentVerdicts.noConversion("castToString");
    }
    if (valueType.dimensions.length > 0) {
      return TypeAssignmentVerdicts.noConversion("arrayIntoNumber");
    }
    if (valueType.stringCapacity !== null) {
      return TypeAssignmentVerdicts.noConversion("castStringToNumber");
    }
    // A cast to an integer: a bitmap is its holding integer's cast
    // (ADR-034), and an integer neither narrows nor changes sign (ADR-024).
    // A cast evaluates its operation at the type it casts to, so only an
    // operand's own type is judged
    if (NumberPlace.holdsInteger(into)) {
      if (ValidTypeAssignment.kindOf(valueType) !== "bitmap") {
        return IntegerConversion.judge(valueType, into, false);
      }
      return typed.evaluated
        ? TypeAssignmentVerdicts.DECIDED_ELSEWHERE
        : ValidTypeAssignment.fromBitmap(valueType, into);
    }
    return typed.evaluated
      ? ValidTypeAssignment.evaluatedConversion(valueType, into)
      : TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
  }
}

export default ValidTypeCast;
