/**
 * ADR-015: what a function's definition facts are about -- a file-level
 * variable, by its C name, or the argument a `mut` parameter is passed, by
 * the parameter's position. A caller reads a parameter's facts as facts about
 * the place it passes.
 */
type TDefinitionPlace =
  | { readonly kind: "variable"; readonly cName: string }
  | { readonly kind: "parameter"; readonly index: number };

export default TDefinitionPlace;
