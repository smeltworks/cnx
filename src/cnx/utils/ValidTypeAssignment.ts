import FunctionOperand from "./FunctionOperand";
import OperandTyper from "./OperandTyper";
import type IOperandType from "../types/IOperandType";
import type TTypeAssignmentValue from "../types/TTypeAssignmentValue";
import type TTypeAssignmentVerdict from "../types/TTypeAssignmentVerdict";
import type TEssentialCategory from "../types/TEssentialCategory";
import type ITypeAssignmentFacts from "../types/ITypeAssignmentFacts";
import type ITypeAssignmentPair from "../types/ITypeAssignmentPair";
import type TEnumValueKind from "../types/TEnumValueKind";

const SAME: TTypeAssignmentVerdict = { kind: "same" };
const CONVERTS: TTypeAssignmentVerdict = { kind: "converts" };
const DECIDED_ELSEWHERE: TTypeAssignmentVerdict = { kind: "decidedElsewhere" };

const NONE: ITypeAssignmentFacts = {
  struct: null,
  pointer: null,
  number: null,
  string: false,
  enumValue: { kind: "unresolved" },
  enumType: null,
};
const NO_FACTS: ITypeAssignmentPair = { value: NONE, place: NONE };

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
 * get `decidedElsewhere`.
 *
 * A cast is not a landing: it is decided first, by `ValidTypeCast`, and
 * the value it makes is a value of its type that lands like any other
 * (ADR-024 Nesting; owner ruling 2026-12-20).
 */
class ValidTypeAssignment {
  static judge(
    value: TTypeAssignmentValue,
    place: IOperandType,
    facts: ITypeAssignmentPair = NO_FACTS,
  ): TTypeAssignmentVerdict {
    // A variable C holds through a pointer is spelled as the type it points
    // to (ADR-046, #895): the same spelling is not the same type unless
    // both are held so, or neither is
    if (
      value.kind === "typed" &&
      ValidTypeAssignment.isSame(value.type, place) &&
      (facts.value.pointer === null) === (facts.place.pointer === null)
    ) {
      return SAME;
    }
    return (
      ValidTypeAssignment.heldPair(value, facts) ??
      ValidTypeAssignment.byKind(value, place)
    );
  }

  /**
   * A struct's and a C pointer's pairs alone, for a place 2.1 gives no type
   * of its own: a C function's pointer parameter (E0969). Any other pair is
   * decided elsewhere -- for that parameter, by the rules that take an
   * object's address (ADR-046)
   */
  static judgeHeld(
    value: TTypeAssignmentValue,
    facts: ITypeAssignmentPair,
  ): TTypeAssignmentVerdict {
    return ValidTypeAssignment.heldPair(value, facts) ?? DECIDED_ELSEWHERE;
  }

  /**
   * A struct's and a C pointer's pairs, from what 2.1 knows of each side
   * (`ITypeAssignmentFacts`); null for a pair neither is in. A number and a C pointer
   * never convert into each other (ADR-024, ADR-046: E0969), and a struct
   * and any other type never do (ADR-024: E0971). A struct or list literal
   * is typed by its place, and a cast to a struct is judged on the cast
   */
  private static heldPair(
    value: TTypeAssignmentValue,
    facts: ITypeAssignmentPair,
  ): TTypeAssignmentVerdict | null {
    // ADR-017: an enum's pairs are decided before a struct's, a string's or
    // a pointer's; a value whose enum kind cnx cannot tell -- a string, a
    // name nothing resolves -- is left to them
    if (facts.place.enumType !== null) {
      const intoEnum = ValidTypeAssignment.enumPair(
        facts.value.enumValue,
        facts.place.enumType,
      );
      if (intoEnum !== null) return intoEnum;
    }
    const string = ValidTypeAssignment.stringPair(value, facts);
    if (string !== null) return string;
    if (facts.place.struct === null)
      return ValidTypeAssignment.heldValue(value, facts);
    return ValidTypeAssignment.isTypedByPlace(value)
      ? null
      : ValidTypeAssignment.intoStructPair(facts.value, facts.place);
  }

  /**
   * A C pointer's pairs and a struct value's, which a cast converts no more
   * than a store does (ADR-024, ADR-046): a number where C holds a pointer
   * and a pointer where a number goes (E0969), and a struct where a number
   * or a pointer goes (E0971). Null for a pair neither is in. The place is
   * no struct: what goes into a struct is its own pair
   */
  static heldValue(
    value: TTypeAssignmentValue,
    facts: ITypeAssignmentPair,
  ): TTypeAssignmentVerdict | null {
    if (ValidTypeAssignment.isTypedByPlace(value)) return null;
    const from = facts.value;
    const into = facts.place;
    if (into.pointer !== null) return ValidTypeAssignment.atPointer(from);
    if (into.number !== null && from.pointer !== null) {
      return ValidTypeAssignment.noConversion("pointerAtNumber");
    }
    return from.struct !== null && into.number !== null
      ? ValidTypeAssignment.noConversion("outOfStruct")
      : null;
  }

