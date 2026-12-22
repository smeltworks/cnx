/**
 * `ValidTypeAssignment`'s answer for one value landing in one place, and
 * `ValidTypeCast`'s for one operand of a cast (#1498). It asks two questions
 * in order: is the value's type the place's type (`same`), and only if not,
 * may the value convert to it (`converts`), and if so whether only a cast
 * says it (`needsCast`) or no conversion exists (`noConversion`).
 */
type TTypeAssignmentVerdict =
  | { readonly kind: "same" }
  | { readonly kind: "converts" }
  /**
   * Between the two no conversion exists. `reason` names the pair as
   * `<value>Into<place>`, and a pair only a cast makes as `cast<...>`:
   *
   * - E0978: `functionIntoValue`, a function where a value of another type
   *   goes; `valueIntoFunction`, a value that is no function where a
   *   function goes; `arrayIntoNumber`, a whole array where one value goes;
   *   `castStringToNumber`; `castToString`.
   * - E0969: `numberIntoPointer`, a number where C holds a pointer;
   *   `pointerIntoNumber`, a C pointer where a number goes.
   * - E0971: `valueIntoStruct`, a value of another type where a struct
   *   goes; `structIntoScalar`, a struct where a number or a C pointer
   *   goes (C's scalar types); `castToStruct`.
   * - E0428: `valueIntoEnum`, a value that is no member of the enum.
   * - E0923: `valueIntoString`, a value that is no string where a
   *   `string<N>` goes; E0914: `stringIntoNumber`.
   * - E0866: `arrayShape`, a whole array of another shape where an array
   *   goes; `arrayElement`, one of the same shape and another element type.
   * - E0879: `otherSignature`, a function whose type is not the function
   *   type its place takes (ADR-029, ADR-040).
   * - E0880: `nominalCallback`, a value of a callback type a struct's field
   *   has, where another callback type goes (ADR-029 §2).
   */
  | {
      readonly kind: "noConversion";
      readonly reason:
        | "functionIntoValue"
        | "valueIntoFunction"
        | "arrayIntoNumber"
        | "castStringToNumber"
        | "castToString"
        | "numberIntoPointer"
        | "pointerIntoNumber"
        | "valueIntoStruct"
        | "structIntoScalar"
        | "castToStruct"
        | "valueIntoEnum"
        | "valueIntoString"
        | "stringIntoNumber"
        | "arrayShape"
        | "arrayElement"
        | "otherSignature"
        | "nominalCallback";
      /**
       * `arrayShape`: the sizes the value was compared at, where they are
       * not its own. An array of `string<N>` reaches C's rows of `char` as
       * `char[N + 1]` rows (ADR-045)
       */
      readonly shape?: ReadonlyArray<number | string>;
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
