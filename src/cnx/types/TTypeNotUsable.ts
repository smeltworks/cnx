/**
 * ADR-030: why a struct, an enum or a bitmap cannot be named where it is
 * written, as 1.4 Resolve settled it.
 */
type TTypeNotUsable =
  /** Its definition is below the use, or in a later part of its scope */
  | { readonly kind: "definedBelow" }
  /**
   * The use is a field of a struct the type holds, itself or through others:
   * the structs as their authors name them, from the one that has the field
   * round to it again
   */
  | { readonly kind: "holdsItself"; readonly chain: readonly string[] };

export default TTypeNotUsable;
