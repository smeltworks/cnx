/**
 * Why a value takes no subscript (#1609, #2612), decided once by
 * `SubscriptClassifier` and read by the rules that report it. Which diagnostic
 * owns each reason is `SubscriptClassifier.errorCodeOf`.
 */
type TSubscriptRejection =
  | "cstring"
  | "handle"
  | "struct"
  | "enum"
  | "bitmap"
  | "no_bits";

export default TSubscriptRejection;
