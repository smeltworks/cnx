import FunctionOperand from "./FunctionOperand";
import IntegerConversion from "./IntegerConversion";
import NumberPlace from "./NumberPlace";
import TypeAssignmentVerdicts from "./TypeAssignmentVerdicts";
import type IOperandType from "../types/IOperandType";
import type IPlaceFacts from "../types/IPlaceFacts";
import type IValueFacts from "../types/IValueFacts";
import type TTypeAssignmentValue from "../types/TTypeAssignmentValue";
import type TTypeAssignmentVerdict from "../types/TTypeAssignmentVerdict";
import type TEssentialCategory from "../types/TEssentialCategory";
import type ITypeAssignmentPair from "../types/ITypeAssignmentPair";
import type TEnumValueKind from "../types/TEnumValueKind";
import type TArrayPlace from "../types/TArrayPlace";

/** A value's essential category, or a bitmap, which converts apart */
type TValueKind = TEssentialCategory | "bitmap";

/** The categories no number place but their own takes (ADR-024) */
const KEPT_CATEGORIES: ReadonlySet<TValueKind> = new Set([
  "boolean",
  "character",
  "enum",
]);

/** The number places a value of a kept category does not land in */
const CATEGORY_FREE_PLACES: ReadonlySet<TValueKind> = new Set([
  "signed",
  "unsigned",
  "floating",
  "bitmap",
]);

/** A value the typer typed */
type TTypedValue = Extract<TTypeAssignmentValue, { kind: "typed" }>;

/**
 * The one check of whether a value's type may be assigned to the place it
 * lands in (#1498, owner rulings 2026-12-19). It is pure: it reads only its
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
 * (ADR-024 Nesting; owner ruling 2026-12-20). The rules a store and a cast
 * share are this class's, and `ValidTypeCast` asks them here.
 */
class ValidTypeAssignment {
  static judge(
    value: TTypeAssignmentValue,
    place: IOperandType,
    facts: ITypeAssignmentPair,
  ): TTypeAssignmentVerdict {
    // A variable C holds through a pointer is spelled as the type it points
    // to (ADR-046, #895): the same spelling is not the same type unless
    // both are held so, or neither is
    if (
      value.kind === "typed" &&
      ValidTypeAssignment.isSame(value.type, place) &&
      (facts.value.pointer === null) === (facts.place.pointer === null)
    ) {
      return TypeAssignmentVerdicts.SAME;
    }
    const decided =
      ValidTypeAssignment.judgeByFacts(value, facts) ??
      ValidTypeAssignment.intoWholeArray(value, place, facts.place) ??
      ValidTypeAssignment.judgeByValueKind(value, place, facts);
    if (decided !== null) return decided;
    // What is left is a typed value, a constant, or a literal, which its own
    // rule judges
    if (value.kind === "typed") {
      return ValidTypeAssignment.judgeTyped(value, place, facts.place);
    }
    return value.kind === "constant"
      ? ValidTypeAssignment.judgeConstant(place)
      : TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
  }

  /**
   * A value landing in a place 2.1 gives no type of its own, a C function's
   * pointer parameter (E0969): only the C pointer's and the struct's pairs
   * are decided. Any other is decided elsewhere -- for that parameter, by
   * the rules that take an object's address (ADR-046)
   */
  static judgeWithoutPlaceType(
    value: TTypeAssignmentValue,
    facts: ITypeAssignmentPair,
  ): TTypeAssignmentVerdict {
    return (
      ValidTypeAssignment.pointerOrStructPair(value, facts) ??
      TypeAssignmentVerdicts.DECIDED_ELSEWHERE
    );
  }

  /**
   * The pairs decided from what 2.1 knows of each side besides its type
   * (`IValueFacts`, `IPlaceFacts`): an enum's, a string's, a struct's and a
   * C pointer's; null for a pair none of them is in. A struct or list
   * literal is typed by its place, and a cast to a struct is judged on the
   * cast
   */
  private static judgeByFacts(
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
    if (facts.place.struct === null) {
      return ValidTypeAssignment.pointerOrStructPair(value, facts);
    }
    return ValidTypeAssignment.isTypedByPlace(value)
      ? null
      : ValidTypeAssignment.intoStruct(facts.value, facts.place);
  }

