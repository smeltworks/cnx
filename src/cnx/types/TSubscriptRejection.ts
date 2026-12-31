/**
 * Why a value takes no subscript (#1609, #2612), decided once by
 * `SubscriptClassifier` and read by the rules that report it.
 *
 * - `bitmap` and `no_bits` are reported by their own rules (E0883, E0856).
 * - The rest are E0925, mapped by `OperatorOperandAnalyzer`.
 */
type TSubscriptRejection =
  | "cstring"
  | "handle"
  | "struct"
  | "enum"
  | "bitmap"
  | "no_bits";

export default TSubscriptRejection;