  /** A struct or list literal, which the place it lands in types */
  private static isTypedByPlace(value: TTypeAssignmentValue): boolean {
    return (
      value.kind === "untypedLiteral" &&
      (value.literal === "struct" || value.literal === "list")
    );
  }

  /**
   * E0428: an enum takes only a member of its own enum (ADR-017); null for
   * one of its members, and for a name nothing resolves, which is E0427's
   */
  private static enumPair(
    from: TEnumValueKind,
    enumType: string,
  ): TTypeAssignmentVerdict | null {
    if (from.kind === "unresolved") return null;
    if (from.kind === "enum" && from.typeName === enumType) return null;
    return ValidTypeAssignment.noConversion("intoEnum");
  }

  /**
   * ADR-045: a string lands only in a `string<N>` (E0914), and a `string<N>`
   * holds only a string (E0923). A function is no value of either, which
   * E0978 says; a value cnx cannot tell is a string is not judged. A cast
   * is judged as one
   */
  private static stringPair(
    value: TTypeAssignmentValue,
    facts: ITypeAssignmentPair,
  ): TTypeAssignmentVerdict | null {
    if (value.kind === "typed" && FunctionOperand.isFunction(value.type)) {
      return null;
    }
    if (facts.place.string === true) {
      return facts.value.string === false
        ? ValidTypeAssignment.noConversion("intoString")
        : null;
    }
    return ValidTypeAssignment.landsString(value) && facts.place.number !== null
      ? ValidTypeAssignment.noConversion("stringAtNumber")
      : null;
  }

  /**
   * A string that lands as one value where a number goes: a string literal
   * or a whole `string<N>`. One of its characters, `s[0]`, is a character,
   * which the character rules judge (E0945), though a `string<1>` takes it
   */
  private static landsString(value: TTypeAssignmentValue): boolean {
    if (value.kind === "untypedLiteral") return value.literal === "string";
    return value.kind === "typed" && OperandTyper.isScalarString(value.type);
  }

  /** Where C holds a pointer: a number is E0969, a struct E0971 */
  private static atPointer(
    from: ITypeAssignmentFacts,
  ): TTypeAssignmentVerdict | null {
    if (from.number !== null)
      return ValidTypeAssignment.noConversion("numberAtPointer");
    return from.struct === null
      ? null
      : ValidTypeAssignment.noConversion("outOfStruct");
  }

  /**
   * E0971: a struct holds only a struct of its own type. A value cnx cannot
   * name is not judged
   */
  private static intoStructPair(
    from: ITypeAssignmentFacts,
    into: ITypeAssignmentFacts,
  ): TTypeAssignmentVerdict | null {
    if (from.struct === into.struct) return null;
    const other =
      from.struct !== null ||
      from.number !== null ||
      from.pointer !== null ||
      from.string === true;
    return other ? ValidTypeAssignment.noConversion("intoStruct") : null;
  }