  /**
   * A C pointer's pairs and a struct value's, which a cast converts no more
   * than a store does (ADR-024, ADR-046): a number where C holds a pointer
   * and a pointer where a number goes (E0969), and a struct where a number
   * or a pointer goes (E0971). Null for a pair neither is in. The place is
   * no struct: what goes into a struct is its own pair
   */
  static pointerOrStructPair(
    value: TTypeAssignmentValue,
    facts: ITypeAssignmentPair,
  ): TTypeAssignmentVerdict | null {
    if (ValidTypeAssignment.isTypedByPlace(value)) return null;
    const from = facts.value;
    const into = facts.place;
    if (into.pointer !== null) return ValidTypeAssignment.intoPointer(from);
    if (into.numberType !== null && from.pointer !== null) {
      return TypeAssignmentVerdicts.noConversion("pointerIntoNumber");
    }
    return from.struct !== null && into.numberType !== null
      ? TypeAssignmentVerdicts.noConversion("structIntoScalar")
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
    return TypeAssignmentVerdicts.noConversion("valueIntoEnum");
  }

  /**
   * ADR-045: a string lands only in a `string<N>` (E0914), and a `string<N>`
   * holds only a string (E0923). Both ask the one answer to "is this value a
   * string", so a `char[N]`, a substring and a concatenation are strings
   * wherever they land. One of a string's characters, `s[0]`, is both: a
   * `string<N>` takes it as `s[0, 1]`, and where a number goes it is the
   * character it is typed as, which the character rules judge (E0945). A function is no
   * value of either, which E0978 says; a value cnx cannot tell is a string
   * is not judged
   */
  private static stringPair(
    value: TTypeAssignmentValue,
    facts: ITypeAssignmentPair,
  ): TTypeAssignmentVerdict | null {
    if (value.kind === "typed" && FunctionOperand.isFunction(value.type)) {
      return null;
    }
    if (facts.place.takesWholeString) {
      return facts.value.isString === false
        ? TypeAssignmentVerdicts.noConversion("valueIntoString")
        : null;
    }
    // A string that is also a character, `s[0]`, is the character rules'
    // where a number goes
    const string =
      facts.value.isString === true && facts.value.numberName === null;
    return string && facts.place.numberType !== null
      ? TypeAssignmentVerdicts.noConversion("stringIntoNumber")
      : null;
  }

  /** Where C holds a pointer: a number is E0969, a struct E0971 */
  private static intoPointer(from: IValueFacts): TTypeAssignmentVerdict | null {
    if (from.numberName !== null) {
      return TypeAssignmentVerdicts.noConversion("numberIntoPointer");
    }
    return from.struct === null
      ? null
      : TypeAssignmentVerdicts.noConversion("structIntoScalar");
  }

  /**
   * E0971: a struct holds only a struct of its own type. A value cnx cannot
   * name is not judged
   */
  private static intoStruct(
    from: IValueFacts,
    into: IPlaceFacts,
  ): TTypeAssignmentVerdict | null {
    if (from.struct === into.struct) return null;
    const other =
      from.struct !== null ||
      from.numberName !== null ||
      from.pointer !== null ||
      from.isString === true;
    return other
      ? TypeAssignmentVerdicts.noConversion("valueIntoStruct")
      : null;
  }

