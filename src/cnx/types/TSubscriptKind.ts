/**
 * Issue #579: Subscript classification result
 *
 * Discriminates between array access, bit manipulation, and a value that takes
 * no subscript at all (#1609). Used by both assignment and expression paths to
 * ensure consistent behavior.
 */
type TSubscriptKind =
  | "array_element" // An element: arr[i], which is arr[i, 1]
  | "array_slice" // A sub-array: arr[start, n], n elements (ADR-007, #1757)
  | "bit_range" // Bits: value[start, length]; value[start] is value[start, 1] (ADR-007 §1)
  | "not_indexable"; // A value with no subscript (ADR-007: not an integer, float or bit-field)

export default TSubscriptKind;