  /** Each kind of value, past the pairs a struct or a C pointer is in */
  private static byKind(
    value: TTypeAssignmentValue,
    place: IOperandType,
  ): TTypeAssignmentVerdict {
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
          ? ValidTypeAssignment.noConversion("notFunction")
          : DECIDED_ELSEWHERE;
      case "cnxUntyped":
        return { kind: "untypedValue" };
      case "typed":
        return ValidTypeAssignment.conversion(value, place);
    }
  }

  /** Question 1: the value's type is the place's type */
  private static isSame(value: IOperandType, place: IOperandType): boolean {
    return (
      ValidTypeAssignment.hasOwnType(value) &&
      value.typeName === place.typeName &&
      value.stringCapacity === place.stringCapacity &&
      value.callbackTypeName === place.callbackTypeName &&
      value.enumTypeName === place.enumTypeName &&
      value.bitmapTypeName === place.bitmapTypeName &&
      ValidTypeAssignment.sameDimensions(value.dimensions, place.dimensions)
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
    typed: Extract<TTypeAssignmentValue, { kind: "typed" }>,
    place: IOperandType,
  ): TTypeAssignmentVerdict {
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
        : ValidTypeAssignment.noConversion("notFunction");
    }
    // ADR-029: a function is a value of its own callback type and no other
    if (FunctionOperand.isFunction(value))
      return ValidTypeAssignment.noConversion("function");
    if (!ValidTypeAssignment.holdsOneNumber(place)) return DECIDED_ELSEWHERE;
    return ValidTypeAssignment.storedConversion(typed, place);
  }

  /** A value stored, passed or returned into a place holding one number */
  private static storedConversion(
    typed: Extract<TTypeAssignmentValue, { kind: "typed" }>,
    place: IOperandType,
  ): TTypeAssignmentVerdict {
    const value = typed.type;
    // A whole array into a bool is E0945's, which judges it by category
    if (value.dimensions.length > 0 && place.category !== "boolean") {
      return ValidTypeAssignment.noConversion("array");
    }
    if (value.dimensions.length > 0) return DECIDED_ELSEWHERE;
    // ADR-024: a value an operator computes is evaluated at the
    // destination's type, operand by operand
    if (typed.evaluated) {
      return ValidTypeAssignment.evaluatedConversion(value, place);
    }
    return ValidTypeAssignment.hasOwnType(value)
      ? ValidTypeAssignment.categoryFit(value, place)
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
  ): TTypeAssignmentVerdict {
    const from = ValidTypeAssignment.kindOf(value);
    switch (ValidTypeAssignment.kindOf(place)) {
      case "floating":
        return ValidTypeAssignment.intoFloating(value, place, from);
      case "bitmap":
        return ValidTypeAssignment.intoBitmap(from);
      default:
        return from === "bitmap"
          ? ValidTypeAssignment.fromBitmap(value, place)
          : DECIDED_ELSEWHERE;
    }
  }

  /**
   * ADR-024: an operation is evaluated at its destination's type, operand by
   * operand, a cast's at the type it casts to. Into a floating type each
   * operand with a type of its own converts to it, so an `f64` operand
   * narrows into an `f32` (E0959), and an unsuffixed literal takes the
   * destination's type. The pairs an operation makes with an integer
   * operand or into an integer type are the integer rules' (E0810, E0869,
   * E0891; #1754)
   */
  static evaluatedConversion(
    value: IOperandType,
    place: IOperandType,
  ): TTypeAssignmentVerdict {
    if (ValidTypeAssignment.kindOf(place) !== "floating") {
      return DECIDED_ELSEWHERE;
    }
    const operands =
      value.form.kind === "composite" ? value.form.leaves : [value];
    const narrows = operands.some(
      (operand) =>
        operand !== null &&
        ValidTypeAssignment.hasOwnType(operand) &&
        ValidTypeAssignment.kindOf(operand) === "floating" &&
        ValidTypeAssignment.intoFloating(operand, place, "floating").kind ===
          "needsCast",
    );
    return narrows
      ? ValidTypeAssignment.needsCast("floatOperandNarrowing")
      : DECIDED_ELSEWHERE;
  }

  /**
   * A floating place takes a floating value, an `f64` only into an `f64`
   * (E0959), and no value of another category but an unsuffixed literal
   */
  private static intoFloating(
    value: IOperandType,
    place: IOperandType,
    from: TValueKind,
  ): TTypeAssignmentVerdict {
    if (from === "floating") {
      return value.typeName === "f64" && place.typeName === "f32"
        ? ValidTypeAssignment.needsCast("floatNarrowing")
        : CONVERTS;
    }
    return from === "none"
      ? DECIDED_ELSEWHERE
      : ValidTypeAssignment.needsCast("category");
  }

  /**
   * ADR-034: "An integer beside a whole bitmap … supplies each field's
   * bits". Only an integer does, and how wide one may be is the integer
   * rules' (E0869)
   */
  private static intoBitmap(from: TValueKind): TTypeAssignmentVerdict {
    switch (from) {
      case "floating":
        return ValidTypeAssignment.needsCast("floatToInteger");
      case "boolean":
      case "enum":
      case "character":
        return ValidTypeAssignment.needsCast("category");
      default:
        return DECIDED_ELSEWHERE;
    }
  }

  /**
   * A bitmap converts as the unsigned integer that holds it (ADR-034): to
   * an integer no narrower and unsigned, and to no bool. A cast converts a
   * bitmap so too (`ValidTypeCast`). The place is a
   * bool's or an integer's: a float's and a bitmap's are asked first, and
   * an enum's or a character's is no place for one number
   */
  static fromBitmap(
    value: IOperandType,
    place: IOperandType,
  ): TTypeAssignmentVerdict {
    if (place.category === "boolean")
      return ValidTypeAssignment.needsCast("category");
    // A bit range's width is judged with the operands that fill it (#1754)
    if (place.form.kind === "bitRange") return DECIDED_ELSEWHERE;
    // An integer whose width cnx does not read -- a header's -- is C's
    if (value.bitWidth === null || place.bitWidth === null) {
      return DECIDED_ELSEWHERE;
    }
    if (value.bitWidth > place.bitWidth)
      return ValidTypeAssignment.needsCast("narrowing");
    return place.category === "signed"
      ? ValidTypeAssignment.needsCast("signChange")
      : CONVERTS;
  }

  /** A type's essential category, or `bitmap`, which ADR-034 converts apart */
  static kindOf(type: IOperandType): TValueKind {
    return type.bitmapTypeName === null ? type.category : "bitmap";
  }

  private static needsCast(
    reason: Extract<TTypeAssignmentVerdict, { kind: "needsCast" }>["reason"],
  ): TTypeAssignmentVerdict {
    return { kind: "needsCast", reason };
  }

  /**
   * A place for one number: an integer, a float, a bool or a whole bitmap.
   * An enum's, a struct's, a string's and a handle's are their own rules'.
   */
  static holdsOneNumber(place: IOperandType): boolean {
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
    reason: Extract<TTypeAssignmentVerdict, { kind: "noConversion" }>["reason"],
  ): TTypeAssignmentVerdict {
    return { kind: "noConversion", reason };
  }

  private static sameDimensions(
    a: ReadonlyArray<number | string>,
    b: ReadonlyArray<number | string>,
  ): boolean {
    return a.length === b.length && a.every((size, i) => size === b[i]);
  }
}

export default ValidTypeAssignment;
