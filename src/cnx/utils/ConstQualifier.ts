/**
 * #2311 / ADR-046: the `const` a read-only binding is written with. A C type
 * that already starts with `const` -- a `cstring` is `const char*` -- spells
 * it, so the binding adds none: a second `const` is a duplicate specifier,
 * which C diagnoses and C++ rejects. Every declaration form reads this one
 * answer, so a local, a scope member, a parameter, its header and its
 * function's callback typedef cannot disagree.
 */
class ConstQualifier {
  static prefix(cType: string, isReadOnly: boolean): string {
    return isReadOnly && !ConstQualifier.isSpelled(cType) ? "const " : "";
  }

  static isSpelled(cType: string): boolean {
    return cType.startsWith("const ");
  }

  /**
   * #2205: the element a read-only array is written with -- a parameter's
   * and the temporary a list is passed to it as, alike, so the one binds to
   * the other. A pointer element is const itself, after its `*`: a `const`
   * before it is what it points to, so a `cstring` element, `const char*`,
   * stayed writable, and a list passed for a `cstring[2]` parameter compiled
   * in neither C nor C++.
   */
  static readOnlyElement(cType: string): string {
    return cType.trim().endsWith("*")
      ? `${cType} const`
      : `${ConstQualifier.prefix(cType, true)}${cType}`;
  }
}

export default ConstQualifier;
