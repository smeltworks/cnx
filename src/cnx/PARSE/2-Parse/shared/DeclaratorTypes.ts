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
      declarator?.pointerLevels.length ?? 0,
    );
  }

  /**
   * A parameter's type: `baseType` with one `*` for each pointer level, and
   * the qualifiers written after each `*` but the last: `Dev *const *slot`
   * is `Dev* const*`, which says the callee stores no handle through it.
   * The last level's are the parameter's own, which its caller passes a copy
   * of. `levels` holds the qualifiers after each `*`, outermost first.
   */
  static withQualifiedPointers(
    baseType: string,
    levels: ReadonlyArray<readonly string[]>,
  ): string {
    return levels
      .map((qualifiers, index) => {
        const kept =
          index === levels.length - 1 ? [] : DeclaratorTypes.cv(qualifiers);
        return kept.length === 0 ? "*" : `* ${kept.join(" ")}`;
      })
      .reduce((type, level) => type + level, baseType);
  }

  /**
   * `const` and `volatile` among a declarator's qualifiers, GCC's spellings
   * (`__const`, `__volatile__`) as the standard's; `restrict` and the rest
   * say nothing about a write
   */
  static cv(qualifiers: readonly string[]): string[] {
    return qualifiers
      .map((qualifier) => DeclaratorTypes.withoutUnderscores(qualifier))
      .filter((word) => word === "const" || word === "volatile");
  }

  /** `word` without the underscores GCC puts before and after it */
  private static withoutUnderscores(word: string): string {
    let start = 0;
    let end = word.length;
    while (start < end && word[start] === "_") start++;
    while (end > start && word[end - 1] === "_") end--;
    return word.slice(start, end);
  }

  /** `baseType` with `depth` `*`s */
  static withPointers(baseType: string, depth: number): string {
    return baseType + "*".repeat(depth);
  }

  /**
   * Whether a declarator's last `*` is `* const`: the pointer it declares is
   * itself const (`typedef const char* const fixed_name_t`)
   */
  static isConstPointer(
    declarator: Pick<IHeaderDeclaratorSyntax, "pointerLevels">,
  ): boolean {
    return DeclaratorTypes.cv(declarator.pointerLevels.at(-1) ?? []).includes(
      "const",
    );
  }

  /**
   * A typedef's type: `declaredType`, but a `const` between two `*`s stays,
   * as in a parameter's type (`withQualifiedPointers`): `typedef const char
   * *const *names_t` is `char* const*`, and a parameter it types is read
   * through it. The last `*`'s own `const` is the declarator's
   * (`isConstPointer`).
   */
  private static typedefType(
    baseType: string,
    declarator: IHeaderDeclaratorSyntax,
  ): string {
    return declarator.functionPointerParams === null
      ? DeclaratorTypes.withQualifiedPointers(
          baseType,
          declarator.pointerLevels,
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

  /**
   * What a typedef declarator names, in a C header and a C++ one alike: its
   * declared type, and the array dimensions it adds: `typedef uint8_t Buf[4];`
   * is an array, and so is `typedef const char *names_t[2];`, of pointers
   * (#1609). The brackets in a function's or a function pointer's declarator
   * are its parameters' and add none. A function typedef names the
   * function type, `uint8_t (int)`, never the type its function returns:
   * read as `uint8_t`, `Fn f <- 300` was a u8 out of range (#1213).
   * `isFunctionType` is that decision, read from the declarator: a reader
   * that guessed it from the spelling took `_Atomic(int)` for a function
   * type and missed `void (void *)`.
   */
  static typedefOf(
    spelled: string,
    declarator: IHeaderDeclaratorSyntax,
  ): {
    type: string;
    dimensions: ReadonlyArray<number | string>;
    isFunctionType: boolean;
  } {
    const functionParams = declarator.functionParams;
    const isFunctionType = functionParams !== null;
    // `R (P)`, its list as written, as a function pointer's is
    // (`declaredType`). A list rebuilt from the lowered parameters lost
    // what they do not record: `uint8_t (int32_t values[2])`, whose
    // parameter C reads as `int32_t*`, was `uint8_t (int32_t)` (#2776)
    const type = isFunctionType
      ? `${DeclaratorTypes.pointerType(spelled, declarator)} (${functionParams})`
      : DeclaratorTypes.typedefType(spelled, declarator);
    return {
      type,
      dimensions:
        isFunctionType || declarator.functionPointerParams !== null
          ? []
          : [...declarator.arrayDimensions],
      isFunctionType,
    };
  }

  /**
   * The declarator that names the struct or class a typedef defines with no
   * name: the first that declares that very type (C++ [dcl.typedef]/9), `Dev`
   * in `typedef struct { ... } *DevPtr, Dev;`. Null where each declares a
   * pointer to it, an array of it or a function returning it, so that nothing
   * names it: `typedef struct { ... } *Registers;`.
   */
  static namingDeclarator(
    declarators: readonly IHeaderDeclaratorSyntax[] | null,
  ): IHeaderDeclaratorSyntax | null {
    return (
      declarators?.find(
        (declarator) =>
          declarator.name !== null &&
          DeclaratorTypes.declaresSpecifiedType(declarator),
      ) ?? null
    );
  }

  /**
   * Whether a declarator declares the very type its declaration's specifiers
   * spell, and not a pointer to it, an array of it or a function returning it
   */
  static declaresSpecifiedType(declarator: IHeaderDeclaratorSyntax): boolean {
    return (
      !declarator.hasPointer &&
      !declarator.isFunction &&
      declarator.arrayDimensions.length === 0
    );
  }

  /**
   * A type with the leading qualifiers its declaration writes before it and
   * the lowering keeps apart: `const char*` for a `char*` that is `const`
   */
  static qualified(
    type: string,
    isConst: boolean,
    isVolatile: boolean,
  ): string {
    return `${isConst ? "const " : ""}${isVolatile ? "volatile " : ""}${type}`;
  }
}

export default DeclaratorTypes;
