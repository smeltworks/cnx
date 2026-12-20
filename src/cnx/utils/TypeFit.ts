import type IOperandType from "../types/IOperandType";
import type TFitValue from "../types/TFitValue";
import type TFitVerdict from "../types/TFitVerdict";
import type TFitLanding from "../types/TFitLanding";

const SAME: TFitVerdict = { kind: "same" };
const CONVERTS: TFitVerdict = { kind: "converts" };
const DECIDED_ELSEWHERE: TFitVerdict = { kind: "decidedElsewhere" };

/**
 * The one check of whether a value's type fits the place it lands in
 * (#1498, owner rulings 2026-12-19). It is pure: it reads only its
 * arguments. It asks two questions, in order:
 *
 * 1. Is the value's type the place's type? Equal identity: the settled C
 *    name, the dimensions, a string's capacity, the callback, enum or bitmap
 *    the type is. A literal has no type of its own, so it always asks the
 *    second question. Overflow behavior is not identity: it is what a place
 *    does with a value it stores (ADR-044).
 * 2. If not, may the value convert to the place's type?
 *
 * An untyped value is a case the check decides, never a value it skips.
 *
 * The rules that still decide a pair themselves (the #1498 plan's Step 3)
 * get `decidedElsewhere`. This check decides the pairs no rule judged:
 * a function where no callback type goes, a value that is not a function
 * where one does, a whole array where one value goes, and a function, an
 * array or a string a cast makes a number or a string of (ADR-024 Nesting:
 * an operand the cast's type cannot take is an error there too).
 */
class TypeFit {
  static judge(
    value: TFitValue,
    place: IOperandType,
    landing: TFitLanding,
  ): TFitVerdict {
    switch (value.kind) {
      case "leftToC":
        return CONVERTS;
      case "untypedLiteral":
      case "bareEnumMember":
        return DECIDED_ELSEWHERE;
      case "constant":
        // A number: it fills no place of a function type, and the integer
        // rules judge the rest as they judge a literal
        return TypeFit.isFunctionValue(place)
          ? TypeFit.noConversion("notFunction")
          : DECIDED_ELSEWHERE;
      case "cnxUntyped":
        return { kind: "untypedValue" };
      case "typed":
        return TypeFit.isSame(value.type, place)
          ? SAME
          : TypeFit.conversion(value.type, place, landing);
    }
  }

  /** Question 1: the value's type is the place's type */
  private static isSame(value: IOperandType, place: IOperandType): boolean {
    return (
      TypeFit.hasOwnType(value) &&
      value.typeName === place.typeName &&
      value.stringCapacity === place.stringCapacity &&
      value.callbackTypeName === place.callbackTypeName &&
      value.enumTypeName === place.enumTypeName &&
      value.bitmapTypeName === place.bitmapTypeName &&
      TypeFit.sameDimensions(value.dimensions, place.dimensions)
    );
  }

  /**
   * A value whose type is its own: not a literal, whose type the place gives
   * it, and not a bit range, whose type is only a holding width for its bits
   */
  private static hasOwnType(value: IOperandType): boolean {
    return value.form.kind !== "literal" && value.form.kind !== "bitRange";
  }

  /** Question 2: a value of another type, or a literal, converts to the place's */
  private static conversion(
    value: IOperandType,
    place: IOperandType,
    landing: TFitLanding,
  ): TFitVerdict {
    // A header's type cnx does not read -- a pointer typedef, a C++
    // template's instance -- is C's to judge, as a header's value is
    if (place.unreadHeaderType === true) return CONVERTS;
    if (TypeFit.isFunctionValue(place)) {
      // A place of a function type -- a cnx callback type, or a header's
      // function pointer -- takes a function and nothing else. Which
      // function it takes, a cnx one or a C header's (ADR-029), is E0879's
      // and E0880's
      return TypeFit.isFunctionValue(value)
        ? DECIDED_ELSEWHERE
        : TypeFit.noConversion("notFunction");
    }
    // ADR-029: a function is a value of its own callback type and no other
    if (TypeFit.isFunctionValue(value)) return TypeFit.noConversion("function");
    if (landing === "cast" && place.stringCapacity !== null) {
      return TypeFit.noConversion("toString");
    }
    if (!TypeFit.isScalarPlace(place)) return DECIDED_ELSEWHERE;
    if (landing === "cast") {
      // A cast converts a number (ADR-024): an array or a string is none
      if (value.dimensions.length > 0) return TypeFit.noConversion("array");
      if (value.stringCapacity !== null) return TypeFit.noConversion("string");
      return DECIDED_ELSEWHERE;
    }
    // A whole array into a bool is E0945's, which judges it by category
    if (value.dimensions.length > 0 && place.category !== "boolean") {
      return TypeFit.noConversion("array");
    }
    return DECIDED_ELSEWHERE;
  }

  /**
   * A place for one number: an integer, a float, a bool or a whole bitmap.
   * An enum's, a struct's, a string's and a handle's are their own rules'.
   */
  private static isScalarPlace(place: IOperandType): boolean {
    if (place.dimensions.length > 0) return false;
    if (place.bitmapTypeName !== null) return true;
    return (
      place.category === "signed" ||
      place.category === "unsigned" ||
      place.category === "floating" ||
      place.category === "boolean"
    );
  }

  /** One value of a callback type: a function, or a variable holding one */
  private static isCallback(t: IOperandType): boolean {
    return t.callbackTypeName !== null && t.dimensions.length === 0;
  }

  /**
   * One function as a value: a cnx one (its callback type), or a header's
   * function or function pointer; an array of them is an array
   */
  private static isFunctionValue(t: IOperandType): boolean {
    return (
      TypeFit.isCallback(t) ||
      (t.functionPointer === true && t.dimensions.length === 0)
    );
  }

  private static noConversion(
    reason: Extract<TFitVerdict, { kind: "noConversion" }>["reason"],
  ): TFitVerdict {
    return { kind: "noConversion", reason };
  }

  private static sameDimensions(
    a: ReadonlyArray<number | string>,
    b: ReadonlyArray<number | string>,
  ): boolean {
    return a.length === b.length && a.every((size, i) => size === b[i]);
  }
}

export default TypeFit;
