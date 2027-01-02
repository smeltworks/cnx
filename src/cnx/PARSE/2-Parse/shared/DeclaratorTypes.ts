import FunctionPointerSpelling from "../../../utils/FunctionPointerSpelling";
import PointerLevels from "../../../utils/PointerLevels";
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

  /** `baseType` with `depth` `*`s */
  static withPointers(baseType: string, depth: number): string {
    return baseType + "*".repeat(depth);
  }

  /**
   * A typedef's type: `declaredType`, but a `const` between two `*`s stays,
   * as in a parameter's type (`PointerLevels.typeOf`): `typedef const char
   * *const *names_t` is `char* const*`, and a parameter it types is read
   * through it. The last `*`'s own `const` is the declarator's
   * (`PointerLevels.endInConst`).
   */
  private static typedefType(
    baseType: string,
    declarator: IHeaderDeclaratorSyntax,
  ): string {
    return declarator.functionPointerParams === null
      ? PointerLevels.typeOf(baseType, declarator.pointerLevels)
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
   * The type a header's typedef records: what its specifiers and declarator
   * spell, and none where GCC's `mode` attribute gives it another
   * (`ModeAttribute`). A typedef with no recorded type is followed no
   * further, and names only itself.
   */
  static recordedType(spelled: string, isTypedByMode: boolean): string | null {
    return isTypedByMode ? null : spelled;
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
}

export default DeclaratorTypes;
