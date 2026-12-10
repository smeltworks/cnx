import invariant from "./invariant";
import ICodeGenSymbols from "../types/ICodeGenSymbols";

/**
 * ADR-017: the value an enum zero-initializes to -- the member whose value is
 * 0, else the first member. Shared by declaration-site zero-init and
 * `StructDefault` (#1283, #1971), which gives every enum field and array
 * element this value.
 */
class EnumZeroValue {
  static of(
    symbols: Pick<ICodeGenSymbols, "enumMembers" | "memberCNames">,
    enumName: string,
  ): string {
    const member = EnumZeroValue.memberNameOf(symbols, enumName);
    return member === null
      ? `(${enumName})0`
      : EnumZeroValue.memberOf(symbols, enumName, member);
  }

  /**
   * The same member's value: what an enum-typed bitmap field holds in a
   * bitmap declared with no initializer (ADR-034, #2583). Null when the enum
   * has no member with a value.
   */
  static valueOf(
    symbols: Pick<ICodeGenSymbols, "enumMembers">,
    enumName: string,
  ): number | null {
    const member = EnumZeroValue.memberNameOf(symbols, enumName);
    return member === null
      ? null
      : (symbols.enumMembers.get(enumName)?.get(member) ?? null);
  }

  /** The member whose value is 0, else the first member, else null */
  private static memberNameOf(
    symbols: Pick<ICodeGenSymbols, "enumMembers">,
    enumName: string,
  ): string | null {
    const members = symbols.enumMembers.get(enumName);
    if (!members) return null;
    for (const [memberName, value] of members.entries()) {
      if (value === 0) return memberName;
    }
    return members.keys().next().value ?? null;
  }

  /**
   * The C name 3-Declare gave `member` of `enumName`. Only a cnx enum has
   * members here, and its name is never `::`-spelled, so there is no C++
   * spelling to build (#2116).
   */
  private static memberOf(
    symbols: Pick<ICodeGenSymbols, "memberCNames">,
    enumName: string,
    member: string,
  ): string {
    const cName = symbols.memberCNames.get(enumName)?.get(member);
    invariant(
      cName !== undefined,
      `3-Declare names every member of '${enumName}' (missing '${member}')`,
    );
    return cName;
  }
}

export default EnumZeroValue;
