import FunctionPointerSpelling from "../../../utils/FunctionPointerSpelling";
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

  /**
   * `baseType` with one `*` for each the declarator's pointer spells, or the
   * pointer to a function or an array its function returns: `void (*)(int)`
   */
  static pointerType(
    baseType: string,
    declarator: IHeaderDeclaratorSyntax | null,
  ): string {
    const pointed = DeclaratorTypes.withPointers(
      baseType,
      declarator?.pointerLevels.length ?? 0,
    );
    const returned = declarator?.returned;
    return returned
      ? `${pointed} ${returned.before}${returned.after}`
      : pointed;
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
  static typedefType(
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
    const type = DeclaratorTypes.pointerType(baseType, declarator);
    return declarator.functionPointerParams === null
      ? type
      : FunctionPointerSpelling.pointerTo({
          result: type,
          parameters: `(${declarator.functionPointerParams})`,
        });
  }

  /**
   * Whether a declarator is a function's: its parameter list is its own, where
   * `(*hook)(uint32_t code)` has the list of what it points to
   */
  static declaresFunction(
    declarator: Pick<
      IHeaderDeclaratorSyntax,
      "isFunction" | "functionPointerParams"
    >,
  ): boolean {
    return declarator.isFunction && declarator.functionPointerParams === null;
  }

  /**
   * What a typedef declarator names, in a C header and a C++ one alike: its
   * declared type, and the array dimensions it adds when that type is the
   * spelled one (`typedef uint8_t Buf[4];`). A function typedef names the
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
    const isFunctionType = DeclaratorTypes.declaresFunction(declarator);
    // `R (P)`, its list as written, as a function pointer's is
    // (`declaredType`). A list rebuilt from the lowered parameters lost
    // what they do not record: `uint8_t (int32_t values[2])`, whose
    // parameter C reads as `int32_t*`, was `uint8_t (int32_t)` (#2776). C's
    // `()` leaves the parameters open, as a list the parser could not read
    // does
    const type = isFunctionType
      ? `${DeclaratorTypes.pointerType(spelled, declarator)} (${declarator.functionParams ?? ""})`
      : DeclaratorTypes.typedefType(spelled, declarator);
    return {
      type,
      dimensions: type === spelled ? [...declarator.arrayDimensions] : [],
      isFunctionType,
    };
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
