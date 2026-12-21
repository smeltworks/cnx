/**
 * `ValidTypeAssignment`'s answer for one value landing in one place (#1498). It asks
 * two questions in order: is the value's type the place's type (`same`),
 * and only if not, may the value convert to it (`converts`), and if so whether only a cast
 * says it (`needsCast`) or no conversion exists (`noConversion`).
 */
type TTypeAssignmentVerdict =
  | { readonly kind: "same" }
  | { readonly kind: "converts" }
  /**
   * Between the two no conversion exists. `reason` says which pair. E0978:
   * a function where a value goes, a value that is not a function where a
   * callback type goes, a whole array where one value goes, a string cast to
   * a number, or anything cast to a string. E0969: a number where C holds a
   * pointer, or a C pointer where a number goes. E0971: a value of another
   * type where a struct goes, or a struct where a number or a pointer goes.
   * E0428: a value that is no member of the enum where the enum goes.
   * E0923: a value that is no string where a `string<N>` goes; E0914: a
   * string where a number goes. E0971 too: any cast to a struct type
   */
  | {
      readonly kind: "noConversion";
      readonly reason:
        | "function"
        | "notFunction"
        | "array"
        | "string"
        | "toString"
        | "numberAtPointer"
        | "pointerAtNumber"
        | "intoStruct"
        | "outOfStruct"
        | "intoEnum"
        | "intoString"
        | "toStruct"
        | "stringAtNumber";
    }
  /**
   * A conversion that exists, but only written as a cast (ADR-024): a lone
   * value of another essential type category (E0945), a floating value where
   * an integer goes (E0891), an integer that narrows or changes sign
   * (E0869), and an `f64` where an `f32` goes (E0959), alone or as an
   * operand of an operation evaluated at `f32`
   */
  | {
      readonly kind: "needsCast";
      readonly reason:
        | "category"
        | "floatToInteger"
        | "narrowing"
        | "signChange"
        | "floatNarrowing"
        | "floatOperandNarrowing";
    }
  /**
   * A pair a rule that has not moved into `ValidTypeAssignment` yet still decides
   * (the #1498 plan's Step 3): the judging step leaves it to that rule
   */
  | { readonly kind: "decidedElsewhere" }
  /** A cnx value with no type: a compiler defect, reported as one */
  | { readonly kind: "untypedValue" };

export default TTypeAssignmentVerdict;