  /**
   * The rules a store and a cast share, by the value's kind; null for a
   * struct literal, a list and C's null, which each judges by its own rule,
   * and for a value that is no function in no function's place.
   *
   * A cnx value with no type is a defect wherever it lands, and a header's
   * value is C's. A header's type cnx does not read -- a pointer typedef, a
   * C++ template's instance -- is C's to judge too, but for a whole array's
   * shape (`intoWholeArray`); the typer reads every function type, so it is
   * never one. ADR-029: a place of a function type
   * takes a function and nothing else (`functionIntoFunction`), and a
   * function is a value of its own callback type and no other
   */
  static judgeByValueKind(
    value: TTypeAssignmentValue,
    place: IOperandType,
    facts: ITypeAssignmentPair,
  ): TTypeAssignmentVerdict | null {
    if (value.kind === "cnxUntyped")
      return TypeAssignmentVerdicts.UNTYPED_VALUE;
    if (value.kind === "leftToC") return TypeAssignmentVerdicts.CONVERTS;
    if (value.kind === "bareEnumMember") {
      return TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
    }
    if (place.unreadHeaderType === true) return TypeAssignmentVerdicts.CONVERTS;
    // A struct or list literal is typed by its place, and C's null is no
    // value of cnx's: each is its own rule's. A string literal is a string,
    // which a function's place takes no more than any other value
    if (value.kind === "untypedLiteral" && value.literal !== "string") {
      return null;
    }
    const isFunction =
      value.kind === "typed" && FunctionOperand.isFunction(value.type);
    if (FunctionOperand.isFunction(place)) {
      return isFunction
        ? ValidTypeAssignment.functionIntoFunction(value.type, place, facts)
        : TypeAssignmentVerdicts.noConversion("valueIntoFunction");
    }
    if (isFunction) {
      // A place cnx names no type of is a header's field of a type it does
      // not read, which may be a pointer to a function: C's to judge, as an
      // unread header type is
      return place.typeName === null
        ? TypeAssignmentVerdicts.CONVERTS
        : TypeAssignmentVerdicts.noConversion("functionIntoValue");
    }
    return null;
  }

  /**
   * A function into a place of another function type. Its type must be the
   * function type the place takes (E0879): a cnx callback type's signature
   * as declared, a C function type by C type identity, a number passed by
   * value as the cnx number it is (ADR-029, `facts.signature`). A value of
   * a callback type a struct's field has is of that type only, and stands
   * in for no other cnx callback type (E0880, ADR-029 §2); an `ISR` takes
   * any function of its signature (ADR-040), as a C function pointer does.
   * A pair whose function types are not read is C's to compare
   */
  private static functionIntoFunction(
    value: IOperandType,
    place: IOperandType,
    facts: ITypeAssignmentPair,
  ): TTypeAssignmentVerdict {
    if (facts.signature === "mismatch") {
      return TypeAssignmentVerdicts.noConversion("otherSignature");
    }
    return ValidTypeAssignment.isOtherCallbackType(
      value,
      place,
      facts.value.nominalCallback,
    )
      ? TypeAssignmentVerdicts.noConversion("nominalCallback")
      : TypeAssignmentVerdicts.CONVERTS;
  }

  /**
   * ADR-029 §2: whether `value`, of a callback type a struct's field has
   * (`nominalCallback`), is beside another cnx callback type, `place`'s. A
   * comparison asks it of a named callback type and the value beside it
   * (`FunctionComparison`)
   */
  static isOtherCallbackType(
    value: IOperandType,
    place: IOperandType,
    nominalCallback: boolean,
  ): boolean {
    return (
      place.callbackTypeName !== null &&
      value.callbackTypeName !== place.callbackTypeName &&
      nominalCallback
    );
  }

