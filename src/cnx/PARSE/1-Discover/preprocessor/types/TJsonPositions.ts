/**
 * What `JsonPositions` reads of a JSON text: where it goes wrong and why,
 * or where each element of its outer array starts (null when the value is
 * not an array)
 */
type TJsonPositions =
  | { readonly kind: "fault"; readonly offset: number; readonly what: string }
  | { readonly kind: "read"; readonly elements: readonly number[] | null };

export default TJsonPositions;
