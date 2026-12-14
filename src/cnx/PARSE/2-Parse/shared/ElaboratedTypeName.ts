/**
 * How a header names a type it spells with a keyword (#2095): a struct, union
 * or class by its tag, and an enum with its keyword, as `struct point` reads
 * `point` and `enum mode` reads `enum mode`. One rule for the C and the C++
 * lowering, so a parameter spelled alike in a `.h` and a `.hpp` reads alike.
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
