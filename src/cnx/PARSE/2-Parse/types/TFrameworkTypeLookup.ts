/**
 * ADR-015: where a use of a type's name finds the declarations it may
 * mean: alone at file scope, or in any scope, as one a qualifier qualifies
 * may, or one in a namespace's body or a class's
 */
type TFrameworkTypeLookup = "at file scope" | "in any scope";

export default TFrameworkTypeLookup;
