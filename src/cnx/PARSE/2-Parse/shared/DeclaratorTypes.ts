import type IHeaderDeclaratorSyntax from "../types/IHeaderDeclaratorSyntax";
import type ICTypeSpecifierSyntax from "../types/ICTypeSpecifierSyntax";

/** The C type a declarator spells, from 1.2's plain-data declarator (#1991); 1.2 spells a C parameter's with it too */
class DeclaratorTypes {
  /** The type specifiers before `end`, joined; C's implicit `int` if none */
  static baseType(
    specifiers: readonly ICTypeSpecifierSyntax[],
    end: number = specifiers.length,
  ): string {
    return (
      specifiers
        .slice(0, end)
        .map((spec) => spec.text)
        .join(" ") || "int"
    );
  }

  /** `baseType` with one `*` for each the declarator's pointer spells */
  static pointerType(
    baseType: string,
    declarator: IHeaderDeclaratorSyntax | null,
  ): string {
    return DeclaratorTypes.withPointers(
      baseType,
      declarator?.pointerQualifiers.length ?? 0,
    );
  }

  /** `baseType` with `depth` `*`s */
  static withPointers(baseType: string, depth: number): string {
    return baseType + "*".repeat(depth);
  }

  /**
   * A parameter's type: `baseType` with one `*` for each in `qualifiers`,
   * which holds what follows each `*` in order. A `const` there stays, but
   * on the parameter's own pointer, the last: `const char *const *strings`
   * is `char* const*` (the leading `const` is the parameter's `isConst`),
   * which a callee may not store a new `char*` through.
   */
  static withQualifiedPointers(
    baseType: string,
    qualifiers: readonly string[],
  ): string {
    return qualifiers.reduce(
      (type, after, index) =>
        `${type}*${index < qualifiers.length - 1 && /\bconst\b/.test(after) ? " const" : ""}`,
      baseType,
    );
  }

  /**
   * Whether a declarator's last `*` is `* const`: the pointer it declares is
   * itself const (`typedef const char* const fixed_name_t`)
   */
  static isConstPointer(declarator: IHeaderDeclaratorSyntax): boolean {
    return /\bconst\b/.test(declarator.pointerQualifiers.at(-1) ?? "");
  }

  /**
   * A typedef's type: `declaredType`, but a `const` between two `*`s stays,
   * as in a parameter's type (`withQualifiedPointers`): `typedef const char
   * *const *names_t` is `char* const*`, and a parameter it types is read
   * through it. The last `*`'s own `const` is the declarator's
   * (`isConstPointer`).
   */
  static typedefType(
    baseType: string,
    declarator: IHeaderDeclaratorSyntax,
  ): string {
    return declarator.functionPointerParams === null
      ? DeclaratorTypes.withQualifiedPointers(
          baseType,
          declarator.pointerQualifiers,
        )
      : DeclaratorTypes.declaredType(baseType, declarator);
  }

  /**
   * The declared type: `base (*)(params)` for a function-pointer declarator,
   * otherwise `pointerType`. A function pointer's own `*`s before its
   * parentheses are its return's: `char* (*)(void)` (#2348 review).
   */
  static declaredType(
    baseType: string,
    declarator: IHeaderDeclaratorSyntax,
  ): string {
    if (declarator.functionPointerParams !== null) {
      return `${DeclaratorTypes.pointerType(baseType, declarator)} (*)(${declarator.functionPointerParams})`;
    }
    return DeclaratorTypes.pointerType(baseType, declarator);
  }
}

export default DeclaratorTypes;
