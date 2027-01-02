/**
 * ADR-029: what a function written where C++ picks no overload by its place,
 * an operand of `==` or `!=` or an arm of `?:`, is written as there
 * (`FunctionTypeFacts.pickOf`):
 *
 * - `asItIs`: it names one function, or holds one, so nothing need pick
 * - `cast`: a name a C++ run's overloads share, cast to the C type `to`,
 *   which picks the function
 * - `unpicked`: such a name where cnx reads no function type to cast it to,
 *   which is E0978: nothing picks a function
 */
type TOverloadPick =
  | { readonly kind: "asItIs" }
  | { readonly kind: "cast"; readonly to: string }
  | { readonly kind: "unpicked" };

export default TOverloadPick;