  /** Question 1: the value's type is the place's type */
  private static isSame(value: IOperandType, place: IOperandType): boolean {
    return (
      ValidTypeAssignment.hasOwnType(value) &&
      value.typeName === place.typeName &&
      // A field holds its own width, not its integer's (ADR-034)
      value.bitWidth === place.bitWidth &&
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

  /**
   * A constant is a number, and keeps its category as a literal does
   * (ADR-024): it lands in no bool. A number into a number is the integer
   * rules', as a literal's is (E0868), and a bit window is filled by the
   * bits ADR-007 judges
   */
  private static judgeConstant(place: IOperandType): TTypeAssignmentVerdict {
    return place.form.kind !== "bitRange" &&
      NumberPlace.holdsOne(place) &&
      ValidTypeAssignment.kindOf(place) === "boolean"
      ? TypeAssignmentVerdicts.needsCast("category")
      : TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
  }

  /**
   * Question 2 for a typed value that is no function in no function's
   * place: whether it converts to the place's type
   */
  private static judgeTyped(
    typed: TTypedValue,
    place: IOperandType,
    placeFacts: IPlaceFacts,
  ): TTypeAssignmentVerdict {
    // A value that is no array -- a list, a string, a scalar -- is ADR-035's
    // value rules' where a whole array goes
    if (placeFacts.wholeArray !== null) {
      return TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
    }
    const holdsOneNumber = NumberPlace.holdsOne(place);
    // A struct holds one value as a number's place does (ADR-024)
    if (holdsOneNumber || placeFacts.struct !== null) {
      const wholeArray = ValidTypeAssignment.fromWholeArray(typed.type);
      if (wholeArray !== null) return wholeArray;
    }
    return holdsOneNumber
      ? ValidTypeAssignment.judgeIntoNumberPlace(typed, place)
      : TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
  }

  /**
   * ADR-024: a whole array converts to no single value, so it has no
   * conversion where one value goes -- a number's place, a struct's, or the
   * type a cast names. Null for a value that is no whole array. A store and a
   * cast both ask it (#1498 review: a bool's place included)
   */
  static fromWholeArray(
    valueType: IOperandType,
  ): TTypeAssignmentVerdict | null {
    return valueType.dimensions.length > 0
      ? TypeAssignmentVerdicts.noConversion("arrayIntoValue")
      : null;
  }

  /**
   * A typed array landing whole, which is judged before any rule of the
   * value's kind: its shape is cnx's even where its elements are C's (#1498
   * review: a pointer typedef's array was C's whole, so a declaration of two
   * took a copy of four). Null for any other pair
   */
  private static intoWholeArray(
    value: TTypeAssignmentValue,
    place: IOperandType,
    placeFacts: IPlaceFacts,
  ): TTypeAssignmentVerdict | null {
    if (
      placeFacts.wholeArray === null ||
      value.kind !== "typed" ||
      value.type.dimensions.length === 0
    ) {
      return null;
    }
    return ValidTypeAssignment.intoArray(
      value.type,
      place,
      placeFacts.wholeArray,
    );
  }

  /**
   * E0866: a whole array lands as an array of its place's shape and element
   * type, since no element is converted (ADR-014, ADR-035). A parameter
   * reads the caller's array, so a size that does not fold may agree there
   * (#2194); a copy writes, so its sizes are the same (#1209).
   */
  private static intoArray(
    value: IOperandType,
    place: IOperandType,
    arrayPlace: TArrayPlace,
  ): TTypeAssignmentVerdict {
    const rows = ValidTypeAssignment.charRowsOf(value, place);
    if (
      !ValidTypeAssignment.sameShape(
        rows ?? value.dimensions,
        place.dimensions,
        arrayPlace === "parameter",
      )
    ) {
      return TypeAssignmentVerdicts.noConversion("arrayShape", rows);
    }
    if (rows !== null) return TypeAssignmentVerdicts.CONVERTS;
    const valueElement = { ...value, dimensions: [] };
    const placeElement = { ...place, dimensions: [] };
    if (ValidTypeAssignment.areCElements(valueElement, placeElement)) {
      return TypeAssignmentVerdicts.CONVERTS;
    }
    return ValidTypeAssignment.isSame(valueElement, placeElement)
      ? TypeAssignmentVerdicts.CONVERTS
      : TypeAssignmentVerdicts.noConversion("arrayElement");
  }

  /**
   * ADR-045: a `string<N>` is stored as `char[N + 1]`, so an array of them
   * reaches C's rows of `char` as those rows: the sizes it is compared at.
   * `char` is C's type, never cnx's, so only C reads such rows (#1498
   * review: `string<15>[2]` passed for `const char names[2][16]`, which C
   * accepts, was E0866). Rows of `char` are no strings, since nothing
   * terminates them, so they are not read the other way. Null for any
   * other pair.
   */
  private static charRowsOf(
    value: IOperandType,
    place: IOperandType,
  ): ReadonlyArray<number | string> | null {
    if (
      place.typeName !== "char" ||
      value.stringCapacity === null ||
      place.dimensions.length !== value.dimensions.length + 1
    ) {
      return null;
    }
    return [...value.dimensions, value.stringCapacity + 1];
  }

  /**
   * Whether C decides that two arrays' elements are one type, as it decides
   * it for one value of them. An element of a header's type cnx reads
   * nothing of -- one a macro names, a C++ template's instance -- is C's
   * against any element (#1498 review: a typedef of a macro's `unsigned
   * short` was taken for no `u16`). A C pointer cnx reads no target of
   * (#2497) is C's to compare with another element C holds as a pointer;
   * any other element is none, which cnx can say (#1498 review: `int
   * *slots[2]` passed for a `u32[2]`, and four `u8` copied into four
   * `CsiBytes` pointers, reached C, which rejected both). Two functions, one
   * a C function pointer, are the header compiler's to tell apart too (#1498
   * review: an alias of a C callback typedef was another type).
   */
  private static areCElements(value: IOperandType, place: IOperandType) {
    if (
      ValidTypeAssignment.isUnknownElement(value) ||
      ValidTypeAssignment.isUnknownElement(place)
    ) {
      return true;
    }
    if (value.cPointer === true || place.cPointer === true) {
      return (
        ValidTypeAssignment.isHeldAsPointer(value) &&
        ValidTypeAssignment.isHeldAsPointer(place)
      );
    }
    return (
      FunctionOperand.isFunction(value) &&
      FunctionOperand.isFunction(place) &&
      (value.functionPointer === true || place.functionPointer === true)
    );
  }

  /**
   * An element C holds as a pointer: a C pointer cnx reads no target of,
   * an ADR-030 handle, a function, a `cstring`. A number, a bool, an enum,
   * a string or a struct is held as itself.
   */
  private static isHeldAsPointer(element: IOperandType): boolean {
    return (
      element.cPointer === true ||
      element.handleTypeName !== null ||
      FunctionOperand.isFunction(element) ||
      element.typeName === "cstring"
    );
  }

  /**
   * An element of a header's type cnx reads nothing of: one the typer marks
   * as unread, or one it names nothing at all, and that is no C pointer
   */
  private static isUnknownElement(element: IOperandType): boolean {
    return (
      (element.unreadHeaderType === true || element.typeName === null) &&
      element.cPointer !== true
    );
  }

  /**
   * Whether two arrays have one shape: the same sizes, where a size that
   * does not fold agrees with any other when `unfoldedAgrees`
   */
  private static sameShape(
    value: ReadonlyArray<number | string>,
    place: ReadonlyArray<number | string>,
    unfoldedAgrees: boolean,
  ): boolean {
    return (
      value.length === place.length &&
      value.every(
        (size, i) =>
          size === place[i] ||
          (unfoldedAgrees &&
            (typeof size !== "number" || typeof place[i] !== "number")),
      )
    );
  }

  /** A value stored, passed or returned into a place holding one number */
  private static judgeIntoNumberPlace(
    typed: TTypedValue,
    place: IOperandType,
  ): TTypeAssignmentVerdict {
    const valueType = typed.type;
    if (ValidTypeAssignment.kindOf(place) === "boolean") {
      return ValidTypeAssignment.intoBool(valueType, place);
    }
    if (ValidTypeAssignment.floatIntoInteger(typed, place)) {
      return TypeAssignmentVerdicts.needsCast("floatToInteger");
    }
    // ADR-024 (MISRA C:2012 Rule 10.3): a Boolean, a character or an enum
    // keeps its category, a literal's and an operation's included
    if (ValidTypeAssignment.keepsCategory(typed, place)) {
      return TypeAssignmentVerdicts.needsCast("category");
    }
    // ADR-024: a value an operator computes is evaluated at the
    // destination's type, operand by operand, and lands in an integer at
    // the integer type it is evaluated at
    if (typed.evaluated) {
      return NumberPlace.holdsInteger(place)
        ? IntegerConversion.judge(valueType, place, true)
        : ValidTypeAssignment.evaluatedConversion(valueType, place);
    }
    // ADR-072: a bit extraction is judged by the bits it takes
    if (valueType.form.kind === "bitRange") {
      return IntegerConversion.judge(valueType, place, true);
    }
    return ValidTypeAssignment.hasOwnType(valueType)
      ? ValidTypeAssignment.judgeByCategory(valueType, place)
      : TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
  }

  /**
   * ADR-024: "A conversion keeps the value's essential type category" (MISRA
   * C:2012 Rule 10.3), an integer converts to an integer no narrower and of
   * its sign, and a bitmap converts as the integer that holds it (ADR-034).
   * An integer into a whole bitmap supplies each field's bits (ADR-034).
   */
  private static judgeByCategory(
    valueType: IOperandType,
    place: IOperandType,
  ): TTypeAssignmentVerdict {
    const valueKind = ValidTypeAssignment.kindOf(valueType);
    switch (ValidTypeAssignment.kindOf(place)) {
      case "floating":
        return ValidTypeAssignment.intoFloating(valueType, place, valueKind);
      // ADR-034: "An integer beside a whole bitmap … supplies each field's
      // bits", and how wide one may be is the integer rules' (E0869)
      case "bitmap":
        return TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
      default:
        return valueKind === "bitmap"
          ? ValidTypeAssignment.fromBitmap(valueType, place)
          : IntegerConversion.judge(valueType, place, true);
    }
  }

  /**
   * ADR-024: an operation is evaluated at its destination's type, operand by
   * operand, a cast's at the type it casts to. Into a floating type each
   * operand with a type of its own converts to it, so an `f64` operand
   * narrows into an `f32` (E0959), and an unsuffixed literal takes the
   * destination's type. A float operand into an integer, and an operation
   * of a kept category, are decided before it is reached; the other pairs
   * an operation makes with an integer operand or into an integer type are
   * the integer rules' (E0810, E0869; #1754)
   */
  static evaluatedConversion(
    valueType: IOperandType,
    place: IOperandType,
  ): TTypeAssignmentVerdict {
    if (ValidTypeAssignment.kindOf(place) !== "floating") {
      return TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
    }
    const operands = ValidTypeAssignment.operandsOf(valueType);
    const narrows = operands.some(
      (operand) =>
        operand !== null &&
        ValidTypeAssignment.hasOwnType(operand) &&
        ValidTypeAssignment.kindOf(operand) === "floating" &&
        ValidTypeAssignment.intoFloating(operand, place, "floating").kind ===
          "needsCast",
    );
    return narrows
      ? TypeAssignmentVerdicts.needsCast("floatOperandNarrowing")
      : TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
  }

  /**
   * A floating place takes a floating value, an `f64` only into an `f64`
   * (E0959), and no value of another category but an unsuffixed literal
   */
  private static intoFloating(
    valueType: IOperandType,
    place: IOperandType,
    valueKind: TValueKind,
  ): TTypeAssignmentVerdict {
    if (valueKind === "floating") {
      return valueType.typeName === "f64" && place.typeName === "f32"
        ? TypeAssignmentVerdicts.needsCast("floatNarrowing")
        : TypeAssignmentVerdicts.CONVERTS;
    }
    // An integer or a bitmap: a Boolean, a character and an enum are
    // decided before
    return valueKind === "none"
      ? TypeAssignmentVerdicts.DECIDED_ELSEWHERE
      : TypeAssignmentVerdicts.needsCast("category");
  }

  /**
   * A bitmap converts as the unsigned integer that holds it (ADR-034): to
   * an integer no narrower and unsigned. A cast converts a bitmap so too
   * (`ValidTypeCast`). The place is an integer's: a bool's, a float's and a
   * bitmap's are asked first, and an enum's or a character's is no place
   * for one number
   */
  static fromBitmap(
    valueType: IOperandType,
    place: IOperandType,
  ): TTypeAssignmentVerdict {
    // A bit range's width is judged with the operands that fill it (#1754)
    if (place.form.kind === "bitRange") {
      return TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
    }
    // An integer whose width cnx does not read -- a header's -- is C's
    if (valueType.bitWidth === null || place.bitWidth === null) {
      return TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
    }
    if (valueType.bitWidth > place.bitWidth) {
      return TypeAssignmentVerdicts.needsCast("narrowing");
    }
    return place.category === "signed"
      ? TypeAssignmentVerdicts.needsCast("signChange")
      : TypeAssignmentVerdicts.CONVERTS;
  }

  /**
   * ADR-024 (MISRA C:2012 Rule 10.3): a Boolean takes only a Boolean -- no
   * integer, literal or not, no character, enum, float or bitmap (ADR-034).
   * A bit extraction is judged by its bits, as everywhere (ADR-072): one
   * bit is a Boolean, and more are narrowing. A bit window is filled by the
   * bits ADR-007 judges, whatever the value
   */
  private static intoBool(
    valueType: IOperandType,
    place: IOperandType,
  ): TTypeAssignmentVerdict {
    if (place.form.kind === "bitRange") {
      return TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
    }
    const form = valueType.form;
    if (form.kind === "bitRange") {
      return form.width === null || form.width <= 1
        ? TypeAssignmentVerdicts.CONVERTS
        : TypeAssignmentVerdicts.needsCast("narrowing");
    }
    const kind = ValidTypeAssignment.kindOf(valueType);
    if (kind === "boolean") return TypeAssignmentVerdicts.CONVERTS;
    if (kind !== "none" || ValidTypeAssignment.isIntegerLiteral(valueType)) {
      return TypeAssignmentVerdicts.needsCast("category");
    }
    return TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
  }

  /**
   * An unsuffixed integer literal, or an operation of nothing else
   * (`1 + 1`), which has no category until a place gives it one
   */
  static isIntegerLiteral(valueType: IOperandType): boolean {
    const form = valueType.form;
    if (form.kind === "literal") return form.literal === "integer";
    return (
      form.kind === "composite" &&
      form.leaves.length > 0 &&
      form.leaves.every(
        (leaf) => leaf !== null && ValidTypeAssignment.isIntegerLiteral(leaf),
      )
    );
  }

  /**
   * ADR-024: no float converts to an integer but by a cast, which saturates
   * -- an unsuffixed float literal, and into an integer a float operand of
   * an operation, included. A bitmap takes an integer (ADR-034); an
   * operation with a float operand into one is #2684's (E0810)
   */
  private static floatIntoInteger(
    typed: TTypedValue,
    place: IOperandType,
  ): boolean {
    const valueType = typed.type;
    if (NumberPlace.holdsInteger(place)) {
      return ValidTypeAssignment.operandsOf(valueType).some(
        (operand) => operand?.category === "floating",
      );
    }
    return (
      place.bitmapTypeName !== null &&
      !typed.evaluated &&
      valueType.category === "floating"
    );
  }

  /**
   * Whether a Boolean, character or enum value lands in an integer, a
   * float or a bitmap, none of which takes its category. A bit extraction
   * reinterprets bits and has none, and a bit range is filled by the bits
   * ADR-007 judges. An operation into a bitmap is the operation's rules'
   * (#2583, #2684), as its float operand is
   */
  private static keepsCategory(
    typed: TTypedValue,
    place: IOperandType,
  ): boolean {
    const valueType = typed.type;
    if (valueType.form.kind === "bitRange" || place.form.kind === "bitRange") {
      return false;
    }
    if (typed.evaluated && place.bitmapTypeName !== null) return false;
    return (
      KEPT_CATEGORIES.has(ValidTypeAssignment.kindOf(valueType)) &&
      CATEGORY_FREE_PLACES.has(ValidTypeAssignment.kindOf(place))
    );
  }

  /** The operands an operation evaluates, or the value itself */
  private static operandsOf(
    valueType: IOperandType,
  ): ReadonlyArray<IOperandType | null> {
    return valueType.form.kind === "composite"
      ? valueType.form.leaves
      : [valueType];
  }

  /** A type's essential category, or `bitmap`, which ADR-034 converts apart */
  static kindOf(type: IOperandType): TValueKind {
    return type.bitmapTypeName === null ? type.category : "bitmap";
  }

  private static sameDimensions(
    a: ReadonlyArray<number | string>,
    b: ReadonlyArray<number | string>,
  ): boolean {
    return a.length === b.length && a.every((size, i) => size === b[i]);
  }
}

export default ValidTypeAssignment;
