/**
 * A value's kind, as ADR-017's enum rules read it: an enum of a named type,
 * an integer, a value of some other type, or unresolved -- a name no rule
 * of ADR-017 judges, since reporting it is E0427's
 */
type TEnumValueKind =
  | { readonly kind: "enum"; readonly typeName: string }
  | { readonly kind: "integer" }
  | { readonly kind: "other" }
  | { readonly kind: "unresolved" };

export default TEnumValueKind;
