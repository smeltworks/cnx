import FunctionOperand from "./FunctionOperand";
import type IOperandType from "../types/IOperandType";
import type TFitValue from "../types/TFitValue";
import type TFitVerdict from "../types/TFitVerdict";
import type TFitLanding from "../types/TFitLanding";
import type TEssentialCategory from "../types/TEssentialCategory";
import type IFitFacts from "../types/IFitFacts";
import type IFitPair from "../types/IFitPair";
import type TEnumValueKind from "../types/TEnumValueKind";

const SAME: TFitVerdict = { kind: "same" };
const CONVERTS: TFitVerdict = { kind: "converts" };
const DECIDED_ELSEWHERE: TFitVerdict = { kind: "decidedElsewhere" };

const NONE: IFitFacts = {
  struct: null,
  pointer: null,
  number: null,
  string: false,
  enumValue: { kind: "unresolved" },
  enumType: null,
};
const NO_FACTS: IFitPair = { value: NONE, place: NONE };

/** A value's essential category, or a bitmap, which converts apart */
type TValueKind = TEssentialCategory | "bitmap";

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
    facts: IFitPair = NO_FACTS,
  ): TFitVerdict {
    // A variable C holds through a pointer is spelled as the type it points
    // to (ADR-046, #895): the same spelling is not the same type unless
    // both are held so, or neither is
    if (
      value.kind === "typed" &&
      TypeFit.isSame(value.type, place) &&
      (facts.value.pointer === null) === (facts.place.pointer === null)
    ) {
      return SAME;
    }
    return (
      TypeFit.heldPair(value, facts, landing) ??
      TypeFit.byKind(value, place, landing)
    );
  }

  /**
   * A struct's and a C pointer's pairs alone, for a place 2.1 gives no type
   * of its own: a C function's pointer parameter (E0969). Any other pair is
   * decided elsewhere -- for that parameter, by the rules that take an
   * object's address (ADR-046)
   */
  static judgeHeld(
    value: TFitValue,
    facts: IFitPair,
    landing: TFitLanding,
  ): TFitVerdict {
    return TypeFit.heldPair(value, facts, landing) ?? DECIDED_ELSEWHERE;
  }

  /**
   * A struct's and a C pointer's pairs, from what 2.1 knows of each side
   * (`IFitFacts`); null for a pair neither is in. A number and a C pointer
   * never convert into each other (ADR-024, ADR-046: E0969), and a struct
   * and any other type never do (ADR-024: E0971). A struct or list literal
   * is typed by its place, and a cast to a struct is judged on the cast
   */
  private static heldPair(
    value: TFitValue,
    facts: IFitPair,
    landing: TFitLanding,
  ): TFitVerdict | null {
    // ADR-017: an enum's pairs are decided before a struct's, a string's or
    // a pointer's; a value whose enum kind cnx cannot tell -- a string, a
    // name nothing resolves -- is left to them. A cast to an enum is
    // ADR-017's explicit conversion, judged as a cast, and a compound's
    // operand is the operator's (E0857, E0925)
    if (facts.place.enumType !== null && landing === "store") {
      const intoEnum = TypeFit.enumPair(
        facts.value.enumValue,
        facts.place.enumType,
      );
      if (intoEnum !== null) return intoEnum;
    }
    const string = landing === "cast" ? null : TypeFit.stringPair(value, facts);
    if (string !== null) return string;
    if (
      value.kind === "untypedLiteral" &&
      (value.literal === "struct" || value.literal === "list")
    ) {
      return null;
    }
    const from = facts.value;
    const into = facts.place;
    if (into.pointer !== null) return TypeFit.atPointer(from);
    if (into.number !== null && from.pointer !== null) {
      return TypeFit.noConversion("pointerAtNumber");
    }
    return TypeFit.structPair(from, into, landing);
  }

  /**
   * E0428: an enum takes only a member of its own enum (ADR-017); null for
   * one of its members, and for a name nothing resolves, which is E0427's
   */
  private static enumPair(
    from: TEnumValueKind,
    enumType: string,
  ): TFitVerdict | null {
    if (from.kind === "unresolved") return null;
    if (from.kind === "enum" && from.typeName === enumType) return null;
    return TypeFit.noConversion("intoEnum");
  }

  /**
   * ADR-045: a string lands only in a `string<N>` (E0914), and a `string<N>`
   * holds only a string (E0923). A function is no value of either, which
   * E0978 says; a value cnx cannot tell is a string is not judged. A cast
   * is judged as one
   */
  private static stringPair(
    value: TFitValue,
    facts: IFitPair,
  ): TFitVerdict | null {
    if (value.kind === "typed" && FunctionOperand.isFunction(value.type)) {
      return null;
    }
    if (facts.place.string === true) {
      return facts.value.string === false
        ? TypeFit.noConversion("intoString")
        : null;
    }
    return facts.value.string === true && facts.place.number !== null
      ? TypeFit.noConversion("stringAtNumber")
      : null;
  }

  /** Where C holds a pointer: a number is E0969, a struct E0971 */
  private static atPointer(from: IFitFacts): TFitVerdict | null {
    if (from.number !== null) return TypeFit.noConversion("numberAtPointer");
    return from.struct === null ? null : TypeFit.noConversion("outOfStruct");
  }

  /**
   * E0971: a struct holds only a struct of its own type, and goes into no
   * number. A cast to a struct is judged on the cast; a value cnx cannot
   * name is not judged
   */
  private static structPair(
    from: IFitFacts,
    into: IFitFacts,
    landing: TFitLanding,
  ): TFitVerdict | null {
    if (into.struct !== null) {
      if (landing === "cast" || from.struct === into.struct) return null;
      const other =
        from.struct !== null ||
        from.number !== null ||
        from.pointer !== null ||
        from.string === true;
      return other ? TypeFit.noConversion("intoStruct") : null;
    }
    return from.struct !== null && into.number !== null
      ? TypeFit.noConversion("outOfStruct")
      : null;
  }

  /** Each kind of value, past the pairs a struct or a C pointer is in */
  private static byKind(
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
        return FunctionOperand.isFunction(place)
          ? TypeFit.noConversion("notFunction")
          : DECIDED_ELSEWHERE;
      case "cnxUntyped":
        return { kind: "untypedValue" };
      case "typed":
        return TypeFit.conversion(value, place, landing);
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
   * A value whose type is its own: not an unsuffixed literal, whose type the
   * place gives it (ADR-024), and not a bit range, whose type is only a
   * holding width for its bits. A suffix gives a literal its own: `2.5f64`.
   */
  private static hasOwnType(value: IOperandType): boolean {
    if (value.form.kind === "literal") return value.form.suffixed;
    return value.form.kind !== "bitRange";
  }

  /** Question 2: a value of another type, or a literal, converts to the place's */
  private static conversion(
    typed: Extract<TFitValue, { kind: "typed" }>,
    place: IOperandType,
    landing: TFitLanding,
  ): TFitVerdict {
    const value = typed.type;
    // A header's type cnx does not read -- a pointer typedef, a C++
    // template's instance -- is C's to judge, as a header's value is
    if (place.unreadHeaderType === true) return CONVERTS;
    if (FunctionOperand.isFunction(place)) {
      // A place of a function type -- a cnx callback type, or a header's
      // function pointer -- takes a function and nothing else. Which
      // function it takes, a cnx one or a C header's (ADR-029), is E0879's
      // and E0880's
      return FunctionOperand.isFunction(value)
        ? DECIDED_ELSEWHERE
        : TypeFit.noConversion("notFunction");
    }
    // ADR-029: a function is a value of its own callback type and no other
    if (FunctionOperand.isFunction(value))
      return TypeFit.noConversion("function");
    if (landing === "cast" && place.stringCapacity !== null) {
      return TypeFit.noConversion("toString");
    }
    if (!TypeFit.isScalarPlace(place)) return DECIDED_ELSEWHERE;
    return landing === "cast"
      ? TypeFit.castConversion(typed, place)
      : TypeFit.storedConversion(typed, place);
  }

  /** A cast converts a number (ADR-024): an array or a string is none */
  private static castConversion(
    typed: Extract<TFitValue, { kind: "typed" }>,
    place: IOperandType,
  ): TFitVerdict {
    const value = typed.type;
    if (value.dimensions.length > 0) return TypeFit.noConversion("array");
    if (value.stringCapacity !== null) return TypeFit.noConversion("string");
    // A bitmap cast to an integer is its holding integer's cast (ADR-034)
    return !typed.evaluated &&
      TypeFit.kindOf(value) === "bitmap" &&
      (place.category === "signed" || place.category === "unsigned")
      ? TypeFit.fromBitmap(value, place)
      : DECIDED_ELSEWHERE;
  }

  /** A value stored, passed or returned into a place holding one number */
  private static storedConversion(
    typed: Extract<TFitValue, { kind: "typed" }>,
    place: IOperandType,
  ): TFitVerdict {
    const value = typed.type;
    // A whole array into a bool is E0945's, which judges it by category
    if (value.dimensions.length > 0 && place.category !== "boolean") {
      return TypeFit.noConversion("array");
    }
    // ADR-024: a conversion is judged here for a lone value of its own type;
    // one an operator computes is evaluated at the destination's type,
    // operand by operand (E0810, #1754)
    if (typed.evaluated || value.dimensions.length > 0) {
      return DECIDED_ELSEWHERE;
    }
    return TypeFit.hasOwnType(value)
      ? TypeFit.categoryFit(value, place)
      : DECIDED_ELSEWHERE;
  }

  /**
   * ADR-024: "A conversion keeps the value's essential type category" (MISRA
   * C:2012 Rule 10.3), and a bitmap converts as the integer that holds it
   * (ADR-034). The pairs the integer rules decide -- a value to an integer
   * or a bool, and an integer to a bitmap -- are theirs until they move here.
   */
  private static categoryFit(
    value: IOperandType,
    place: IOperandType,
  ): TFitVerdict {
    const from = TypeFit.kindOf(value);
    switch (TypeFit.kindOf(place)) {
      case "floating":
        return TypeFit.intoFloating(value, place, from);
      case "bitmap":
        return TypeFit.intoBitmap(from);
      default:
        return from === "bitmap"
          ? TypeFit.fromBitmap(value, place)
          : DECIDED_ELSEWHERE;
    }
  }

  /**
   * A floating place takes a floating value, an `f64` only into an `f64`
   * (E0959), and no value of another category but an unsuffixed literal
   */
  private static intoFloating(
    value: IOperandType,
    place: IOperandType,
    from: TValueKind,
  ): TFitVerdict {
    if (from === "floating") {
      return value.typeName === "f64" && place.typeName === "f32"
        ? TypeFit.needsCast("floatNarrowing")
        : CONVERTS;
    }
    return from === "none" ? DECIDED_ELSEWHERE : TypeFit.needsCast("category");
  }

  /**
   * ADR-034: "An integer beside a whole bitmap … supplies each field's
   * bits". Only an integer does, and how wide one may be is the integer
   * rules' (E0869)
   */
  private static intoBitmap(from: TValueKind): TFitVerdict {
    switch (from) {
      case "floating":
        return TypeFit.needsCast("floatToInteger");
      case "boolean":
      case "enum":
      case "character":
        return TypeFit.needsCast("category");
      default:
        return DECIDED_ELSEWHERE;
    }
  }

  /**
   * A bitmap converts as the unsigned integer that holds it (ADR-034): to
   * an integer no narrower and unsigned, and to no bool. The place is a
   * bool's or an integer's: a float's and a bitmap's are asked first, and
   * an enum's or a character's is no place for one number
   */
  private static fromBitmap(
    value: IOperandType,
    place: IOperandType,
  ): TFitVerdict {
    if (place.category === "boolean") return TypeFit.needsCast("category");
    // A bit range's width is judged with the operands that fill it (#1754)
    if (place.form.kind === "bitRange") return DECIDED_ELSEWHERE;
    // An integer whose width cnx does not read -- a header's -- is C's
    if (value.bitWidth === null || place.bitWidth === null) {
      return DECIDED_ELSEWHERE;
    }
    if (value.bitWidth > place.bitWidth) return TypeFit.needsCast("narrowing");
    return place.category === "signed"
      ? TypeFit.needsCast("signChange")
      : CONVERTS;
  }

  /** A type's essential category, or `bitmap`, which ADR-034 converts apart */
  private static kindOf(type: IOperandType): TValueKind {
    return type.bitmapTypeName === null ? type.category : "bitmap";
  }

  private static needsCast(
    reason: Extract<TFitVerdict, { kind: "needsCast" }>["reason"],
  ): TFitVerdict {
    return { kind: "needsCast", reason };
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
