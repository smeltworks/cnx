/**
 * What define-before-use tracks each element of a variable as: its fields;
 * one part, bounded by ADR-044; or one part, the pointer C holds the element
 * through (a handle, a `c_` variable)
 */
type TPartLeaf = "fields" | "bounded" | "pointer";

export default TPartLeaf;
