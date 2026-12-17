/**
 * ADR-046: a `c_` name is a variable that holds a C pointer which may be
 * NULL. The one reading of the prefix and of the types it may carry: 2.1's
 * NULL checks and E0906 read it, and so does the pointer a declaration is
 * written as (`DeclaredPointer`), so a `mut FILE c_f;` is a `FILE*` to C as
 * it is to the checks.
 */
class NullableCPointer {
  /** Whether a name carries the `c_` prefix */
  static hasPrefix(name: string): boolean {
    return name.startsWith("c_");
  }

  /**
   * Whether a `c_` variable may hold a type with no nullable call stored
   * into it: `FILE`, which C hands out only by pointer, a `cstring` (`const
   * char*`), or a type a header spells as a pointer
   */
  static isNullableType(typeName: string): boolean {
    return (
      typeName === "FILE" || typeName === "cstring" || typeName.endsWith("*")
    );
  }
}

export default NullableCPointer;
