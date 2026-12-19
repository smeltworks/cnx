/**
 * `TypeFit`'s answer for one value landing in one place (#1498). It asks
 * two questions in order: is the value's type the place's type (`same`),
 * and only if not, may the value convert to it (`converts` or `rejected`).
 */
type TFitVerdict =
  | { readonly kind: "same" }
  | { readonly kind: "converts" }
  /**
   * E0978: between the two no conversion exists. `reason` says which pair:
   * a function where a value goes, a value that is not a function where a
   * callback type goes, a whole array where one value goes, a string cast to
   * a number, or anything cast to a string
   */
  | {
      readonly kind: "noConversion";
      readonly reason:
        | "function"
        | "notFunction"
        | "array"
        | "string"
        | "toString";
    }
  /**
   * A pair a rule that has not moved into `TypeFit` yet still decides
   * (the #1498 plan's Step 3): the judging step leaves it to that rule
   */
  | { readonly kind: "decidedElsewhere" }
  /** A cnx value with no type: a compiler defect, reported as one */
  | { readonly kind: "untypedValue" };

export default TFitVerdict;
