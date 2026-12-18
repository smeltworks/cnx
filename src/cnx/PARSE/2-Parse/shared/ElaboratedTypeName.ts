/**
 * How a C header names a type it spells with a keyword (#2095): a struct or
 * union by its tag, and an enum with its keyword, as `struct point` reads
 * `point` and `enum mode` reads `enum mode`, which C needs. A C++ header names
 * a named enum as C++ spells it, `mode` (Devin, #2746). An enum with no name
 * reads alike in both.
 */
class ElaboratedTypeName {
  static of(isEnum: boolean, name: string): string {
    return isEnum ? `enum ${name}` : name;
  }

  /** An enum with no name, by its whole specifier: `enum {A,B}` */
  static ofAnonymousEnum(specifierText: string): string {
    return `enum ${specifierText.replace(/^enum/, "")}`;
  }
}

export default ElaboratedTypeName;
