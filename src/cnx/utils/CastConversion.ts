import FunctionOperand from "./FunctionOperand";
import TypeFit from "./TypeFit";
import type IOperandType from "../types/IOperandType";
import type IFitPair from "../types/IFitPair";
import type TFitValue from "../types/TFitValue";
import type TFitVerdict from "../types/TFitVerdict";

const CONVERTS: TFitVerdict = { kind: "converts" };
const DECIDED_ELSEWHERE: TFitVerdict = { kind: "decidedElsewhere" };

/**
 * The check of a cast, `(T)e`, made before the value it makes lands
 * anywhere (ADR-024 Nesting; owner ruling 2026-12-20: "a cast should be
 * handled FIRST in the order of operations"). It asks whether a cast can
 * convert one operand -- a lone value, or one arm of a ternary -- to `T`.
 * It is pure: it reads only its arguments.
 *
 * A cast converts only between numbers (ADR-024): a struct is no cast's type
 * (E0971), a C pointer and a number never convert (E0969, `TypeFit`'s pair,
 * which a store and a cast share), and a function, an array or a string is
 * no number, nor is anything made a string by a cast (E0978). A bitmap converts as the integer
 * that holds it (ADR-034). What a cast may do with a number -- narrow it,
 * change its sign, truncate a float -- is the integer rules' until they
 * move into `TypeFit` (the #1498 plan's Step 3c).
 */
class CastConversion {
  static judge(
    value: TFitValue,
    into: IOperandType,
    facts: IFitPair,
  ): TFitVerdict {
    if (facts.place.struct !== null) {
      return CastConversion.noConversion("toStruct");
    }
    const held = TypeFit.heldValue(value, facts);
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
        return CastConversion.ofLiteral(value.literal, into);
      case "constant":
        return FunctionOperand.isFunction(into)
          ? CastConversion.noConversion("notFunction")
          : DECIDED_ELSEWHERE;
      case "typed":
        return CastConversion.ofTyped(value, into);
    }
  }

  /** A literal: a string is no number, and no cast makes a string */
  private static ofLiteral(
    literal: Extract<TFitValue, { kind: "untypedLiteral" }>["literal"],
    into: IOperandType,
  ): TFitVerdict {
    if (literal !== "string") return DECIDED_ELSEWHERE;
    return CastConversion.noConversion(
      into.stringCapacity === null ? "string" : "toString",
    );
  }

  private static ofTyped(
    typed: Extract<TFitValue, { kind: "typed" }>,
    into: IOperandType,
  ): TFitVerdict {
    const value = typed.type;
    if (FunctionOperand.isFunction(into)) {
      // Which function a callback type takes is E0879's and E0880's
      return FunctionOperand.isFunction(value)
        ? DECIDED_ELSEWHERE
        : CastConversion.noConversion("notFunction");
    }
    if (FunctionOperand.isFunction(value)) {
      return CastConversion.noConversion("function");
    }
    if (into.stringCapacity !== null) {
      return CastConversion.noConversion("toString");
    }
    if (value.dimensions.length > 0) {
      return CastConversion.noConversion("array");
    }
    if (value.stringCapacity !== null) {
      return CastConversion.noConversion("string");
    }
    // A bitmap cast to an integer is its holding integer's cast (ADR-034)
    return !typed.evaluated &&
      TypeFit.holdsOneNumber(into) &&
      TypeFit.kindOf(value) === "bitmap" &&
      (into.category === "signed" || into.category === "unsigned")
      ? TypeFit.fromBitmap(value, into)
      : DECIDED_ELSEWHERE;
  }

  private static noConversion(
    reason: Extract<TFitVerdict, { kind: "noConversion" }>["reason"],
  ): TFitVerdict {
    return { kind: "noConversion", reason };
  }
}

export default CastConversion;
